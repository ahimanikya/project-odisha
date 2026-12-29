import assert from 'node:assert/strict';
import {createHash,createHmac} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {automaticPlan,priorRelease} from './automatic.mjs';
import {descriptor,maxBytes} from './policy.mjs';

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

class Transient extends Error {
  constructor(message,retryAfter) {
    super(message);
    const seconds=retryAfter && /^\d+$/.test(retryAfter) ? Number(retryAfter) : null;
    this.waitMs=seconds!==null ? seconds*1000 : Math.max(0,(Date.parse(retryAfter)-Date.now())||0);
  }
}

// Keep fetch diagnostics, signed request headers and response bodies out of CI logs.
function transient(error) {
  if (error instanceof Transient) return error;
  if (error?.name==='TimeoutError' || /^(fetch failed|terminated|socket hang up)$/i.test(error?.message) ||
      /^(ECONNRESET|ETIMEDOUT|EAI_AGAIN|ENETUNREACH|ECONNREFUSED|EPIPE|UND_ERR_SOCKET|UND_ERR_.*TIMEOUT)$/.test(error?.cause?.code || error?.code))
    return new Transient('network interruption');
}

export async function publishFile(path,file,secret,send=fetch,stream=()=>createReadStream(join(root,path)),checkPublic=false) {
  const desc=descriptor(path);
  assert(desc && file.key===desc.key && file.type===desc.type && valid(file.sha256),path);
  assert(Number.isSafeInteger(file.bytes) && file.bytes>0 && file.bytes<=maxBytes,path);
  const request=async options=>{
    const res=await send(target(path),{redirect:'error',signal:AbortSignal.timeout(240000),...options});
    if (res.status===429 || (res.status>=500 && res.status<600)) {
      await res.body?.cancel();
      throw new Transient('HTTP '+res.status,res.headers.get('Retry-After'));
    }
    return res;
  };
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

  const prefix=Buffer.alloc(Math.min(file.bytes,5));
  // For the migration check the regular public response as well as the uncached storage read.
  for(const headers of [{'Accept-Encoding':'identity','X-Media-Verify':'v2','Cache-Control':'no-cache'},
                         ...(checkPublic?[{'Accept-Encoding':'identity'}]:[])]){
    const res=await request({headers});
    check(res,200);
    let bytes=0;
    const hash=createHash('sha256');
    for await (const chunk of res.body) {
      if (bytes<prefix.length) prefix.set(chunk.subarray(0,prefix.length-bytes),bytes);
      hash.update(chunk);
      bytes+=chunk.length;
      assert(bytes<=file.bytes,path);
    }
    assert.equal(bytes,file.bytes,path);
    assert.equal(hash.digest('hex'),file.sha256,path);
  }
  if (/^(application\/pdf|audio\/|video\/)/.test(file.type)) {
    const last=Math.min(4,file.bytes-1);
    const part=await request({headers:{Range:'bytes=0-'+last,'Accept-Encoding':'identity'}});
    check(part,206);
    assert.equal(part.headers.get('Content-Range'),'bytes 0-'+last+'/'+file.bytes,path);
    assert.deepEqual(Buffer.from(await part.arrayBuffer()),prefix,path);
    if(file.type==='application/pdf') assert.equal(prefix.toString(),'%PDF-',path);
  }
}

export async function publishBatches(files,publish,{wait=delay,log=console.log}={}) {
  const paths=Object.keys(files).sort();
  let offset=0, batch=0;
  while (offset<paths.length) {
    const end=Math.min(paths.length,offset+(batch===0?10:150));
    batch++;
    log('media batch',batch,'start',offset+1,'to',end,'of',paths.length);
    for (let i=offset;i<end;i+=5) {
      let pending=paths.slice(i,Math.min(i+5,end));
      // Drain each wave before starting more requests. Retry only failed paths.
      // Each retry probes R2 first, including after an interrupted PUT response.
      for (let attempt=1;pending.length;attempt++) {
        const results=await Promise.allSettled(pending.map(async path=>publish(path,files[path])));
        let pause=2500*2**(attempt-1);
        pending=pending.filter((path,index)=>{
          const result=results[index];
          if (result.status==='fulfilled') return false;
          const retry=transient(result.reason);
          if (!retry || attempt>=4 || retry.waitMs>120000) {
            const reason=retry?.message || 'permanent upload or verification error';
            throw Error('Media batch '+batch+' blocked at '+path+' after '+attempt+' attempt(s): '+reason);
          }
          pause=Math.max(pause,retry.waitMs);
          return true;
        });
        if (pending.length) {
          log('media batch',batch,'retrying',pending.length,'after ms',pause);
          await wait(pause);
        }
      }
    }
    log('media batch',batch,'verified',end-offset,'total verified',end);
    offset=end;
  }
}

async function main(){
  const files=await automaticPlan(root);
  const backfill=process.argv.includes('--verify-backfill');
  if(backfill){
    const baseline=priorRelease(files);
    console.log('Previous Pages release',baseline);
    assert(baseline.exact,'Media changed since deployment 52520586784. Stop before upload.');
  }
  await publishBatches(files,(path,file)=>publishFile(path,file,process.env.MEDIA_UPLOAD_KEY,fetch,undefined,backfill));
  await writeFile(new URL('../../.astro/r2-verified.json',import.meta.url),JSON.stringify(files)+'\n',{flag:'wx'});
}
if(process.argv[1]===fileURLToPath(import.meta.url))await main();
