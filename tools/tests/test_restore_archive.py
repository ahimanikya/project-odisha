"""Exercise the guarded download using only tiny synthetic chunks."""
import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec=importlib.util.spec_from_file_location('restore_archive',Path(__file__).resolve().parents[1]/'restore_archive.py')
a=importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)


class Download(unittest.TestCase):
    def attempt(self,*,broken=False,bad_key=False,wrong_bundle=False):
        chunks=[b'first',b'last']
        bundle=b''.join(chunks)
        sha=lambda data:hashlib.sha256(data).hexdigest()
        items=[[a.PREFIX+f'{i:05d}-'+sha(v),len(v),sha(v)] for i,v in enumerate(chunks)]
        if bad_key:
            items[1][0]=items[1][0].replace(a.PREFIX,'other/')
        expected=sha(b'wrong') if wrong_bundle else sha(bundle)
        raw=json.dumps(dict(format='git-bundle-v2',main=a.EXPECTED['main'],refs=1019,
                            bytes=len(bundle),sha256=expected,parts=items)).encode()
        class Fake:
            def get(self,name,limit,attempts):
                if name=='bundle.json': return raw
                part=int(name[:5])
                return b'xxxx' if broken and part==1 else chunks[part]
        with tempfile.TemporaryDirectory() as folder,patch.multiple(
                a,COUNT=2,SIZE=len(bundle),BUNDLE=expected,MANIFEST=sha(raw)):
            path=Path(folder)/'test'
            a.download(Fake(),path)
            self.assertEqual(path.read_bytes(),bundle)
            with self.assertRaises(FileExistsError): a.download(Fake(),path)

    def test_valid(self): self.attempt()

    def test_corruption(self):
        for option in ('broken','bad_key','wrong_bundle'):
            with self.assertRaises(RuntimeError): self.attempt(**{option:True})
        with self.assertRaises(RuntimeError): a.manifest(b'{}')


if __name__=='__main__': unittest.main()
