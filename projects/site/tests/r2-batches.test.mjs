import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {descriptor} from '../tools/r2/policy.mjs';
import {publishBatches,publishFile} from '../tools/r2/publish.mjs';

const path='/videos/batch-check.mp4', secret='a'.repeat(64), bytes='0000ftypisom';
const file={...descriptor(path),bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
const headers={'X-Odisha-Media':'r2-v2',ETag:'"'+file.sha256+'"','Content-Type':file.type};
const plan=n=>Object.fromEntries(Array.from({length:n},(_,i)=>['/media/'+String(i).padStart(4,'0')+'.png',i]).reverse());
const quiet={log:()=>{},wait:()=>assert.fail('unexpected retry')};

test('A pilot of ten precedes ordered groups of 150 and at most five simultaneous operations',async()=>{
  const seen=[], groups=[];
  let active=0, peak=0;
  await publishBatches(plan(2098),async (_,index)=>{
    seen.push(index);
    peak=Math.max(peak,++active);
    await Promise.resolve();
    active--;
  },{...quiet,log:(_,number,action,size)=>{
    if(action==='verified') {
      assert.equal(active,0);
      assert.equal(number,groups.length+1);
      groups.push(size);
    }
  }});
  assert.deepEqual(seen,Array.from({length:2098},(_,i)=>i));
  assert.deepEqual(groups,[10,...Array(13).fill(150),138]);
  assert.equal(peak,5);
});

test('An error drains the current requests and blocks later batches without leaking diagnostics',async()=>{
  const seen=[], lines=[];
  let completed=0;
  await assert.rejects(publishBatches(plan(180),async (_,index)=>{
    seen.push(index);
    if(index===7) throw Error('signed request '+secret);
    await Promise.resolve();
    completed++;
  },{...quiet,log:(...args)=>lines.push(args.join(' '))}),error=>{
    assert.match(error.message,/batch 1 blocked at .*0007/);
    assert(!error.message.includes(secret));
    return true;
  });
  assert.equal(completed,9);
  assert.equal(seen.length,10);
  assert(!lines.join(' ').includes(secret));
  assert(!lines.some(line=>line.includes('verified')));
});

test('A disconnected PUT is re-probed, then 429 and 5xx retry only failed paths with backoff',async()=>{
  const pauses=[], calls=[];
  let stored=false, fullReads=0;
  const send=async (_,opts)=>{
    const {method,headers:h}=opts;
    calls.push(method || (h.Range?'range':'full'));
    if(method==='HEAD') {
      assert.equal(h['X-Media-Probe'],'v2');
      return stored?new Response(null,{headers}):new Response(null,{status:204,headers:{'X-Odisha-Media':'available-v2'}});
    }
    if(method==='PUT') {
      stored=true;
      throw new TypeError('fetch failed');
    }
    if(h.Range) return new Response(bytes.slice(0,5),{status:206,headers:{...headers,'Content-Range':'bytes 0-4/'+file.bytes}});
    assert.equal(h['X-Media-Verify'],'v2');
    assert.equal(h['Accept-Encoding'],'identity');
    fullReads++;
    if(fullReads===1) return new Response(null,{status:429,headers:{'Retry-After':'7'}});
    if(fullReads===2) return new Response(null,{status:523});
    return new Response(bytes,{headers});
  };
  let other=0;
  await publishBatches({[path]:file,'/media/a.png':{}},(name,info)=>
    name===path?publishFile(name,info,secret,send,()=>bytes):other++,{...quiet,wait:ms=>pauses.push(ms)});
  assert.deepEqual(pauses,[2500,7000,10000]);
  assert.equal(other,1);
  assert.deepEqual(calls,['HEAD','PUT','HEAD','full','HEAD','full','HEAD','full','range']);
});

test('Stored files must match both original bytes and the exact range prefix',async()=>{
  for(const damage of ['full','range']) {
    const send=async (_,opts)=>{
      if(opts.method==='HEAD') return new Response(null,{headers});
      assert(!opts.method);
      if(opts.headers.Range) return new Response('abcde',{status:206,headers:{...headers,'Content-Range':'bytes 0-4/'+file.bytes}});
      assert.equal(opts.headers['X-Media-Verify'],'v2');
      return new Response(damage==='full'?bytes.toUpperCase():bytes,{headers});
    };
    await assert.rejects(publishBatches({[path]:file},()=>publishFile(path,file,secret,send),quiet),/after 1 attempt/);
  }
});

test('Permanent HTTP failures and persistent transient errors have bounded attempts',async()=>{
  for(const [status,limit] of [[403,1],[503,4]]) {
    let requests=0;
    const send=async ()=>{requests++;return new Response(null,{status});};
    await assert.rejects(publishBatches({[path]:file},()=>publishFile(path,file,secret,send),
      {...quiet,wait:()=>{}}),/batch 1 blocked/);
    assert.equal(requests,limit);
  }
});

test('Migration blocks a corrupt ordinary public download even after a valid direct read',async()=>{
  const send=async (_,opts)=>{
    if(opts.method==='HEAD') return new Response(null,{headers});
    return new Response(opts.headers['X-Media-Verify']?bytes:'x'+bytes.slice(1),{headers});
  };
  await assert.rejects(publishFile(path,file,secret,send,undefined,true),/batch-check/);
});
