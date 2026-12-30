"""Private, versioned binary sources. Never edit working files in a commit hook."""
import hashlib
import json
import http.client
import os
from pathlib import Path
import re
import subprocess as sp
import sys
import time
import urllib.parse
import uuid

BUCKET = 'project-odisha-source-assets-v1'
LIMIT = 5 * 1024 * 1024
CHUNK = 16 * 1024 * 1024
EXT = frozenset(('png jpg jpeg webp tiff tif gif bmp heic heif avif psd ai eps jp2 jxl '
                 'pdf epub mobi doc docx odt ppt pptx xls xlsx ind dng raw '
                 'mp4 m4v mov mkv avi mpg mpeg webm wav aac m4a mp3 ogg opus flac '
                 'zip tar gz tgz 7z rar bz2 xz ttf otf woff woff2').split())
MAGIC = b'project-odisha-private-asset-v1 '
POINTER = re.compile(MAGIC + rb'([0-9a-f]{32}) ([0-9a-f]{64}) ([1-9][0-9]{0,12})\n')
HERE = Path(__file__).resolve().parent


def require(ok, reason):
    if not ok:
        raise RuntimeError(reason)


def git(*args, data=None):
    return sp.check_output(['git', *args], input=data)


def eligible(path):
    return Path(path).suffix.lower()[1:] in EXT


def parse(data):
    match = POINTER.fullmatch(data)
    require(match, 'Invalid private asset pointer')
    version, sha, length = (v.decode() for v in match.groups())
    require(LIMIT <= int(length) <= CHUNK * 999999, 'Invalid asset size')
    return version, sha, int(length)


def wrangler(op, key, data=None):
    installed = HERE / 'wrangler-path'
    cli = installed.read_text().strip() if installed.is_file() else os.environ.get('WRANGLER_BIN','')
    require(os.path.isabs(cli), 'Configure the absolute Wrangler path')
    args = [cli, 'r2', 'object', op, BUCKET + '/' + key, '--remote', '--pipe']
    result = sp.run(args, input=data, stdin=sp.DEVNULL if data is None else None,
                    stdout=sp.PIPE, stderr=sp.PIPE, cwd=HERE,
                    env={**os.environ, 'WRANGLER_SEND_METRICS':'false','WRANGLER_HIDE_BANNER':'true'})
    require(result.returncode == 0, 'Private storage unavailable. Check Wrangler and retry.')
    return result.stdout


_identity=None


def build_identity():
    global _identity
    if _identity and time.monotonic()<_identity[0]:
        return _identity[1]
    endpoint=urllib.parse.urlsplit(os.environ['ACTIONS_ID_TOKEN_REQUEST_URL'])
    require(endpoint.scheme=='https' and endpoint.hostname and
            endpoint.hostname.endswith('.actions.githubusercontent.com') and
            not endpoint.username and not endpoint.password, 'Unexpected GitHub identity endpoint')
    conn=http.client.HTTPSConnection(endpoint.hostname,timeout=30)
    try:
        query=endpoint.query+('&' if endpoint.query else '')+'audience=project-odisha-source-reader'
        conn.request('GET',endpoint.path+'?'+query,
                     headers={'Authorization':'Bearer '+os.environ['ACTIONS_ID_TOKEN_REQUEST_TOKEN']})
        response=conn.getresponse()
        require(response.status==200,'Build identity unavailable')
        token=json.loads(response.read(32768))['value']
        _identity=(time.monotonic()+120,token)
        return token
    finally:
        conn.close()


def ci_read(key):
    token=build_identity()
    conn = http.client.HTTPSConnection('projectodisha.org',timeout=120)
    try:
        conn.request('GET','/_pod-build-store/'+key,headers={'Authorization':'Bearer '+token})
        r = conn.getresponse()
        require(r.status==200, 'Authorized source read failed')
        return r.read(CHUNK+1)
    finally:
        conn.close()


