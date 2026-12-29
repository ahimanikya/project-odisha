import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {descriptor,prefixes,isAutomaticPath} from '../tools/r2/policy.mjs';
import {checkHeader} from '../tools/r2/automatic.mjs';
import {uploadHeaders,publishFile} from '../tools/r2/publish.mjs';
import {delivery} from '../tools/r2/delivery.mjs';
import pinned from '../tools/r2/manifest.json' with {type:'json'};
import existing from '../tools/r2/pages-media.json' with {type:'json'};

const secret='a'.repeat(64);
const origin='https://projectodisha.org';
const path='/books/ଓଡ଼ିଶା 1.pdf';
const data='%PDF-hello';
const sha256=s=>createHash('sha256').update(s).digest('hex');
const file={...descriptor(path),bytes:data.length,sha256:sha256(data)};
const fallback={fetch:()=>new Response('origin')};
function fixture(){
  const objects=new Map();
  let writes=0;
  const MEDIA={
    async head(k){return objects.get(k);},
    async put(k,body,opt){
      writes++;
      assert.equal(opt.onlyIf.get('If-None-Match'),'*');
      if(objects.has(k))return null;
      const bytes=await new Response(body).text();
      assert.equal(sha256(bytes),Buffer.from(opt.sha256).toString('hex'));
      const obj={key:k,size:bytes.length,bytes,version:'1',uploaded:new Date(),...opt};
      objects.set(k,obj);
      return obj;
    },
    async get(k,opt){
      const obj=objects.get(k),range=opt?.range;
      const bytes=range?obj.bytes.slice(range.offset,range.offset+range.length):obj.bytes;
      return {...obj,range,body:new Response(bytes).body};
    }
  };
  const worker=delivery(fallback);
  return {send:(url,init)=>worker.fetch(new Request(url,init),{MEDIA,MEDIA_UPLOAD_KEY:secret}),
    objects,writes:()=>writes};
}

test('all supported folders are routed and all historical addresses are covered',async()=>{
  const config=JSON.parse(await readFile(new URL('../tools/r2/wrangler.auto.jsonc',import.meta.url)));
  assert.deepEqual(config.routes.map(x=>x.pattern),prefixes.map(p=>origin+'/'+p+'/*'));
  assert.equal(new Set(existing).size,2098);
  for(const p of Object.keys(pinned))assert.equal(isAutomaticPath(p),false,p);
  for(const p of existing)assert(descriptor(p),p);
  assert.equal(existing.filter(p=>p.endsWith('.png') && descriptor(p).type==='image/jpeg').length,6);
  for(const p of ['/media/new.JPG','/assets/x.webp','/images/a.png','/archive/a.pdf','/books/x.epub',
    '/videos/a.mp4','/audio/a.m4a','/characters/art.svg','/stories/cover.jpg',path])assert(descriptor(p),p);
  for(const p of ['/media/../x.jpg','/books/.private/x.jpg','/assets/x.js','/media/x.html','/media/x.css',
    '/media/x.png/secret','/media/xx%2fxx.jpg','/bad/no.pdf','/media/x.png?key=y'])assert.equal(descriptor(p),null,p);
});

test('approved upload is idempotent, preserves ranges and refuses a changed path',async()=>{
  const {send,objects,writes}=fixture();
  await publishFile(path,file,secret,send,()=>data);
  await publishFile(path,file,secret,send,()=>assert.fail('already present'));
  assert.equal(writes(),1);
  assert.equal(objects.size,1);
  await assert.rejects(publishFile(path,{...file,sha256:'b'.repeat(64)},secret,send),/immutable/);
  const response=await send(origin+path+'?download=1');
  assert.equal(await response.text(),data);
  assert.equal((await send(origin+path,{method:'PUT',headers:uploadHeaders(path,file,secret),body:data})).status,412);
  assert.equal(writes(),1);
});

test('unauthorized, expired, altered and oversized writes cannot change R2',async()=>{
  const {send,writes}=fixture();
  const valid=uploadHeaders(path,file,secret);
  for(const headers of [{},uploadHeaders(path,file,'b'.repeat(64)),uploadHeaders(path,file,secret,'1000000000000'),
    {...valid,'Content-Length':'100000000'},{...valid,'Content-Type':'text/html'},{...valid,'X-Media-SHA256':'c'.repeat(64)}]){
    const r=await send(origin+path,{method:'PUT',headers,body:data});
    assert([400,403].includes(r.status));
  }
  for(const p of ['/books/other.pdf','/images/x.png']) assert((await send(origin+p,{method:'PUT',headers:valid,body:data})).status>=400);
  assert.equal(writes(),0);
  assert.equal(await (await send(origin+'/books/unlisted.pdf')).text(),'origin');
  assert.equal(await (await send(origin+'/books/')).text(),'origin');
});

test('a missing Worker, checksum failure or broken public response blocks publication',async()=>{
  const {send}=fixture();
  await assert.rejects(publishFile(path,file,secret,async()=>new Response('origin'),()=>data));
  await assert.rejects(publishFile(path,file,secret,send,()=>data+'bad'),/503/);
  await assert.rejects(publishFile(path,file,secret,async (url,opts)=>{
    const r=await send(url,opts);
    return opts.method?r:new Response('corruption',{headers:r.headers});
  },()=>data));
});

test('wrong binary signatures fail before a permanent upload',()=>{
  checkHeader('application/pdf',Buffer.from(data),path);
  checkHeader('image/png',Buffer.from('89504e470d0a1a0a','hex'),path);
  for (const type of ['application/pdf','image/png','image/webp','image/jpeg','audio/mpeg','video/mp4','application/epub+zip'])
    assert.throws(()=>checkHeader(type,Buffer.from('<html>'),path));
});
