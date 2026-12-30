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


def _git(cwd, *args, consume=None, input_file=subprocess.DEVNULL):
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
           '-c', 'pack.threads=2', '-c', 'maintenance.auto=false', '-c', 'init.defaultBranch=main', *args]
    with tempfile.TemporaryFile(dir=cwd.parent) as errors, \
            subprocess.Popen(cmd, cwd=cwd, env=env, stdin=input_file,
                          stdout=subprocess.PIPE if consume else subprocess.DEVNULL,
                          stderr=errors) as process:
        parse_error = None
        try:
            value = consume(process.stdout) if consume else None
        except RestoreError as exc:
            # An unsuccessful unbundle can close its output without a header.
            # Preserve its exit status while draining bounded chunks.
            parse_error = exc
            while process.stdout.read(65536):
                pass
        except BaseException:
            process.kill()
            raise
        status = process.wait()
        if status:
            # Only report known failure categories, never raw Git messages.
            errors.seek(0)
            diagnostic = errors.read(65536).lower()
            reasons = (b'too many open files', b'cannot lock ref', b'no space left',
                       b'early eof', b'pack is corrupted', b'pack checksum mismatch',
                       b'unresolved delta', b'index-pack died', b'invalid index-pack',
                       b'missing blob', b'missing tree', b'missing commit', b'bad object',
                       b'out of memory', b'inflate returned', b'invalid object')
            reason = next((r.decode() for r in reasons if r in diagnostic), 'unspecified')
            step = 'bundle ' + args[1] if args[0] == 'bundle' else args[0]
            raise RestoreError(f'Git restore check failed during {step} (status {status}, {reason})')
        if parse_error is not None:
            raise parse_error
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
    mirror = directory / 'mirror.git'
    _git(directory, 'init', '--bare', '--template=', mirror)
    _git(mirror, 'bundle', 'verify', bundle)
    original = _git(mirror, 'bundle', 'list-heads', bundle,
                    consume=lambda stream: _refs(db, stream, bundle=True))
    _compare(original, expected)
    # Import the pack into the still-empty store. Recheck the advertised refs
    # before installing them in small, create-only transactions.
    imported = _git(mirror, 'bundle', 'unbundle', bundle,
                    consume=lambda stream: _refs(db, stream, bundle=True))
    _compare(imported, expected)
    rows = db.execute('SELECT line FROM inventory ORDER BY line')
    while batch := rows.fetchmany(64):
        with tempfile.TemporaryFile(dir=directory) as commands:
            for (line,) in batch:
                oid, ref = line.rstrip(b'\n').split(b' ', 1)
                _require(b'\x00' not in ref, 'Invalid ref name')
                commands.write(b'create ' + ref + b'\x00' + oid + b'\x00')
            commands.seek(0)
            _git(mirror, 'update-ref', '--stdin', '-z', input_file=commands)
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