def restore(pointer, out, read):
    version, sha, length = parse(pointer)
    check = hashlib.sha256()
    for i, offset in enumerate(range(0,length,CHUNK)):
        chunk = read(f'v1/{version}/{sha}/{i:06d}')
        require(len(chunk)==min(length-offset,CHUNK), 'Asset chunk size mismatch')
        check.update(chunk)
        out.write(chunk)
    require(check.hexdigest()==sha, 'Asset digest mismatch')


def upload(oid, size, store=wrangler):
    require(size >= LIMIT, 'Not a large asset')
    with sp.Popen(['git','cat-file','blob',oid],stdout=sp.PIPE) as proc:
        h=hashlib.sha256()
        for data in iter(lambda:proc.stdout.read(1024*1024),b''):
            h.update(data)
        require(proc.wait()==0,'Could not read entire staged object')
    sha=h.hexdigest()
    version=uuid.uuid4().hex
    check=hashlib.sha256()
    with sp.Popen(['git','cat-file','blob',oid],stdout=sp.PIPE) as proc:
        for i, offset in enumerate(range(0,size,CHUNK)):
            chunk=proc.stdout.read(CHUNK)
            require(len(chunk)==min(size-offset,CHUNK),'Truncated staged object')
            key=f'v1/{version}/{sha}/{i:06d}'
            store('put',key,chunk)
            actual=store('get',key)
            require(actual==chunk,'Private readback differs')
            check.update(actual)
        require(not proc.stdout.read(1) and proc.wait()==0 and check.hexdigest()==sha,
                'Private readback failed')
    return MAGIC + f'{version} {sha} {size}\n'.encode()


def baseline():
    return set((HERE/'existing-blobs.txt').read_text().splitlines())


def staged():
    if sp.run(['git','cat-file','-e',':tools/source_store/assets.py'],stderr=sp.DEVNULL).returncode:
        return
    # Do not transform a partial commit's temporary index.
    raw=git('diff','--cached','--raw','--no-renames','--no-abbrev','--diff-filter=AMT','-z','--').split(b'\0')
    changes=[]
    known=baseline()
    for spec,name in zip(raw[::2],raw[1::2]):
        _,mode,_,oid,_=spec.decode().split()
        path=os.fsdecode(name)
        if mode not in ('100644','100755') or oid in known:
            continue
        size=int(git('cat-file','-s',oid))
        if len(MAGIC)<=size<256:
            staged_data=git('cat-file','blob',oid)
            if staged_data.startswith(MAGIC):
                require(eligible(path),'Unsupported pointer destination: '+path)
                parse(staged_data)
        if not eligible(path) or size<LIMIT:
            continue
        index=os.environ.get('GIT_INDEX_FILE')
        if index:
            require(Path(index).resolve()==Path(os.fsdecode(git('rev-parse','--absolute-git-dir').strip()),'index').resolve(),
                    'Stage the asset separately and use a normal git commit without path arguments.')
        print('Verifying private source for',path,file=sys.stderr)
        pointer=upload(oid,size)
        ref=git('hash-object','-w','--stdin',data=pointer).strip()
        changes.append((name,mode.encode(),oid.encode(),ref))
    if changes:
        for name,mode,oid,_ in changes:
            require(git('--literal-pathspecs','ls-files','--stage','-z','--',os.fsdecode(name))==
                    mode+b' '+oid+b' 0\t'+name+b'\0','Index changed while verifying asset')
        rows=b''.join(mode+b' '+ref+b'\t'+name+b'\0' for name,mode,_,ref in changes)
        git('update-index','-z','--index-info',data=rows)


