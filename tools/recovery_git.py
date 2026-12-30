"""Incremental recovery for disposable runner mirrors, never working repositories."""
import contextlib
import functools
import hashlib
import os
from pathlib import Path
import re
import sqlite3
import stat
import subprocess
import tempfile

import restore_check as check


_SOURCE = ('https://github.com/ahimanikya/project-odisha.git', 'https')
_MIRRORS = {}
_MAIN = 'refs/heads/main'
_require = check._require
_git = check._git


def _private(function):
    @functools.wraps(function)
    def run(*args, **kwargs):
        try:
            return function(*args, **kwargs)
        except check.RestoreError:
            raise
        except Exception:
            raise check.RestoreError('Recovery failed during ' + function.__name__) from None
    return run


def _identity(repo):
    info = repo.lstat()
    _require(stat.S_ISDIR(info.st_mode), 'Expected isolated directory')
    return info.st_dev, info.st_ino


def _guard(repo):
    path = repo.resolve(strict=True)
    saved = _MIRRORS.get(path)
    _require(saved and saved[0] == _identity(repo), 'Not a fresh recovery mirror')
    # Inspect before invoking Git, including local configuration and linked stores.
    for directory, folders, files in os.walk(path, onerror=_walk_error):
        for name in folders:
            _identity(Path(directory) / name)
        for name in files:
            info = (Path(directory) / name).lstat()
            _require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1, 'Unexpected mirror link')
    _require((path / 'config').read_bytes() == saved[1], 'Mirror configuration changed')
    for name in ('shallow', 'objects/info/alternates', 'objects/info/http-alternates',
                 'info/grafts', 'commondir', 'worktrees', '.git'):
        _require(not (path / name).exists(), 'Unexpected mirror dependency')
    _require(not any((path / 'objects/pack').glob('*.promisor')), 'Partial mirror')
    _require(check._scalar(path, 'rev-parse', '--is-bare-repository') == 'true', 'Mirror must be bare')
    _require(check._scalar(path, 'symbolic-ref', 'HEAD') == _MAIN, 'Unexpected HEAD')
    return path


def _walk_error(error):
    raise check.RestoreError('Unable to inspect recovery mirror')


def _packs(repo):
    return set((repo / 'objects/pack').glob('*.pack'))


@_private
def init(base_bundle: Path, repo: Path, expected: dict) -> dict:
    """Verify the standalone base and retain its bare mirror only in this process."""
    _require(stat.S_ISREG(base_bundle.lstat().st_mode), 'Expected regular base bundle')
    _identity(repo.parent)
    _require(not os.path.lexists(repo), 'Recovery destination already exists')
    with tempfile.TemporaryDirectory(dir=repo.parent.resolve()) as scratch:
        root = Path(scratch)
        with contextlib.closing(sqlite3.connect(root / 'inventory.sqlite')) as db:
            result = check._restore(base_bundle.resolve(), root, expected, db)
        if 'objects' in expected:
            check._compare({'objects': result['objects']}, expected)
        # Reserve an empty destination exclusively, then rename on the same volume.
        repo.mkdir(mode=0o700)
        (root / 'mirror.git').rename(repo)
    repo = repo.resolve()
    _MIRRORS[repo] = (_identity(repo), (repo / 'config').read_bytes(), _packs(repo))
    return result


@_private
def apply_pack(repo: Path, pack: Path) -> None:
    """Import only standalone Git packs. Never resolve thin deltas over the network."""
    repo = _guard(repo)
    _require(stat.S_ISREG(pack.lstat().st_mode), 'Expected regular recovery pack')
    before = _packs(repo)
    with pack.open('rb') as stream:
        _git(repo, 'index-pack', '--stdin', input_file=stream)
    _MIRRORS[repo][2].update(_packs(repo) - before)


def _validate(refs):
    _require(isinstance(refs, dict) and _MAIN in refs, 'Missing main branch')
    for name, oid in refs.items():
        _require(isinstance(name, str) and name.startswith(('refs/heads/', 'refs/tags/'))
                 and not re.search(r'[\x00-\x20\x7f~^:?*\[\\]|\.\.|@\{', name)
                 and all(part and not part.startswith('.') and not part.endswith('.lock')
                         for part in name.split('/')) and not name.endswith('.'), 'Invalid recovery ref')
        _require(isinstance(oid, str) and re.fullmatch('[0-9a-f]{40}', oid)
                 and oid != '0' * 40, 'Invalid recovery object')
    return refs


def _read_refs(stream):
    refs = {}
    for line in stream:
        oid, name = line.decode('utf-8').rstrip('\n').split()
        _require(name not in refs, 'Duplicate recovery ref')
        refs[name] = oid
    return _validate(refs)


def _local(repo):
    return _git(repo, 'for-each-ref', '--format=%(objectname) %(refname) %(symref)', consume=_read_refs)


