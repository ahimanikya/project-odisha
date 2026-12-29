// Run after the existing full publication checks. Never move, unlink or rewrite source files.
import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {lstat, readdir, readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';
import {strict as assert} from 'node:assert';
import {isAutomaticPath} from './policy.mjs';
const root=new URL('../../dist-publish/',import.meta.url);
const manifestPath=new URL('manifest.json',import.meta.url);
const bucket='project-odisha-publications-v1';
const origin='https://projectodisha.org';
const assertPath=path=>{
  assert(/^\/(?:[a-zA-Z0-9_-]+\/)+[a-zA-Z0-9_.-]+$/.test(path)&&!path.includes('..'),path);
};
async function realDirectory(url){
 const path=fileURLToPath(url).replace(/[/]+$/,'');
 assert((await lstat(path)).isDirectory(),'Expected a real directory: '+url.pathname);
}
async function digest(stream){
  const sha=createHash('sha256'),md5=createHash('md5');
  let bytes=0;
  for await(const chunk of stream){bytes+=chunk.length;sha.update(chunk);md5.update(chunk);}
  assert(bytes>0,'unexpected empty object');
  const sha256=sha.digest('hex');
  // MD5 is only the single-part R2 ETag. Verify full SHA-256 separately.
  return {bytes,sha256,etag:md5.digest('hex'),key:'v1/sha256/'+sha256};
}
export async function plan(base=root,skipAutomatic=false){
 const files={};
 async function visit(dir, prefix){
  await realDirectory(dir);
  for(const entry of await readdir(dir,{withFileTypes:true})){
   const path=prefix+entry.name;
   assert(!entry.isSymbolicLink(),'Unexpected symlink: '+path);
   if(entry.isDirectory()){await visit(new URL(entry.name+'/',dir),path+'/');continue;}
   if(!entry.isFile())continue;
   const pdf=/^\/(archive|characters\/downloads)\/[^/]+\.pdf$/.test(path);
   const poster=path.startsWith('/images/weekly/') && /\.(webp|png)$/.test(path);
   const art=path.startsWith('/characters/') && path.endsWith('.png');
   if(!(pdf||poster||art) || (skipAutomatic && isAutomaticPath(path)))continue;
   assertPath(path);
   const url=new URL(path.slice(1),base);
   const head=await createReadStream(url,{start:0,end:11}).toArray();
   const sig=Buffer.concat(head);
   const type=pdf?'application/pdf':path.endsWith('.webp')?'image/webp':'image/png';
   if(type==='image/png' && !sig.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))){
    // Some legacy .png aliases hold different formats. Leave those on Pages.
    if(art)continue;
    throw Error('Invalid PNG: '+path);
   }
   if(pdf)assert(sig.toString('ascii',0,5)==='%PDF-',path);
   if(type==='image/webp')assert(sig.toString('ascii',0,4)==='RIFF'&&sig.toString('ascii',8,12)==='WEBP',path);
   files[path]={...await digest(createReadStream(url)),type};
  }
 }
 for(const dir of ['.','images'])await realDirectory(new URL(dir,base));
 for(const dir of ['archive','characters','images/weekly'])await visit(new URL(dir+'/',base),'/'+dir+'/');
 return Object.fromEntries(Object.entries(files).sort(([a],[b])=>a<b?-1:a>b?1:0));
}
function wrangler(args,body){
 const child=spawn(process.env.WRANGLER_BIN||'wrangler',args,{stdio:[body?'pipe':'ignore','pipe','pipe'],env:{...process.env,WRANGLER_HIDE_BANNER:'true',WRANGLER_SEND_METRICS:'false'}});
 let errors='';
 child.stderr.on('data',c=>{errors=(errors+c).slice(-2048)});
 const done=new Promise((resolve,reject)=>{
  child.on('error',reject);
  if(body){
   child.stdin.on('error',reject);
   child.stdin.end(body);
  }
  child.on('close',code=>code===0?resolve():reject(Error('Wrangler failed: '+errors)));
 });
 return {stream:child.stdout,done};
}
async function remote(file){
 const {stream,done}=wrangler(['r2','object','get',bucket+'/'+file.key,'--remote','--pipe']);
 const [data]=await Promise.all([digest(stream),done]);
 assert.deepEqual({...data,type:file.type},file,'R2 object failed full readback');
}
export async function checkedBytes(path,file,base=root){
 assertPath(path);
 assert(Number.isSafeInteger(file.bytes)&&file.bytes>0&&file.bytes<=256*1024*1024,'Unexpected object size');
 await realDirectory(base);
 let parent=base;
 for(const dir of path.slice(1).split('/').slice(0,-1)){
  parent=new URL(dir+'/',parent);
  await realDirectory(parent);
 }
 const url=new URL(path.slice(1),base);
 const stat=await lstat(url);
 assert(stat.isFile()&&stat.size===file.bytes,'Unexpected file or length: '+path);
 const body=Buffer.alloc(file.bytes);
 let offset=0;
 for await(const chunk of createReadStream(url,{end:file.bytes})){
  assert(offset+chunk.length<=body.length,'File grew: '+path);
  offset+=chunk.copy(body,offset);
 }
 assert.equal(offset,file.bytes,path);
 assert.deepEqual({...await digest([body]),type:file.type},file,'Content changed before upload: '+path);
 return body;
}
async function upload(path,file){
 const body=await checkedBytes(path,file);
 const {stream,done}=wrangler(['r2','object','put',bucket+'/'+file.key,'--remote','--pipe','--content-type',file.type],body);
 stream.resume();await done;
 await remote(file);
}
async function verifyPublic(path,file,requireWorker){
 const url=origin+path;
 const response=await fetch(url,{redirect:'error',headers:{'Accept-Encoding':'identity','X-Media-Verify':'v2'}});
 assert.equal(response.status,200,path);
 assert.equal(response.headers.get('content-type')?.split(';')[0],file.type,path);
 if(requireWorker)assert.equal(response.headers.get('etag'),'"'+file.sha256+'"',path);
 assert.deepEqual({...await digest(response.body),type:file.type},file,path);
 if(file.type==='application/pdf'){
  const range=await fetch(url,{redirect:'error',headers:{Range:'bytes=0-4'}});
  assert.equal(range.status,206,path);
  if(requireWorker)assert.equal(range.headers.get('etag'),'"'+file.sha256+'"',path);
  assert.equal(range.headers.get('content-range'),'bytes 0-4/'+file.bytes,path);
  assert.equal(await range.text(),'%PDF-',path);
 }
}
async function retry(fn){
 for(let attempt=1;;attempt++){
  try{return await fn();}
  catch(err){
   if(attempt>=3 || !/fetch failed|timeout|ECONNRESET|terminated|socket|ENOTFOUND|EAI_AGAIN/i.test(String(err)))throw err;
   await new Promise(resolve=>setTimeout(resolve,attempt*3000));
  }
 }
}
// The deployed Worker is pinned to one reviewed manifest. A later build may
// contain additional posters. Never include those in an existing route check.
export function reviewedItems(files, manifest, mode){
 const entries=Object.entries(manifest);
 assert(entries.length>0,'Empty reviewed manifest');
 if(['verify-origin','verify-route','verify-bucket'].includes(mode)){
  for(const [path,file] of entries){
   assert(Object.hasOwn(files,path),'Missing reviewed file: '+path);
   assert.deepEqual(files[path],file,'Reviewed file changed: '+path);
  }
 }else{
  // Keep all write operations and the strict local check tied to the whole plan.
  assert.deepEqual(files,manifest,'Unexpected change since manifest review');
  return Object.entries(files);
 }
 return entries;
}
async function main(mode){
 assert(['plan','check','upload','verify-bucket','verify-origin','verify-route'].includes(mode),'Expected plan, check, upload, verify-bucket, verify-origin or verify-route');
 const files=await plan(root,['verify-route','verify-bucket','verify-origin'].includes(mode));
 const items=mode==='plan'?Object.entries(files):
  reviewedItems(files,JSON.parse(await readFile(manifestPath)),mode);
 const pdfs=items.filter(([,f])=>f.type==='application/pdf');
 assert(pdfs.length>=14 && items.length>pdfs.length,'Incomplete publication');
 console.log(JSON.stringify({objects:items.length,unlisted:Object.keys(files).length-items.length,pdfs:pdfs.length,bytes:items.reduce((n,[,f])=>n+f.bytes,0)}));
 if(mode==='plan'){
  await writeFile(manifestPath,JSON.stringify(files,null,2)+'\n');
  return;
 }
 if(mode==='check')return;
 if(mode==='upload'){
  assert(process.env.CLOUDFLARE_ACCOUNT_ID?.match(/^[0-9a-f]{32}$/),'Select the confirmed account');
  // No write until every candidate has been checked against the public site.
  for(const [path,file] of items){
   await retry(()=>verifyPublic(path,file,false));
   console.log('verified-public',path,file.bytes);
  }
 }
 const done=new Set();
 for(const [path,file] of items){
  if(mode==='verify-origin'||mode==='verify-route')await retry(()=>verifyPublic(path,file,mode==='verify-route'));
  else if(!done.has(file.key)){
   const verifiedPrefix=Number(process.env.R2_RECHECK_FIRST||0);
   assert(Number.isSafeInteger(verifiedPrefix)&&verifiedPrefix>=0&&verifiedPrefix<=items.length);
   if(mode==='upload'&&done.size>=verifiedPrefix)await retry(()=>upload(path,file));
   else await retry(()=>remote(file));
   done.add(file.key);
  }
  console.log(mode,path,file.bytes);
 }
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await main(process.argv[2]);
