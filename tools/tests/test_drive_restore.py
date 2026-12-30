"""Small offline fixtures. Never read an actual backup or contact any service."""
import contextlib
import gzip
import importlib.util
import io
import json
import os
from pathlib import Path
import subprocess
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch


spec = importlib.util.spec_from_file_location('drive_restore', Path(__file__).resolve().parents[1] / 'drive_restore.py')
drive = importlib.util.module_from_spec(spec)
spec.loader.exec_module(drive)
r = drive.r


class DriveTests(unittest.TestCase):
    def setUp(self):
        area = tempfile.TemporaryDirectory()
        self.addCleanup(area.cleanup)
        self.work = Path(area.name)
        self.folder = self.work / 'flat'
        self.folder.mkdir()
        self.out = self.work / 'recovered'
        for target in ['socket.socket.connect', 'socket.getaddrinfo']:
            block = patch(target, side_effect=AssertionError('No network'))
            block.start()
            self.addCleanup(block.stop)

    def save(self, data):
        digest = r.sha(data)
        (self.folder / ('data-' + digest)).write_bytes(data)
        return digest

    def fixture(self):
        store = self.work / 'synthetic.git'
        store.mkdir()

        def git(*args, data=b''):
            env = dict(PATH=os.environ['PATH'], GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_NOSYSTEM='1',
                       GIT_ALLOW_PROTOCOL='file')
            return subprocess.run(['git', '-c', 'core.hooksPath=' + os.devnull, *args], cwd=store,
                                  env=env, input=data, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                                  check=True).stdout.strip().decode()

        git('init', '--bare', '--template=', '--initial-branch=main')
        tree = git('mktree')
        who = 'Fixture <nobody@example.invalid> 1000000000 +0000'
        body = f'tree {tree}\nauthor {who}\ncommitter {who}\n\nfixture\n'
        main = git('hash-object', '-w', '-t', 'commit', '--stdin', data=body.encode())
        git('update-ref', 'refs/heads/main', main)
        bundle = self.work / 'fixture.bundle'
        git('bundle', 'create', bundle, '--all')
        raw = bundle.read_bytes()
        sha = r.sha(raw)
        bundle.rename(self.folder / ('base-00000-' + sha))
        (self.folder / 'bundle.json').write_bytes(b'fixture')
        expected = dict(main=main, heads=1, tags=0, commits=1, main_commits=1, paths=0, logical_bytes=0,
                        ref_digest=r.sha(f'{main} refs/heads/main\n'.encode()),
                        object_digest=r.sha(''.join(sorted([tree+'\n', main+'\n'])).encode()))
        state = dict(expected, objects=2, refs={'refs/heads/main': main}, commit_digest=r.sha((main+'\n').encode()))
        lines = []
        for kind, key, body in [('media', '../../unsafe', b'abc'), ('source', '/absolute', b'defg')]:
            info = dict(key=key, size=len(body), custom={'note': 'preserved'})
            rec = dict(sha=r.sha(body), parts=[self.save(body)])
            lines.append(r.encode([kind, info, rec])+b'\n')
        index = self.save(gzip.compress(b''.join(lines)))
        stats = dict(media=1, media_bytes=3, source=1, source_bytes=4, originals=0, pointers=0)
        receipt = dict(format=1, base=r.base.MANIFEST, git=state, packs=[], index=[index], stats=stats)
        snap = gzip.compress(r.encode(receipt))
        name = 'snap-' + '1'*20 + '-' + r.sha(snap)
        (self.folder / name).write_bytes(snap)
        # Production constants require thousands of objects and a multi-GB bundle.
        # Simulate a roomy Linux recovery disk only for these few-byte fixtures.
        attrs = dict(EXPECTED=expected, OBJECTS=2, SIZE=len(raw), BUNDLE=sha, COUNT=1,
                     manifest=lambda data: [(r.base.PREFIX+'00000-'+sha, len(raw), sha)] if data == b'fixture' else [])
        for change in [patch.multiple(r.base, **attrs), patch.object(r, 'audit', return_value=stats),
                       patch.object(r.shutil, 'disk_usage', return_value=SimpleNamespace(free=3*1024**3))]:
            change.start()
            self.addCleanup(change.stop)
        return name

    def test_flat_export_produces_verified_bare_mirror_and_hashed_mapping(self):
        name = self.fixture()
        before = {p.name: p.read_bytes() for p in self.folder.iterdir()}
        with contextlib.redirect_stdout(io.StringIO()):
            report = drive.restore(self.folder, name, self.out)
        self.assertEqual(report, json.loads((self.out / 'RESTORED.json').read_bytes()))
        self.assertEqual(r.check._scalar(self.out / 'mirror.git', 'rev-parse', 'HEAD'), report['git']['main'])
        self.assertEqual(r.check._scalar(self.out / 'mirror.git', 'rev-parse', '--is-bare-repository'), 'true')
        rows = [json.loads(line) for line in (self.out / 'objects.jsonl').read_bytes().splitlines()]
        self.assertEqual(len(rows), 2)
        for row in rows:
            key = row['metadata']['key']
            self.assertEqual(row['metadata']['custom']['note'], 'preserved')
            self.assertEqual(row['path'], row['kind'] + '/' + r.sha(key.encode()))
            self.assertEqual(r.sha((self.out / row['path']).read_bytes()), row['receipt']['sha'])
        self.assertEqual(before, {p.name: p.read_bytes() for p in self.folder.iterdir()})

    def test_short_space_blocks_restore(self):
        name = self.fixture()
        with patch.object(r.shutil, 'disk_usage', return_value=SimpleNamespace(free=1024)), \
                contextlib.redirect_stdout(io.StringIO()), self.assertRaisesRegex(r.check.RestoreError, 'storage'):
            drive.restore(self.folder, name, self.out)
        self.assertFalse(self.out.exists())

    def test_no_overwrite_and_no_writes_inside_export(self):
        name = 'snap-'+'0'*20+'-'+'1'*64
        self.out.mkdir()
        for path in [self.out, self.folder/'nested']:
            with self.assertRaises(r.check.RestoreError):
                drive.restore(self.folder, name, path)
        self.assertFalse(list(self.out.iterdir()))
        self.assertFalse(list(self.folder.iterdir()))

    def test_invalid_snapshot_or_corrupt_object_leaves_no_output(self):
        name = self.fixture()
        (self.folder / ('data-' + r.sha(b'abc'))).write_bytes(b'bad')
        for candidate in ['latest', '../'+name, name.replace('-', '/', 1), name]:
            with contextlib.redirect_stdout(io.StringIO()), self.assertRaises(r.check.RestoreError):
                drive.restore(self.folder, candidate, self.out)
            self.assertFalse(os.path.lexists(self.out))

    def test_local_reader_rejects_links_and_invalid_filenames(self):
        client = drive.FlatExport(self.folder)
        (self.folder / 'bundle.json').symlink_to(self.work / 'external')
        with self.assertRaises(OSError):
            client.get('bundle.json', 123, 1)
        with self.assertRaises(r.check.RestoreError):
            client.get('../bundle.json', 123, 1)
        with self.assertRaises(r.check.RestoreError):
            client.read('data/../../other')


if __name__ == '__main__':
    unittest.main()
