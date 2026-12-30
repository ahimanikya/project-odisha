import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker,{approved,route} from './recovery.mjs';
const p={repository_id:'1391609622',repository:'ahimanikya/project-odisha',repository_owner_id:'308499',
 actor_id:'308499',runner_environment:'github-hosted',ref:'refs/heads/main',run_attempt:'1',
 event_name:'schedule',run_id:'12345678900',sha:'1'.repeat(40),workflow_sha:'1'.repeat(40),
 workflow_ref:'ahimanikya/project-odisha/.github/workflows/recovery.yml@refs/heads/main'};
const path='https://projectodisha.org/_pod-recovery/v1/';
test('workflow changes, reruns, PRs, forks and other identities fail closed',async()=>{
 const body=readFileSync(new URL('../../.github/workflows/recovery.yml',import.meta.url));
 const read=async()=>new Response(body);
 assert(!await approved(p,async()=>new Response('changed')));
 assert(await approved(p,read));
 assert(await approved({...p,event_name:'workflow_dispatch'},read));
 for(const k of Object.keys(p))assert(!await approved({...p,[k]:'other'},read),k);
 assert(!await approved({...p,job_workflow_ref:'different'},read));
});
test('anonymous requests, arbitrary writes and deletions cannot reach R2',async()=>{
 for(const op of ['vault','latest','data','base','list-media','seal']){
   const r=await worker.fetch(new Request(path+op),{});
   assert.equal(r.status,404);
   assert(r.headers.get('cache-control').includes('no-store'));
   assert.equal((await route(new Request(path+op,{method:'DELETE'}),{},p,op)).status,404);
 }
 for(const op of ['media','source','base','../','vault']){
   assert.equal((await route(new Request(path+op,{method:'PUT'}),{},p,op)).status,404);
 }
});
test('writes are conditional and restricted to the vault',async()=>{
 const hash='a'.repeat(64);
 const req=new Request(path+'seal',{method:'PUT',body:'abc',headers:{'Content-Length':'3','X-Pod-Key':btoa(hash)}});
 const env={VAULT:{put:async(key,body,opts)=>{
   assert.equal(key,'snap/99999999987654321099-'+hash);
   assert.equal(opts.onlyIf.get('if-none-match'),'*');
   assert.equal(opts.sha256.byteLength,32);
   return null;
 }}};
 assert.equal((await route(req,env,p,'seal')).status,200);
});
