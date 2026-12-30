import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {registerHooks} from 'node:module';
const hash=x=>createHash('sha256').update(x).digest('hex');
const local=name=>new URL(name,import.meta.url);
const hooks=registerHooks({load(url,ctx,next){
  if(!url.startsWith('file:')||!/[.](py|txt)$/.test(url))return next(url,ctx);
  return {shortCircuit:true,format:'module',source:'export default '+JSON.stringify(readFileSync(new URL(url),'utf8'))};
}});
const {default:worker,trusted,serve}=await import('./drive-export.mjs');
hooks.deregister();
const path='https://projectodisha.org/_pod-drive/v1/';
test('account and audience both have to match',async()=>{
 const p={aud:'test-123.apps.googleusercontent.com',sub:'1234567890123456789'};
 const env={BINDING_HASH:hash(p.aud+'|'+p.sub)};
 assert(await trusted(p,env));
 for(const changed of [{sub:p.sub+'1'},{aud:'x.apps.googleusercontent.com'},{azp:'wrong'}])
   assert(!await trusted({...p,...changed},env));
 assert(!await trusted(p,{}));
});
test('read-only gateway denies unsigned reads, writes and invalid names',async()=>{
 const env={};
 for(const method of ['GET','PUT','POST','DELETE']){
   const response=await worker.fetch(new Request(path+'kit',{method}),env);
   assert.equal(response.status,404);
   assert(response.headers.get('Cache-Control').includes('no-store'));
 }
 for(const name of ['../','bundle.json/a','source','data/x','snap-'+ 'a'.repeat(64)]){
   assert.equal((await serve(new Request(path+'file',{headers:{'X-Name':name}}),env,'file')).status,404);
 }
 const entries=await (await serve(new Request(path+'kit'),env,'kit')).json();
 assert.equal(entries.length,6);
 for(const [name,n,digest] of entries){
   const body=await (await serve(new Request(path+'file',{headers:{'X-Name':name}}),env,'file')).text();
   assert.equal(Buffer.byteLength(body),n);
   assert.equal(hash(body),digest);
 }
});
function script(){
 const context=vm.createContext({console:{log(){}},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
   PropertiesService:{getScriptProperties:()=>({setProperties(){}})},Drive:{About:{get:()=>({storageQuota:{}})}},
   Utilities:{newBlob:data=>({getBytes:()=>Buffer.from(data)}),DigestAlgorithm:{SHA_256:'sha256'},
     computeDigest:(alg,bytes)=>Array.from(createHash(alg).update(bytes).digest())}});
 vm.runInContext(readFileSync(local('DriveBackup.gs'),'utf8'),context);
 return context;
}
test('verified items are reused and the completion receipt is written last',()=>{
 const ctx=script(), name='snap-'+'9'.repeat(20)+'-'+hash('abc');
 const rows=[['data-'+hash('abc'),3,hash('abc')],[name,3,hash('abc')]];
 const files=new Map(), writes=[];
 ctx.ScriptApp={getOAuthToken:()=> 'synthetic'};
 ctx.UrlFetchApp={fetch:(url,opt)=>{
   assert.equal(url,'https://www.googleapis.com/drive/v3/files/'+encodeURIComponent('COMPLETE-'+name+'.json')+'?alt=media');
   assert.equal(opt.followRedirects,false);
   assert.equal(opt.headers.Authorization,'Bearer synthetic');
   return {getResponseCode:()=>200,getBlob:()=>files.get('COMPLETE-'+name+'.json').blob};
 }};
 ctx.expected_=()=>rows;
 ctx.folder_=()=>1;
 ctx.inventory_=()=>new Map(files);
 ctx.read_=()=>({getBlob:()=>({getBytes:()=>Buffer.from('abc')})});
 ctx.put_=(_,key,blob)=>{
   writes.push(key);
   const f={id:key,blob:{getBytes:()=>blob.getBytes(),getDataAsString:()=>blob.getBytes().toString()},name:key,size:blob.getBytes().length,sha256Checksum:hash(blob.getBytes()),shared:false,ownedByMe:true};
   files.set(key,f);
   return f;
 };
 ctx.backup();
 assert.deepEqual(writes,[rows[0][0],name,'COMPLETE-'+name+'.json']);
 ctx.backup();
 assert.equal(writes.length,3);
 const receipt=files.get('COMPLETE-'+name+'.json');
 const before=receipt.sha256Checksum;
 receipt.sha256Checksum=hash('bad');
 assert.throws(()=>ctx.backup(),/prior receipt/);
 receipt.sha256Checksum=before;
 files.get(name).sha256Checksum=hash('bad');
 assert.throws(()=>ctx.backup(),/checksum/);
 assert.equal(writes.length,3);
});
test('shared folder check fails closed',()=>{
 const ctx=script();
 ctx.Drive.Files={get:()=>({ownedByMe:true,shared:true})};
 assert.throws(()=>ctx.folder_({getProperty:()=>1}),/private/);
});
