"""Tiny generated object streams only. No credentials, network or project files."""
import importlib.util
import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('recovery',Path(__file__).resolve().parents[1]/'recovery.py')
r = importlib.util.module_from_spec(spec)
spec.loader.exec_module(r)


class Store:
    def __init__(self):
        self.vault = {}
        self.live = {'media': {'v2/public/books/a.pdf': b'abc'}, 'source': {}}
        self.reads = 0

    def listing(self, kind):
        if kind == 'data':
            for key, data in self.vault.items():
                yield dict(key=key, size=len(data))
        else:
            for key, data in self.live[kind].items():
                yield dict(key=key, size=len(data), version=r.sha(data), custom={'sha256':r.sha(data)})

    def request(self, kind, name, limit, extra):
        self.reads += 1
        offset = int(extra['X-Pod-Start'])
        return self.live[kind][name][offset:offset+limit]

    def save(self, block):
        self.vault.setdefault('data/'+r.sha(block),block)
        return r.sha(block)

    def read(self, name):
        return self.vault[name]


class Tests(unittest.TestCase):
    def setUp(self):
        self.s = Store()
        self.area = tempfile.TemporaryDirectory()
        self.addCleanup(self.area.cleanup)
        self.root = Path(self.area.name)
        self.db = self.fresh()
        self.chunk = patch.object(r, 'BLOCK', 2)
        self.chunk.start()
        self.addCleanup(self.chunk.stop)

    def fresh(self):
        db = sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        r.init_db(db)
        return db

    def test_second_inventory_reuses_chunks_and_retains_old_versions(self):
        r.scan(self.s,self.db)
        index = self.root/'i.gz'
        r.index_write(self.db,index)
        db = self.fresh()
        r.index_read(db,index)
        self.assertEqual(self.s.reads,2)
        r.scan(self.s, db)
        self.assertEqual(self.s.reads,2)
        db = self.fresh()
        r.index_read(db,index)
        self.s.live['media']['v2/public/books/a.pdf'] = b'def'
        r.scan(self.s, db)
        self.s.live.clear()
        r.restore_media(self.s,self.db,self.root)
        self.assertEqual(r.destination(self.root,'media','v2/public/books/a.pdf').read_bytes(), b'abc')

    def test_corruption_is_detected_offline(self):
        r.scan(self.s,self.db)
        self.s.vault['data/'+r.sha(b'ab')] = b'xx'
        with self.assertRaisesRegex(r.check.RestoreError,'media bytes'):
            r.restore_media(self.s,self.db,self.root)

    def test_disappearing_key_and_empty_first_run_rejected(self):
        r.scan(self.s,self.db)
        index = self.root/'i.gz'
        r.index_write(self.db,index)
        self.s.live['media'].clear()
        db = self.fresh()
        r.index_read(db,index)
        with self.assertRaisesRegex(r.check.RestoreError,'absent'):
            r.scan(self.s,db)
        with self.assertRaisesRegex(r.check.RestoreError,'baseline'):
            r.audit(None,self.fresh())

    def test_full_source_digest_and_chunk_sequence(self):
        name = 'v1/'+'0'*32+'/'+r.sha(b'abc')+'/'
        self.s.live['source'] = {name+'000000':b'ab',name+'000001':b'c'}
        r.scan(self.s,self.db)
        r.restore_media(self.s,self.db,self.root)
        self.db.execute("DELETE FROM inventory WHERE kind='media'")
        self.db.executemany("INSERT INTO inventory VALUES ('media',?,?,?,1)",
            ((str(i),b'{"size":0}',r.encode(dict(sha=r.sha(b''),parts=[]))) for i in range(2181)))
        with patch.object(r.check,'_git',side_effect=[{},[],{},[],{},[]]),patch.object(r,'pointer_audit',return_value=0):
            self.assertEqual(r.audit(None,self.db,self.root)['originals'],1)
            self.db.execute('DROP TABLE originals')
            r.destination(self.root,'source',name+'000001').write_bytes(b'z')
            with self.assertRaisesRegex(r.check.RestoreError,'checksum mismatch'):
                r.audit(None,self.db,self.root)
            self.db.execute('DROP TABLE originals')
            self.db.execute("DELETE FROM inventory WHERE name=?", (name+'000000',))
            with self.assertRaisesRegex(r.check.RestoreError,'chunk sequence'):
                r.audit(None,self.db,self.root)

    def test_recovery_forbids_live_reads_and_writes(self):
        for op in ('source','media','seal','list-source','data'):
            with self.assertRaises(r.check.RestoreError):
                r.Client(True).request(op)
