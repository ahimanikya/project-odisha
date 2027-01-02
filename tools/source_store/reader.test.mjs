import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import reader,{approved} from './reader.mjs';

test('unsigned requests cannot access source data',async()=>{
  let calls=0;
  const env={ASSETS:{async get(){calls++;return {body:'proof',size:5}}}};
  const path='v1/'+'1'.repeat(32)+'/'+'2'.repeat(64)+'/000000';
  const url='https://projectodisha.org/_pod-build-store/'+path;
  for(const req of [new Request(url),new Request(url+'?other'),new Request(url,{method:'PUT'}),
      new Request(url,{headers:{Authorization:'Bearer invalid'}})]){
    assert.equal((await reader.fetch(req,env)).status,404);
  }
  assert.equal(calls,0);
});

test('authorize only approved project workflows with matching content and identity',async()=>{
  const repo='ahimanikya/project-odisha';
  const p={repository_id:'1391609622',repository:repo,repository_owner_id:'308499',actor_id:'308499',
    workflow_sha:'a'.repeat(40),runner_environment:'github-hosted',ref:'refs/heads/main',event_name:'workflow_dispatch'};
  for (const name of ['publish-site.yml','validate-site.yml']){
    const wf=repo+'/.github/workflows/'+name+'@';
    const claims={...p,workflow_ref:wf+p.ref};
    const good=async()=>new Response(await readFile(new URL('../../.github/workflows/'+name,import.meta.url)));
    assert.equal(await approved(claims,async()=>new Response('changed')),false);
    assert.equal(await approved(claims,good),true);
    const scheduled={...claims,event_name:'schedule',environment:'r2-publication'};
    assert.equal(await approved(scheduled,good),name==='publish-site.yml');
    assert.equal(await approved({...scheduled,environment:'other'},good),false);
    assert.equal(await approved({...scheduled,actor_id:'1'},good),false);
    const ref='refs/pull/2/merge';
    assert.equal(await approved({...claims,event_name:'pull_request',base_ref:'main',ref,workflow_ref:wf+ref},good),name==='validate-site.yml');
    for(const change of [{repository:'other'},{repository_id:'0'},{actor_id:'1'},{ref:'refs/heads/other'},
        {workflow_ref:'other'},{event_name:'push'},{runner_environment:'self-hosted'}])
      assert.equal(await approved({...claims,...change},good),false);
  }
});