def _summary(refs):
    digest = hashlib.sha256()
    for line in sorted(f'{oid} {name}\n'.encode() for name, oid in refs.items()):
        digest.update(line)
    heads = sum(name.startswith('refs/heads/') for name in refs)
    return dict(ref_digest=digest.hexdigest(), heads=heads, tags=len(refs)-heads, main=refs[_MAIN])


def _snapshot(repo):
    _git(repo, 'fsck', '--full', '--no-progress')
    refs = _local(repo)
    result = _summary(refs)
    _require(result['main'] == check._scalar(repo, 'rev-parse', '--verify', 'HEAD^{commit}'),
             'Unexpected main commit')
    with tempfile.TemporaryDirectory(dir=repo.parent) as scratch, \
            contextlib.closing(sqlite3.connect(Path(scratch) / 'inventory.sqlite')) as db:
        db.execute('PRAGMA cache_size=-2048')
        db.execute('PRAGMA temp_store=FILE')
        db.execute('CREATE TABLE inventory(line BLOB PRIMARY KEY) WITHOUT ROWID')
        for kind, extra in [('commit', []), ('object', ['--objects', '--no-object-names'])]:
            result[kind + '_digest'], result[kind + 's'] = _git(
                repo, 'rev-list', '--all', *extra, consume=lambda stream: check._digest(db, stream))
    result['main_commits'] = int(check._scalar(repo, 'rev-list', '--count', 'HEAD'))
    result['paths'], result['logical_bytes'] = _git(
        repo, 'ls-tree', '-r', '--full-tree', '--format=%(objecttype) %(objectsize)', 'HEAD',
        consume=check._tree)
    return dict(result, refs=refs)


def _updates(repo, commands):
    for start in range(0, len(commands), 64):
        with tempfile.TemporaryFile(dir=repo.parent) as stream:
            stream.writelines(commands[start:start+64])
            stream.seek(0)
            _git(repo, 'update-ref', '--no-deref', '--stdin', '-z', input_file=stream)


@_private
def restore_refs(repo: Path, state: dict) -> dict:
    repo = _guard(repo)
    desired = _validate(state['refs'])
    check._compare(_summary(desired), state)
    current = _local(repo)
    # Remove retired names first to support branch-to-directory transitions.
    _updates(repo, [f'delete {name}\0{oid}\0'.encode()
                    for name, oid in current.items() if name not in desired])
    absent = '0' * 40
    _updates(repo, [f'update {name}\0{oid}\0{current.get(name, absent)}\0'.encode()
                    for name, oid in desired.items() if current.get(name) != oid])
    actual = _snapshot(repo)
    check._compare(actual, state)
    return actual


def _fetch(repo):
    url, protocol = _SOURCE
    env = dict(PATH=os.environ.get('PATH', os.defpath), LC_ALL='C',
               GIT_CONFIG_NOSYSTEM='1', GIT_CONFIG_GLOBAL=os.devnull,
               GIT_TERMINAL_PROMPT='0', GIT_NO_REPLACE_OBJECTS='1',
               GIT_ALLOW_PROTOCOL=protocol, GIT_CEILING_DIRECTORIES=str(repo.parent),
               HOME=os.devnull)
    git = ['git', '-c', 'core.hooksPath=' + os.devnull, '-c', 'credential.helper=',
           '-c', 'http.followRedirects=false', '-c', 'gc.auto=0', '-c', 'maintenance.auto=false',
           '-c', 'pack.threads=2', '-c', 'fetch.unpackLimit=1', '-c', 'transfer.unpackLimit=1']
    run = functools.partial(subprocess.run, cwd=repo, env=env, check=True,
                            stdin=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=1800)
    run([*git, 'fetch', '--prune', '--force', '--no-tags', '--no-auto-maintenance',
         '--no-write-fetch-head', '--no-recurse-submodules', url,
         '+refs/heads/*:refs/heads/*', '+refs/tags/*:refs/tags/*'], stdout=subprocess.DEVNULL)
    with tempfile.TemporaryFile(dir=repo.parent) as advertised:
        run([*git, 'ls-remote', '--refs', url, 'refs/heads/*', 'refs/tags/*'], stdout=advertised)
        advertised.seek(0)
        return _read_refs(advertised)


@_private
def capture(repo: Path, save_pack) -> dict:
    repo = _guard(repo)
    # A failed advertisement comparison or callback can leave an unsaved pack
    # in the store. On retry it must still be delivered even if fetch is a no-op.
    acknowledged = _MIRRORS[repo][2]
    previous = _packs(repo)
    _require(acknowledged <= previous, 'Recovery pack missing')
    live = _fetch(repo)
    _guard(repo)
    current = _packs(repo)
    _require(previous <= current, 'Existing packs changed during capture')
    _require(not any((repo / 'objects').glob('[a-f0-9][a-f0-9]/*')), 'Unexpected loose objects')
    state = _snapshot(repo)
    _require(state['refs'] == live, 'Remote references changed during capture')
    for path in sorted(current - acknowledged):
        save_pack(path)
    acknowledged.update(current)
    return state