def stream_filter(action,path):
    src=sys.stdin.buffer
    out=sys.stdout.buffer
    first=src.read(256)
    if action=='smudge' and first.startswith(MAGIC):
        require(eligible(path),'Unsupported pointer extension')
        restore(first,out,lambda key:wrangler('get',key))
        return
    if action=='clean' and len(first)==256:
        # Only reproduce a pointer for the exact file already registered in the index.
        # Modified content remains a normal blob until verified at commit time.
        spec=':'+path
        info=sp.run(['git','cat-file','-s',spec],stdout=sp.PIPE,stderr=sp.DEVNULL)
        if not info.returncode and int(info.stdout)<256:
            pointer=git('cat-file','blob',spec)
            if pointer.startswith(MAGIC):
                _,sha,length=parse(pointer)
                # Git clean input may be non-seekable. Keep a bounded in-memory
                # prefix and pass through the exact stdin bytes for changed files.
                source=Path(path)
                if source.is_file() and not source.is_symlink() and source.stat().st_size==length:
                    with source.open('rb') as f:
                        digest=hashlib.sha256()
                        for block in iter(lambda:f.read(1024*1024),b''):
                            digest.update(block)
                    if digest.hexdigest()==sha:
                        h=hashlib.sha256(first)
                        for block in iter(lambda:src.read(1024*1024),b''):
                            h.update(block)
                        require(h.hexdigest()==sha,'File changed during Git conversion. Retry.')
                        out.write(pointer)
                        return
    out.write(first)
    for block in iter(lambda:src.read(1024*1024),b''):
        out.write(block)


def hydrate():
    # Never overwrite local files. Only the disposable hosted Actions checkout
    # may expand a verified pointer in place, using a fresh sibling for hashing.
    require(os.environ.get('GITHUB_ACTIONS')=='true' and os.environ.get('RUNNER_ENVIRONMENT')=='github-hosted',
            'Only run hydration in the hosted build')
    known=baseline()
    root=Path.cwd().resolve()
    total=0
    with sp.Popen(['git','ls-tree','-rlz','HEAD'],stdout=sp.PIPE) as p:
        tail=b''
        for buf in iter(lambda:p.stdout.read(65536),b''):
            rows=(tail+buf).split(b'\0')
            tail=rows.pop()
            for row in rows:
                info,raw=row.split(b'\t',1)
                mode,kind,oid,size=info.decode().split()
                name=os.fsdecode(raw)
                if mode not in ('100644','100755'):
                    continue
                require(not eligible(name) or int(size)<LIMIT or oid in known, 'Large binary bypassed private storage: '+name)
                if not (len(MAGIC)<=int(size)<256):
                    continue
                path=root/name
                require(path.resolve()==path and path.is_relative_to(root),'Unexpected build path')
                pointer=path.read_bytes()
                if not pointer.startswith(MAGIC):
                    continue
                require(eligible(name),'Unsupported pointer destination: '+name)
                require(pointer==git('cat-file','blob',oid),'Pointer changed')
                temp=path.with_name('.pod-'+uuid.uuid4().hex)
                with temp.open('xb') as f:
                    restore(pointer,f,ci_read)
                require(path.read_bytes()==pointer,'Build file changed')
                temp.chmod(path.stat().st_mode & 0o777)
                os.replace(temp,path)
                total+=1
        require(not tail and p.wait()==0,'Tree read failed')
    print('Verified private source files:',total)


if __name__=='__main__':
    if sys.argv[1:] == ['probe']:
        # This committed public photograph is also the fixed recovery test.
        pointer=b'project-odisha-private-asset-v1 5fe5ffdddcd849af98a3660d2660704a 7a77c3f64d5298971aa8afffbbd114a196152ec0938e8fe04d213a3232b633b6 6025415\n'
        with open(os.devnull,'wb') as target:
            restore(pointer,target,ci_read)
        print('Authenticated recovery verified',parse(pointer)[2],'bytes')
    elif sys.argv[1:] == ['staged']: staged()
    elif sys.argv[1:] == ['hydrate']: hydrate()
    elif len(sys.argv)==3 and sys.argv[1] in ('clean','smudge'): stream_filter(*sys.argv[1:])
    else: raise SystemExit('Expected staged, hydrate, clean PATH or smudge PATH')
