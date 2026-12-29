import assert from 'node:assert/strict';
import {createHash,createHmac} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {automaticPlan} from './automatic.mjs';
import {descriptor} from './policy.mjs';

const root=fileURLToPath(new URL('../../dist-publish/',import.meta.url));
const target=path=>'https://projectodisha.org'+path.split('/').map(encodeURIComponent).join('/');
const valid=sha=>/^[a-f0-9]{64}$/.test(sha);
export function uploadHeaders(path,file,secret,time=String(Date.now())) {
  assert(valid(secret),'Missing media publication key');
  const size=String(file.bytes);
  const signature=createHmac('sha256',Buffer.from(secret,'hex'))
    .update(JSON.stringify([path,file.type,size,file.sha256,time])).digest('hex');
  return {'Content-Length':size,'Content-Type':file.type,'X-Media-SHA256':file.sha256,
    'X-Media-Time':time,'X-Media-Signature':signature};
}

export async function publishFile(path,file,secret,send=fetch,stream=()=>createReadStream(join(root,path))) {
  const desc=descriptor(path);
  assert(desc && file.key===desc.key && file.type===desc.type && valid(file.sha256),path);
  const request=options=>send(target(path),{redirect:'error',signal:AbortSignal.timeout(240000),...options});
  const check=(res,status)=>{
    assert.equal(res.status,status,path);
    assert.equal(res.headers.get('X-Odisha-Media'),'r2-v2',path);
    assert.equal(res.headers.get('ETag'),'"'+file.sha256+'"','Changed file at an immutable address. Use a versioned filename: '+path);
    assert.equal(res.headers.get('Content-Type')?.split(';')[0],file.type,path);
  };
  const probe=await request({method:'HEAD',headers:{'X-Media-Probe':'v2','Cache-Control':'no-cache'}});
  if(probe.status===204 && probe.headers.get('X-Odisha-Media')==='available-v2'){
    const headers=uploadHeaders(path,file,secret);
    const put=await request({method:'PUT',headers,body:stream(),duplex:'half'});
    await put.body?.cancel();
    assert([201,412].includes(put.status),'Upload failed '+put.status+' '+path);
  }else check(probe,200);

  const res=await request({headers:{'Accept-Encoding':'identity'}});
  check(res,200);
  let bytes=0;
  const hash=createHash('sha256');
  for await (const chunk of res.body) {hash.update(chunk);bytes+=chunk.length;}
  assert.equal(bytes,file.bytes,path);
  assert.equal(hash.digest('hex'),file.sha256,path);
  if (/^(application\/pdf|audio\/|video\/)/.test(file.type)) {
    const last=Math.min(4,file.bytes-1);
    const part=await request({headers:{Range:'bytes=0-'+last,'Accept-Encoding':'identity'}});
    check(part,206);
    assert.equal(part.headers.get('Content-Range'),'bytes 0-'+last+'/'+file.bytes,path);
    const prefix=Buffer.from(await part.arrayBuffer());
    assert.equal(prefix.length,last+1,path);
    if(file.type==='application/pdf') assert.equal(prefix.toString(),'%PDF-',path);
  }
}

async function main(){
  const files=await automaticPlan(root);
  for(const [path,file] of Object.entries(files)){
    for(let attempt=1;;attempt++) {
      try {await publishFile(path,file,process.env.MEDIA_UPLOAD_KEY);break;}
      catch(e) {
        if(attempt===3 || !/fetch failed|timeout|terminated|socket|Upload failed 50[0-9]/i.test(String(e)))throw e;
        await delay(2500*attempt);
      }
    }
    console.log('verified-media',path,file.bytes);
  }
  await writeFile(new URL('../../.astro/r2-verified.json',import.meta.url),JSON.stringify(files)+'\n',{flag:'wx'});
}
if(process.argv[1]===fileURLToPath(import.meta.url))await main();
