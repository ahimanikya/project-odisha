import hashlib,io,os,shlex,subprocess as sp,sys,tempfile,unittest
from pathlib import Path
import assets as a


class TestAssets(unittest.TestCase):
    def test_pointer(self):
        with self.assertRaises(RuntimeError): a.parse(a.MAGIC+b'../bad\n')
        self.assertTrue(a.eligible('new.JPEG'))
        self.assertFalse(a.eligible('article.md'))

    def test_chunk_integrity(self):
        value=b'x'*a.LIMIT
        ptr=a.MAGIC+b'1'*32+b' '+hashlib.sha256(value).hexdigest().encode()+b' '+str(len(value)).encode()+b'\n'
        for bad in (b'',b'z'*a.LIMIT):
            with self.assertRaises(RuntimeError): a.restore(ptr,io.BytesIO(),lambda _:bad)
        out=io.BytesIO()
        a.restore(ptr,out,lambda _:value)
        self.assertEqual(out.getvalue(),value)

    def test_normal_commit_and_failure(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            env={k:v for k,v in os.environ.items() if not k.startswith('GIT_')}
            def run(*args,ok=True):
                r=sp.run(['git',*args],cwd=root,env=env,stdout=sp.PIPE,stderr=sp.PIPE)
                self.assertEqual(r.returncode==0,ok,r.stderr.decode()[:400])
                return r.stdout
            run('init','-q','--template=')
            run('config','user.name','Test')
            run('config','user.email','test@example.org')
            run('config','commit.gpgSign','false')
            run('config','core.hooksPath',str(root/'.git/hooks'))
            cli=root/'.git/test-store'
            cli.write_text("""#!/usr/bin/env python3
import os,sys
if os.environ.get('FAIL'): sys.exit(1)
if sys.argv[3]=='put':
    assert sys.stdin.buffer.read()==b'x'*(5242880+1)
else: sys.stdout.buffer.write(b'x'*(5242880+1))
""")
            cli.chmod(0o700)
            env['WRANGLER_BIN']=str(cli)
            path=root/'tools/source_store/assets.py'
            path.parent.mkdir(parents=True)
            path.write_text('# fixture marker')
            (root/'.git/hooks').mkdir(exist_ok=True)
            hook=root/'.git/hooks/pre-commit'
            command=shlex.join([sys.executable,'-I',str(Path(a.__file__).resolve())])
            hook.write_text('#!/bin/sh\nexec '+command+' staged\n')
            hook.chmod(0o700)
            (root/'.git/info').mkdir(exist_ok=True)
            (root/'.git/info/attributes').write_text('*.png filter=pod\n')
            for action in ['clean','smudge']: run('config','filter.pod.'+action,command+' '+action+' %f')
            run('config','filter.pod.required','true')
            image=root/'image with spaces.png'
            image.write_bytes(b'x'*(a.LIMIT+1))
            run('add','.')
            original=run('rev-parse',':'+image.name)
            env['FAIL']='yes'
            run('commit','-qm','failed',ok=False)
            self.assertEqual(original,run('rev-parse',':'+image.name))
            del env['FAIL']
            run('commit','-qm','verified')
            pointer=run('show','HEAD:'+image.name)
            self.assertEqual(a.parse(pointer)[2],a.LIMIT+1)
            self.assertEqual(image.read_bytes(),b'x'*(a.LIMIT+1))
            self.assertEqual(run('status','--porcelain'),b'')
            self.assertEqual(run('cat-file','--filters','HEAD:'+image.name),image.read_bytes())
            image.write_bytes(b'z'*(a.LIMIT+1))
            self.assertTrue(run('status','--porcelain'))
            run('add',image.name)
            self.assertFalse(run('show',':'+image.name).startswith(a.MAGIC))
            self.assertTrue(run('diff','--cached','--name-only'))

if __name__=='__main__': unittest.main()
