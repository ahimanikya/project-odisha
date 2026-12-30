#!/usr/bin/env python3
"""Tiny disposable bare repositories only. No checkout or external service."""
import contextlib
import hashlib
import importlib.util
import io
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch


SCRIPT = Path(__file__).resolve().parents[1] / 'restore_check.py'
spec = importlib.util.spec_from_file_location('restore_check', SCRIPT)
check = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check)


def digest(lines):
    return hashlib.sha256(''.join(sorted(line + '\n' for line in lines)).encode()).hexdigest()


class RestoreTests(unittest.TestCase):
    def git(self, *args, data=b''):
        return subprocess.run(['git', '-c', 'core.hooksPath=' + os.devnull, *args],
                              cwd=self.source, env=self.env, input=data, check=True,
                              stdout=subprocess.PIPE, stderr=subprocess.DEVNULL).stdout.strip().decode()

    def setUp(self):
        scratch = tempfile.TemporaryDirectory()
        self.addCleanup(scratch.cleanup)
        directory = Path(scratch.name)
        self.source = directory / 'fixture.git'
        self.work = directory / 'work'
        self.bundle = directory / 'private-fixture.bundle'
        self.source.mkdir()
        self.work.mkdir()
        self.env = {'PATH': os.environ['PATH'], 'GIT_CONFIG_NOSYSTEM': '1',
                    'GIT_CONFIG_GLOBAL': os.devnull, 'GIT_ALLOW_PROTOCOL': 'file'}
        self.git('init', '--bare', '--template=', '--initial-branch=main')
        # Create test objects directly in the synthetic bare store, including
        # repeated blob paths, an independent branch, and an annotated tag.
        def obj(kind, data):
            return self.git('hash-object', '-w', '-t', kind, '--stdin', data=data.encode())

        blob = obj('blob', 'abc')
        tree = self.git('mktree', data=f'100644 blob {blob}\ta\n100755 blob {blob}\tb\n'.encode())
        who = 'Fixture <example@example.invalid> 1000000000 +0000'

        def revision(message, parent=None):
            parents = f'parent {parent}\n' if parent else ''
            return obj('commit', f'tree {tree}\n{parents}author {who}\ncommitter {who}\n\n{message}\n')

        self.base = revision('start')
        self.main = revision('main', self.base)
        other = revision('other', self.base)
        tag = obj('tag', f'object {other}\ntype commit\ntag sample\ntagger {who}\n\nsample\n')
        refs = {'refs/heads/main': self.main, 'refs/heads/other': other, 'refs/tags/sample': tag}
        for ref, value in refs.items():
            self.git('update-ref', ref, value)
        self.expected = dict(main=self.main, heads=2, tags=1, commits=3, main_commits=2,
                             paths=2, logical_bytes=6,
                             ref_digest=digest(f'{oid} {ref}' for ref, oid in refs.items()),
                             object_digest=digest([self.base, self.main, other, tree, blob, tag]))

    def tearDown(self):
        self.assertEqual(list(self.work.iterdir()), [])

    def test_fresh_independent_mirror_and_private_output(self):
        self.git('bundle', 'create', self.bundle, '--all')
        output = io.StringIO()
        with patch.dict(os.environ, GIT_DIR=str(self.source), GIT_ALTERNATE_OBJECT_DIRECTORIES=str(self.source / 'objects')), \
                contextlib.redirect_stdout(output), contextlib.redirect_stderr(output):
            actual = check.verify(self.bundle, self.work, self.expected)
        self.assertEqual(output.getvalue(), '')
        self.assertEqual(actual, {**self.expected, 'objects': 6, 'bundle_verified': True,
                                  'fsck': True, 'mirror': True})
        self.assertTrue(self.bundle.is_file())

    def test_full_reference_count(self):
        commands = ''.join(f'create refs/heads/test/{i} {self.main}\n' for i in range(1016))
        self.git('update-ref', '--stdin', data=commands.encode())
        refs = self.git('for-each-ref', '--format=%(objectname) %(refname)').splitlines()
        self.git('bundle', 'create', self.bundle, '--all')
        expected = {**self.expected, 'heads': 1018, 'ref_digest': digest(refs)}
        actual = check.verify(self.bundle, self.work, expected)
        self.assertEqual(actual['heads'] + actual['tags'], 1019)
        self.assertTrue(actual['fsck'])

    def test_wrong_digest_or_counts_fail(self):
        self.git('bundle', 'create', self.bundle, '--all')
        for key, value in [('ref_digest', '0' * 64), ('object_digest', '0' * 64),
                           ('commits', 9), ('main_commits', 9), ('paths', 1), ('logical_bytes', 3)]:
            with self.subTest(key=key), self.assertRaisesRegex(check.RestoreError, key):
                check.verify(self.bundle, self.work, {**self.expected, key: value})

    def test_incremental_bundle_cannot_borrow_source_objects(self):
        self.git('bundle', 'create', self.bundle, 'refs/heads/main', '^' + self.base)
        with patch.dict(os.environ, GIT_ALTERNATE_OBJECT_DIRECTORIES=str(self.source / 'objects')), \
                self.assertRaisesRegex(check.RestoreError, 'during bundle'):
            check.verify(self.bundle, self.work, self.expected)

    def test_wrong_raw_head_cannot_be_hidden_by_branch_option(self):
        self.git('symbolic-ref', 'HEAD', 'refs/heads/other')
        self.git('bundle', 'create', self.bundle, '--all')
        with self.assertRaisesRegex(check.RestoreError, 'mismatch for main'):
            check.verify(self.bundle, self.work, self.expected)

    def test_unexpected_references_are_blocked(self):
        self.git('update-ref', 'refs/notes/private-example', self.main)
        self.git('bundle', 'create', self.bundle, '--all')
        with self.assertRaisesRegex(check.RestoreError, 'Unexpected reference type'):
            check.verify(self.bundle, self.work, self.expected)

    def test_corrupt_pack_cannot_pass_header_verification_alone(self):
        self.git('bundle', 'create', self.bundle, '--all')
        with self.bundle.open('r+b') as stream:
            stream.truncate(self.bundle.stat().st_size - 12)
        with self.assertRaises(check.RestoreError) as failure:
            check.verify(self.bundle, self.work, self.expected)
        self.assertNotIn('private-fixture', str(failure.exception))


if __name__ == '__main__':
    unittest.main()
