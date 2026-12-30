#!/usr/bin/env python3
"""Offline recovery from an explicitly selected flat Google Drive export.

Use Python 3.11+ and Git on a Linux machine with ample local disk. Run the
trusted recovery scripts from outside the export, with -I -B. The output
directory must be new, outside the export, and have an existing parent.
"""
import argparse
import contextlib
import importlib.util
import json
import os
from pathlib import Path
import re
import sqlite3
import stat
import sys
import tempfile


spec = importlib.util.spec_from_file_location('recovery', Path(__file__).resolve().with_name('recovery.py'))
r = importlib.util.module_from_spec(spec)
spec.loader.exec_module(r)


class FlatExport:
    """Only the read interfaces used by recovery.run in explicit restore mode."""
    restore = True

    def __init__(self, folder):
        r.require(stat.S_ISDIR(folder.lstat().st_mode), 'Expected a real export directory')
        self.folder = folder.resolve(strict=True)

    def _read(self, name, limit):
        fd = os.open(self.folder / name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
        with os.fdopen(fd, 'rb') as stream:
            info = os.fstat(fd)
            r.require(stat.S_ISREG(info.st_mode) and 0 < info.st_size <= limit, 'Invalid export file')
            data = stream.read(limit + 1)
            r.require(len(data) == info.st_size, 'Export file changed during recovery')
            return data

    def get(self, name, limit, attempts):
        if name != 'bundle.json':
            r.require(re.fullmatch('[0-9]{5}-' + r.SHA, name), 'Invalid base part name')
            name = 'base-' + name
        return self._read(name, limit)

    def read(self, key):
        r.require(re.fullmatch(r.SNAP, key) or re.fullmatch('data/' + r.SHA, key), 'Invalid export key')
        data = self._read(key.replace('/', '-'), 2**25)
        r.require(r.sha(data) == key[-64:], 'Export checksum mismatch')
        return data


def restore(export: Path, snapshot: str, output: Path) -> dict:
    r.require(re.fullmatch('snap-[0-9]{20}-' + r.SHA, snapshot), 'Select an exact snapshot filename')
    client = FlatExport(export)
    r.require(not os.path.lexists(output), 'Output already exists')
    output = output.parent.resolve(strict=True) / output.name
    r.require(not output.is_relative_to(client.folder), 'Output must be outside the export')
    with tempfile.TemporaryDirectory(dir=output.parent, prefix='.drive-restore-') as scratch:
        work = Path(scratch)
        root = work / 'verified'
        root.mkdir(mode=0o700)
        with contextlib.closing(sqlite3.connect(work / 'audit.sqlite')) as db:
            _, receipt = r.run(client, 'restore', root, db, '', selected=snapshot.replace('-', '/', 1))
            with (root / 'objects.jsonl').open('xb') as out:
                rows = db.execute('SELECT kind,name,meta,receipt FROM inventory ORDER BY kind,name')
                for kind, key, meta, evidence in rows:
                    path = r.destination(root, kind, key).relative_to(root).as_posix()
                    out.write(r.encode(dict(kind=kind, path=path, metadata=json.loads(meta),
                                            receipt=json.loads(evidence))) + b'\n')
        report = dict(snapshot=snapshot, git={k: v for k, v in receipt['git'].items() if k != 'refs'},
                      stats=receipt['stats'])
        with (root / 'RESTORED.json').open('xb') as out:
            out.write(r.encode(report) + b'\n')
        # Reserve exclusively after all checks. Rename on the same disk without copying.
        output.mkdir(mode=0o700)
        root.rename(output)
        return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--export', required=True, type=Path)
    parser.add_argument('--snapshot', required=True)
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    os.umask(0o077)
    try:
        restore(args.export, args.snapshot, args.output)
    except Exception as error:
        reason = str(error) if type(error) in (r.check.RestoreError, RuntimeError) else type(error).__name__
        print('Offline restore stopped during', r.PHASE, reason, file=sys.stderr)
        return 1
    print('Verified Git mirror, objects and private metadata mapping are ready.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
