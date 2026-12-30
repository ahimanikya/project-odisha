"""Stream a complete GitHub ref snapshot to private R2. No working tree or reflog data."""
import hashlib,json,os,re,subprocess as sp,sys,time,uuid
from pathlib import Path

BUCKET='project-odisha-originals-v1'
SIZE=32*1024*1024
def require(ok,msg):
    if not ok: raise RuntimeError(msg)

def r2(op,key,data=None):
    require(re.fullmatch(r'git/v1/[0-9a-f]{32}/[0-9a-z.-]+',key),'Invalid key')
    cmd=[os.environ.get('WRANGLER_BIN','wrangler'),'r2','object',op,BUCKET+'/'+key,'--remote','--pipe']
    for attempt in range(4):
        p=sp.run(cmd,input=data,stdin=sp.DEVNULL if data is None else None,stdout=sp.PIPE,stderr=sp.PIPE)
        if p.returncode==0: return p.stdout
        if attempt<3: time.sleep(3*2**attempt)
    raise RuntimeError('R2 '+op+' failed for '+key)

def digest(data): return hashlib.sha256(data).hexdigest()
def save(key,data):
    r2('put',key,data)
    actual=r2('get',key)
    require(len(actual)==len(data) and digest(actual)==digest(data),'R2 readback mismatch')
    return actual

def archive(name,report):
    require(re.fullmatch('[0-9-]+',name),'Snapshot name')
    root='refs/pod-snapshots/'+name+'/'
    refs=sp.check_output(['git','for-each-ref','--format=%(objectname) %(refname)',root]).splitlines()
    main=sp.check_output(['git','rev-parse','--verify',root+'heads/main']).strip()
    require(len(refs)>0 and not report.exists(),'Expected new receipt and existing refs')
    prefix='git/v1/'+uuid.uuid4().hex+'/'
    print('New private snapshot',prefix,'refs',len(refs),flush=True)
    producer=sp.Popen(['git','-c','pack.threads=1','-c','pack.windowMemory=16m','-c','pack.deltaCacheSize=16m',
                       'bundle','create','-','--glob='+root+'*'],stdout=sp.PIPE)
    stream=producer.stdout
    require(stream.readline()==b'# v2 git bundle\n','Expected Git bundle v2')
    labels=[]
    while True:
        line=stream.readline()
        if line==b'\n': break
        require(line.endswith(b'\n') and not line.startswith(b'-'),'Incomplete or thin archive')
        labels.append(line.rstrip(b'\n'))
    require(sorted(labels)==sorted(refs),'Git reference mismatch')
    header=b'# v2 git bundle\n'+main+b' HEAD\n'
    for label in labels:
        oid,ref=label.split(b' ',1)
        require(ref.startswith(root.encode()+b'heads/') or ref.startswith(root.encode()+b'tags/'),'Unexpected ref')
        header+=oid+b' refs/'+ref[len(root):]+b'\n'
    header+=b'\n'
    sp.run(['git','bundle','verify','/dev/stdin'],input=header,stdout=sp.DEVNULL,check=True)
    verifier=sp.Popen(['git','unpack-objects','-n','-q'],stdin=sp.PIPE)
    manifest={'format':'git-bundle-v2','main':main.decode(),'refs':len(refs),'parts':[]}
    result=hashlib.sha256()
    total=0
    index=0
    while True:
        chunk=stream.read(SIZE)
        if not chunk: break
        if index==0:
            require(chunk[:4]==b'PACK','Missing pack')
            chunk=header+chunk
        key=prefix+str(index).zfill(5)+'-'+digest(chunk)
        verified=save(key,chunk)
        result.update(verified)
        verifier.stdin.write(verified if index else verified[len(header):])
        total+=len(verified)
        manifest['parts'].append([key,len(chunk),digest(chunk)])
        index+=1
        print('Verified',index,total,flush=True)
    stream.close()
    verifier.stdin.close()
    require(producer.wait()==0 and verifier.wait()==0 and index,'Pack verification failed')
    manifest.update(bytes=total,sha256=result.hexdigest())
    content=json.dumps(manifest,sort_keys=True).encode()
    key=prefix+'bundle.json'
    save(key,content)
    receipt=dict(key=key,manifest_sha256=digest(content),parts=index,bytes=total,
                 sha256=result.hexdigest(),main=main.decode(),refs=len(refs))
    with report.open('x') as out: json.dump(receipt,out,indent=2)
    print(json.dumps(receipt),flush=True)

def read(key,expected):
    require(not sys.stdout.isatty(),'Redirect to a new bundle file on a volume with ample space')
    data=r2('get',key)
    require(digest(data)==expected,'Manifest digest mismatch')
    meta=json.loads(data)
    total=0
    h=hashlib.sha256()
    for path,n,sha in meta['parts']:
        require(path.startswith(key.rsplit('/',1)[0]+'/'),'Unexpected part prefix')
        chunk=r2('get',path)
        require(len(chunk)==n and digest(chunk)==sha,'Chunk mismatch')
        h.update(chunk)
        total+=n
        sys.stdout.buffer.write(chunk)
    require(h.hexdigest()==meta['sha256'] and total==meta['bytes'],'Bundle mismatch')

if __name__=='__main__':
    if len(sys.argv)==4 and sys.argv[1]=='archive': archive(sys.argv[2],Path(sys.argv[3]))
    elif len(sys.argv)==4 and sys.argv[1]=='read': read(*sys.argv[2:])
    else: raise SystemExit('archive SNAPSHOT NEW-RECEIPT | read KEY MANIFEST-SHA256')
