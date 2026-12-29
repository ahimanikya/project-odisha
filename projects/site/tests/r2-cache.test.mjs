import test from 'node:test';
import assert from 'node:assert/strict';
import {cachedMedia} from '../tools/r2/cache.mjs';

const root='https://projectodisha.org/images/test.png';
const fixture=(headers={},status=200)=>{
  const store=new Map(),pending=[];
  let reads=0;
  const cache={
    match:async k=>store.get(k.url)?.clone(),
    put:async(k,v)=>store.set(k.url,v)
  };
  const ctx={waitUntil:work=>pending.push(work)};
  const load=async()=>{
    reads++;
    return new Response('file',{status,headers:{
      'X-Odisha-Media':'r2-v2','Content-Length':'4',ETag:'"'+'c'.repeat(64)+'"',
      'Cache-Control':'public, max-age=86400, s-maxage=604800, no-transform',...headers
    }});
  };
  return {cache,store,pending,reads:()=>reads,send:(opts={},url=root)=>cachedMedia(new Request(url,opts),ctx,load,cache)};
};
test('verified media uses a separate, query-independent cache entry for each URL',async()=>{
  for (const h of ['r2-v1','r2-v2']){
    const f=fixture({'X-Odisha-Media':h});
    const first=await f.send({},root+'?tracking=1');
    assert.equal(first.headers.get('X-Odisha-Cache'),'MISS');
    await Promise.all(f.pending);
    const second=await f.send({},root+'?download=1');
    assert.equal(second.headers.get('X-Odisha-Cache'),'HIT');
    assert.equal(await second.text(),'file');
    assert.equal(f.reads(),1);
    await f.send({},root+'2');
    assert.equal(f.reads(),2);
  }
});
test('verification, partial, conditional, authenticated and HEAD requests bypass cached responses',async()=>{
  const f=fixture();
  await f.send();
  await Promise.all(f.pending);
  for (const name of ['X-Media-Verify','X-Media-Probe','Range','If-Range','If-None-Match',
    'If-Unmodified-Since','Authorization','Cache-Control']) {
    const r=await f.send({headers:{[name]:'no-cache'}});
    assert.equal(r.headers.has('X-Odisha-Cache'),false);
  }
  await f.send({method:'HEAD'});
  assert.equal(f.reads(),10);
  assert.equal(f.pending.length,1);
});
test('never stores failed, unverified, private, partial or large responses',async()=>{
  for(const f of [fixture({},404),fixture({},206),fixture({'X-Odisha-Media':'origin'}),
    fixture({'Set-Cookie':'a=b'}),fixture({'Cache-Control':'private'}),fixture({'ETag':'abc'}),
    fixture({'Content-Length':String(50*1024*1024)})]){
    await f.send();
    assert.equal(f.pending.length,0);
  }
});
test('cache API failures leave the original response readable',async()=>{
  const f=fixture();
  f.cache.match=f.cache.put=async()=>{throw Error('cache unavailable');};
  assert.equal(await (await f.send()).text(),'file');
  await Promise.all(f.pending);
});
