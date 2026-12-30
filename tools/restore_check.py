"""Offline, disposable Git bundle restore check. Return aggregate evidence only."""
import hashlib
import os
from pathlib import Path
import re
import sqlite3
import stat
import subprocess
import tempfile


class RestoreError(RuntimeError):
    """Only fixed diagnostics are safe for the workflow log."""


def _require(condition, reason):
    if not condition:
        raise RestoreError(reason)


def _git(cwd, *args, consume=None):
    # No inherited repository, credentials, alternates, replacement refs or hooks.
    env = {
        'PATH': os.environ.get('PATH', os.defpath),
        'LC_ALL': 'C',
        'GIT_CONFIG_NOSYSTEM': '1',
        'GIT_CONFIG_GLOBAL': os.devnull,
        'GIT_NO_REPLACE_OBJECTS': '1',
        'GIT_TERMINAL_PROMPT': '0',
        'GIT_ALLOW_PROTOCOL': 'file',
        'GIT_CEILING_DIRECTORIES': str(cwd.parent),
    }
    cmd = ['git', '-c', 'core.hooksPath=' + os.devnull, '-c', 'gc.auto=0',
           '-c', 'maintenance.auto=false', '-c', 'init.defaultBranch=main', *args]
    with subprocess.Popen(cmd, cwd=cwd, env=env, stdin=subprocess.DEVNULL,
                          stdout=subprocess.PIPE if consume else subprocess.DEVNULL,
                          stderr=subprocess.DEVNULL) as process:
        try:
            value = consume(process.stdout) if consume else None
        except BaseException:
            process.kill()
            raise
        _require(process.wait() == 0, 'Git restore check failed during ' + args[0])
        return value


def _scalar(repo, *args):
    def read(stream):
        line = stream.read(256)
        _require(len(line) < 256, 'Unexpected Git output')
        return line.strip().decode('ascii')
    return _git(repo, *args, consume=read)


def _digest(db, lines):
    # Persist the sort key in a bounded-cache B-tree. Duplicate records are invalid.
    db.execute('DELETE FROM inventory')
    db.executemany('INSERT INTO inventory VALUES (?)', ((line,) for line in lines))
    sha = hashlib.sha256()
    count = 0
    for (line,) in db.execute('SELECT line FROM inventory ORDER BY line'):
        sha.update(line)
        count += 1
    return sha.hexdigest(), count


def _refs(db, stream, *, bundle):
    counts = {'heads': 0, 'tags': 0}
    head = None

    def lines():
        nonlocal head
        for line in stream:
            oid, _, ref = line.rstrip(b'\n').partition(b' ')
            _require(re.fullmatch(b'[a-f0-9]{40}', oid), 'Invalid reference identifier')
            if bundle and ref == b'HEAD':
                _require(head is None, 'Duplicate bundle HEAD')
                head = oid.decode('ascii')
                continue
            if ref.startswith(b'refs/heads/'):
                counts['heads'] += 1
            elif ref.startswith(b'refs/tags/'):
                counts['tags'] += 1
            else:
                raise RestoreError('Unexpected reference type')
            yield line

    counts['ref_digest'], _ = _digest(db, lines())
    if bundle:
        _require(head is not None, 'Missing bundle HEAD')
        counts['main'] = head
    return counts


def _tree(stream):
    paths = logical_bytes = 0
    for line in stream:
        kind, size = line.split()
        if kind == b'blob' and size.isdigit():
            logical_bytes += int(size)
        else:
            _require(kind == b'commit' and size == b'-', 'Unexpected tracked object type')
        paths += 1
    return paths, logical_bytes


def _compare(actual, expected):
    for key, value in actual.items():
        _require(type(expected.get(key)) is type(value) and expected[key] == value,
                 'Restore evidence mismatch for ' + key)


def _restore(bundle, directory, expected, db):
    db.execute('PRAGMA cache_size=-2048')
    db.execute('PRAGMA temp_store=FILE')
    db.execute('CREATE TABLE inventory(line BLOB PRIMARY KEY) WITHOUT ROWID')

    # An empty object store cannot satisfy prerequisites of an incremental bundle.
    empty, mirror = directory / 'empty.git', directory / 'mirror.git'
    _git(directory, 'init', '--bare', '--template=', empty)
    _git(empty, 'bundle', 'verify', bundle)
    original = _git(empty, 'bundle', 'list-heads', bundle,
                    consume=lambda stream: _refs(db, stream, bundle=True))
    _compare(original, expected)
    _git(directory, 'clone', '--mirror', '--branch', 'main', '--no-checkout',
         '--no-local', '--no-hardlinks', '--template=', '--', bundle, mirror)
    _require(_scalar(mirror, 'rev-parse', '--is-bare-repository') == 'true', 'Expected bare mirror')
    _require(_scalar(mirror, 'rev-parse', '--is-shallow-repository') == 'false', 'Shallow mirror')
    for path in ('objects/info/alternates', 'objects/info/http-alternates', 'shallow'):
        _require(not os.path.lexists(mirror / path), 'Mirror depends on external history')
    _require(not any((mirror / 'objects/pack').glob('*.promisor')), 'Partial mirror')
    _git(mirror, 'fsck', '--full', '--no-progress')
    _require(_scalar(mirror, 'symbolic-ref', 'HEAD') == 'refs/heads/main', 'Unexpected mirror HEAD')
    actual = _git(mirror, 'for-each-ref', '--format=%(objectname) %(refname)',
                  consume=lambda stream: _refs(db, stream, bundle=False))
    actual['main'] = _scalar(mirror, 'rev-parse', '--verify', 'HEAD^{commit}')
    actual['commits'] = int(_scalar(mirror, 'rev-list', '--all', '--count'))
    actual['main_commits'] = int(_scalar(mirror, 'rev-list', '--count', 'HEAD'))
    actual['object_digest'], objects = _git(
        mirror, 'rev-list', '--objects', '--all', '--no-object-names',
        consume=lambda stream: _digest(db, stream))
    actual['paths'], actual['logical_bytes'] = _git(
        mirror, 'ls-tree', '-r', '--full-tree', '--format=%(objecttype) %(objectsize)', 'HEAD',
        consume=_tree)
    _compare(actual, expected)
    return {**actual, 'objects': objects, 'bundle_verified': True, 'mirror': True, 'fsck': True}


def verify(bundle: Path, work: Path, expected: dict) -> dict:
    """Reconstruct a standalone mirror on runner disk and discard only this check's workspace."""
    try:
        _require(stat.S_ISREG(bundle.lstat().st_mode), 'Expected a regular bundle')
        _require(stat.S_ISDIR(work.lstat().st_mode), 'Expected a real work directory')
        with tempfile.TemporaryDirectory(dir=work.resolve(), prefix='restore-') as scratch:
            directory = Path(scratch)
            db = sqlite3.connect(directory / 'inventory.sqlite')
            try:
                return _restore(bundle.resolve(), directory, expected, db)
            finally:
                db.close()
    except RestoreError:
        raise
    except (OSError, ValueError, sqlite3.Error, subprocess.SubprocessError):
        raise RestoreError('Unable to complete isolated restore verification') from None
