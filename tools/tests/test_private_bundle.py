"""Exercise archive format, readback and recovery without any live credentials."""
import contextlib,io,json,os,subprocess as sp,sys,tempfile,unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import private_bundle as bundle

class Recovery(unittest.TestCase):
    def test_full_history_branch_tag_and_corruption(self):
        with tempfile.TemporaryDirectory() as root, patch.dict(os.environ,clear=False):
            for k in list(os.environ):
                if k.startswith('GIT_'): del os.environ[k]
            base=Path.cwd()
            self.addCleanup(os.chdir,base)
            os.chdir(root)
            try:
                def git(*args):
                    return sp.check_output(['git','-c','user.name=Test','-c','user.email=test@example.org',
                        '-c','commit.gpgSign=false','-c','core.hooksPath=/dev/null',*args]).strip()
                git('init','--template=','-q')
                refs='refs/pod-snapshots/20261230/'
                for n in ['one','two']:
                    Path('book').write_text(n)
                    git('add','book')
                    git('commit','-qm',n)
                    git('update-ref',refs+('tags/first' if n=='one' else 'heads/main'),'HEAD')
                git('update-ref',refs+'heads/another','HEAD^')
                tip=git('rev-parse','HEAD')
                objects={}
                def remote(op,key,data=None):
                    if op=='put': objects[key]=data
                    else: return objects[key]
                with patch.object(bundle,'r2',remote),patch.object(bundle,'SIZE',128):
                    with contextlib.redirect_stdout(io.StringIO()):
                        bundle.archive('20261230',Path('receipt'))
                    report=json.loads(Path('receipt').read_text())
                    self.assertGreater(report['parts'],1)
                    args=report['key'],report['manifest_sha256']
                    with open('test.bundle','x') as f,patch.object(sys,'stdout',f):
                        bundle.read(*args)
                    git('clone','--mirror','--quiet','test.bundle','mirror.git')
                    self.assertEqual(tip,git('-C','mirror.git','rev-parse','refs/heads/main'))
                    self.assertEqual(git('-C','mirror.git','show','refs/tags/first:book'),b'one')
                    self.assertEqual(git('-C','mirror.git','show','refs/heads/another:book'),b'one')
                    git('-C','mirror.git','fsck','--full')
                    objects[next(iter(objects))]=b'corruption'
                    with self.assertRaises(RuntimeError),open(os.devnull,'w') as f,patch.object(sys,'stdout',f):
                        bundle.read(*args)
            finally:
                os.chdir(base)

if __name__=='__main__': unittest.main()
