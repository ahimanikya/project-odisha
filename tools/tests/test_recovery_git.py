"""Offline incremental captures against tiny, local, disposable Git fixtures."""
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch


def load(name):
    spec = importlib.util.spec_from_file_location(name, Path(__file__).resolve().parents[1] / (name + '.py'))
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


check = load('restore_check')
git = load('recovery_git')


def digest(lines):
    return hashlib.sha256(''.join(sorted(line + '\n' for line in lines)).encode()).hexdigest()


class RecoveryTests(unittest.TestCase):
    def fixture(self, *args, data=b''):
        env = dict(PATH=os.environ['PATH'], GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_NOSYSTEM='1',
                   GIT_ALLOW_PROTOCOL='file')
        return subprocess.run(['git', '-c', 'core.hooksPath=' + os.devnull, *args], cwd=self.remote,
                              input=data, env=env, check=True, stdout=subprocess.PIPE,
                              stderr=subprocess.DEVNULL).stdout.strip().decode()

    def revision(self, message, parent=None):
        blob = self.fixture('hash-object', '-w', '--stdin', data=message.encode())
        tree = self.fixture('mktree', data=f'100644 blob {blob}\tfile\n'.encode())
        who = 'Fixture <nobody@example.invalid> 1000000000 +0000'
        previous = f'parent {parent}\n' if parent else ''
        commit = f'tree {tree}\n{previous}author {who}\ncommitter {who}\n\n{message}\n'
        oid = self.fixture('hash-object', '-w', '-t', 'commit', '--stdin', data=commit.encode())
        self.fixture('update-ref', 'refs/heads/main', oid)
        return oid, tree, blob

    def setUp(self):
        area = tempfile.TemporaryDirectory()
        self.addCleanup(area.cleanup)
        self.root = Path(area.name)
        self.remote, self.bundle = self.root / 'remote.git', self.root / 'base.bundle'
        self.remote.mkdir()
        self.fixture('init', '--bare', '--template=', '--initial-branch=main')
        self.base, tree, blob = self.revision('base')
        refs = ['refs/heads/main', 'refs/heads/old', 'refs/tags/old']
        for name in refs[1:]:
            self.fixture('update-ref', name, self.base)
        self.fixture('bundle', 'create', self.bundle, '--all')
        self.expected = dict(main=self.base, heads=2, tags=1, commits=1, main_commits=1,
                             paths=1, logical_bytes=4, objects=3,
                             object_digest=digest([self.base, tree, blob]),
                             ref_digest=digest(f'{self.base} {name}' for name in refs))
        self.repo = self.root / 'sandbox.git'
        git.init(self.bundle, self.repo, self.expected)
        local = patch.object(git, '_SOURCE', (self.remote.as_uri(), 'file'))
        local.start()
        self.addCleanup(local.stop)

    def test_two_rounds_and_removed_refs_replay_independently(self):
        first, _, _ = self.revision('round one', self.base)
        self.fixture('update-ref', 'refs/heads/new', first)
        earlier, later = [], []
        one = json.loads(json.dumps(git.capture(self.repo, earlier.append)))
        self.assertEqual(len(earlier), 1)
        self.assertEqual(one['heads'], 3)
        self.assertEqual(one['commits'], 2)
        self.assertEqual(one['commit_digest'], digest([self.base, first]))
        final, _, _ = self.revision('second', first)
        self.fixture('update-ref', '-d', 'refs/heads/old')
        self.fixture('update-ref', '-d', 'refs/tags/old')
        self.fixture('update-ref', 'refs/tags/release', final)
        two = git.capture(self.repo, later.append)
        self.assertEqual(len(later), 1)
        self.assertEqual(two['refs'], {'refs/heads/main': final, 'refs/heads/new': first,
                                      'refs/tags/release': final})
        self.assertEqual(two['objects'], 9)
        self.assertEqual(two['logical_bytes'], 6)
        self.assertEqual(git.capture(self.repo, self.fail), two)
        replay = self.root / 'replay.git'
        git.init(self.bundle, replay, self.expected)
        for packs, state in [(earlier, one), (later, two)]:
            for pack in packs:
                git.apply_pack(replay, pack)
            self.assertEqual(git.restore_refs(replay, state), state)

    def test_unrelated_or_changed_repositories_are_refused(self):
        with self.assertRaises(check.RestoreError):
            git.init(self.bundle, self.remote, self.expected)
        with self.assertRaises(check.RestoreError):
            git.capture(self.remote, self.fail)
        with self.assertRaises(check.RestoreError):
            git.apply_pack(self.remote, self.bundle)
        with self.assertRaises(check.RestoreError):
            git.restore_refs(self.remote, {})
        (self.repo / 'config').write_text('[core]\n bare = true\n')
        with self.assertRaisesRegex(check.RestoreError, 'configuration'):
            git.capture(self.repo, self.fail)

    def test_reject_corrupted_state_or_pack(self):
        state = git.capture(self.repo, self.fail)
        for field in ('ref_digest', 'object_digest', 'commit_digest', 'objects', 'commits', 'paths'):
            with self.subTest(field=field), self.assertRaisesRegex(check.RestoreError, field):
                git.restore_refs(self.repo, {**state, field: 'invalid'})
        with self.assertRaises(check.RestoreError):
            git.apply_pack(self.repo, self.bundle)
        with self.assertRaises(check.RestoreError):
            git.restore_refs(self.repo, {**state, 'refs': {'refs/heads/main': '0' * 40}})

    def test_remote_race_stops_before_saving_packs(self):
        self.revision('new', self.base)
        fetch = git._fetch
        def race(repo):
            return {**fetch(repo), 'refs/heads/main': self.base}
        called = []
        with patch.object(git, '_fetch', race), self.assertRaisesRegex(check.RestoreError, 'changed'):
            git.capture(self.repo, called.append)
        self.assertFalse(called)
        git.capture(self.repo, called.append)
        self.assertEqual(len(called), 1)
        git.capture(self.repo, self.fail)


if __name__ == '__main__':
    unittest.main()
