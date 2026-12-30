"""Private snapshot rehearsal for a disposable, GitHub-hosted Linux job only."""
import hashlib
import http.client
import importlib.util
import json
import os
from pathlib import Path
import re
import shutil
import sys
import tempfile
import time
import urllib.parse

PREFIX = 'git/v1/38b1d1fadaae4ceda6c20fb745d0251f/'
MANIFEST = '8f186eba903fbb11a7ba22bcf3645e94b1367e7429810e94d5abbc7a9ac9919d'
BUNDLE = 'bf0325913029c029ed25ac6ab1d4c08931d24bfba18451eafcea76f29bc306e9'
SIZE = 4_141_109_725
COUNT = 124
OBJECTS = 78_932
EXPECTED = {
    'main':'da8bce48c84f8be20e0be35fb688e88c64f7e434',
    'heads':986, 'tags':33, 'commits':3294, 'main_commits':2845,
    'paths':24360, 'logical_bytes':5265686214,
    'ref_digest':'8c79917add13a0b605fc55afd37c241f054423718f28989540f7e3e2a2756036',
    'object_digest':'9ad2c08dd020f4ffba07cec6ad121a37a3e48afbf3ac7eec4cf5b040e5cc3f8c'
}


def require(ok, reason):
    if not ok:
        raise RuntimeError(reason)


def manifest(raw):
    require(hashlib.sha256(raw).hexdigest() == MANIFEST, 'Manifest digest mismatch')
    info = json.loads(raw)
    require(info['format']=='git-bundle-v2' and info['main']==EXPECTED['main'] and
            info['refs']==1019 and info['bytes']==SIZE and info['sha256']==BUNDLE,
            'Unexpected archive identity')
    parts = info['parts']
    require(len(parts)==COUNT and sum(row[1] for row in parts)==SIZE, 'Incorrect archive dimensions')
    for i,(key,n,sha) in enumerate(parts):
        require(0<n<=36*1024*1024 and re.fullmatch('[0-9a-f]{64}',sha) and
                key==PREFIX+f'{i:05d}-{sha}', 'Invalid part')
    return parts


class Reader:
    token = None
    refresh = 0

    def identity(self):
        if self.token and time.monotonic()<self.refresh:
            return self.token
        url=urllib.parse.urlsplit(os.environ['ACTIONS_ID_TOKEN_REQUEST_URL'])
        require(url.scheme=='https' and url.hostname.endswith('.actions.githubusercontent.com') and
                not url.username and not url.password,'Unexpected token endpoint')
        conn=http.client.HTTPSConnection(url.hostname,timeout=30)
        try:
            query=url.query+('&' if url.query else '')+'audience=project-odisha-restore-20261230'
            conn.request('GET',url.path+'?'+query,
                         headers={'Authorization':'Bearer '+os.environ['ACTIONS_ID_TOKEN_REQUEST_TOKEN']})
            response=conn.getresponse()
            require(response.status==200,'GitHub identity unavailable')
            self.token=json.loads(response.read(32768))['value']
            self.refresh=time.monotonic()+110
            return self.token
        finally:
            conn.close()

    def get(self, name, limit, attempts):
        for attempt in range(attempts):
            conn=http.client.HTTPSConnection('projectodisha.org',timeout=100)
            try:
                conn.request('GET','/_pod-restore-20261230/'+name,
                             headers={'Authorization':'Bearer '+self.identity(),'Accept-Encoding':'identity'})
                r=conn.getresponse()
                if r.status==200:
                    data=r.read(limit+1)
                    require(0<len(data)<=limit,'Invalid response length')
                    return data
                if r.status in (401,403,404):
                    self.refresh=0
            except (OSError,http.client.HTTPException):
                pass
            finally:
                conn.close()
            if attempt+1<attempts:
                if attempt==0 and attempts>5:
                    print('Waiting for the temporary run-specific archive reader.',flush=True)
                time.sleep(min(15,3*(attempt+1)))
        raise RuntimeError('Archive read unavailable')


def download(reader, target):
    parts=manifest(reader.get('bundle.json',128*1024,48))
    full=hashlib.sha256()
    with target.open('xb') as out:
        for index,(key,size,sha) in enumerate(parts,1):
            block=reader.get(key[len(PREFIX):],size,5)
            require(len(block)==size and hashlib.sha256(block).hexdigest()==sha,
                    'Part verification failed at index '+str(index))
            full.update(block)
            out.write(block)
            if index%20==0 or index==COUNT:
                print(f'Checked {index}/{COUNT} archive parts',flush=True)
    require(target.stat().st_size==SIZE and full.hexdigest()==BUNDLE,'Archive digest mismatch')


def main():
    require(os.environ.get('RUNNER_ENVIRONMENT')=='github-hosted' and
            os.environ.get('GITHUB_REPOSITORY')=='ahimanikya/project-odisha' and
            os.environ.get('GITHUB_REF')=='refs/heads/main' and
            os.environ.get('GITHUB_EVENT_NAME')=='workflow_dispatch' and
            os.environ.get('GITHUB_ACTOR_ID')=='308499' and os.environ.get('RUNNER_OS')=='Linux',
            'This restore is restricted to a hosted main-branch rehearsal')
    helper=Path(__file__).with_name('restore_check.py')
    spec=importlib.util.spec_from_file_location('restore_check',helper)
    check=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(check)
    scratch=Path(os.environ['RUNNER_TEMP'])
    available=shutil.disk_usage(scratch).free
    print('Available runner bytes',available,flush=True)
    require(available>=SIZE*2+2*1024**3,'Insufficient working space')
    with tempfile.TemporaryDirectory(dir=scratch,prefix='pod-restore-') as tmp:
        work=Path(tmp)
        target=work/'private.bundle'
        download(Reader(),target)
        print('Bundle digest and length verified. Starting independent mirror restoration.',flush=True)
        for key in ('ACTIONS_ID_TOKEN_REQUEST_TOKEN','ACTIONS_ID_TOKEN_REQUEST_URL'):
            os.environ.pop(key,None)
        result=check.verify(target,work,EXPECTED)
        require(all(result.get(key)==value for key,value in EXPECTED.items()),'Snapshot differs')
        require(result['objects']==OBJECTS and result['fsck'] and result['mirror'] and result['bundle_verified'],
                'Incomplete restoration')
    require(not work.exists(),'Disposable restore directory still exists')
    print('Restored and verified 78,932 Git objects and 1,019 refs. Temporary mirror removed.')
    with open(os.environ['GITHUB_STEP_SUMMARY'],'a') as out:
        out.write('## Project Odisha archive restoration passed\n\n'
                  'The 30 December 2026 snapshot restored into an empty Git mirror from R2. '
                  'All 124 parts and the complete 4,141,109,725-byte bundle matched their SHA-256 checksums.\n\n'
                  '| Check | Verified |\n|---|---|\n'
                  '| Branches and tags | 986 and 33 |\n| Reachable commits | 3,294 |\n'
                  '| Reachable objects | 78,932 |\n| Main history | 2,845 commits |\n'
                  '| Main tree | 24,360 paths, 5,265,686,214 logical bytes |\n'
                  '| Full Git integrity check | Passed |\n| Temporary files | Removed |\n\n'
                  'The job did not check out files, push refs, upload artifacts or publish the site.\n')


if __name__=='__main__':
    try:
        main()
    except Exception as err:
        print('Restore failed:',str(err) if isinstance(err,RuntimeError) else type(err).__name__,file=sys.stderr)
        raise SystemExit(1)
