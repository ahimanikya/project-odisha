import {test} from 'node:test';
import assert from 'node:assert/strict';
import reader,{allowed} from './restore-reader.mjs';

test('only the authorized manual job, attempt, revision and time window match',()=>{
  const env={RUN_ID:'12345678900',REVISION:'1'.repeat(40),EXPIRES:'1798600000'};
  const p={repository_id:'1391609622',repository:'ahimanikya/project-odisha',repository_owner_id:'308499',
    actor_id:'308499',event_name:'workflow_dispatch',runner_environment:'github-hosted',ref:'refs/heads/main',
    run_id:env.RUN_ID,run_attempt:'1',sha:env.REVISION,workflow_sha:env.REVISION,
    workflow_ref:'ahimanikya/project-odisha/.github/workflows/restore-archive.yml@refs/heads/main'};
  assert(allowed(p,env,1798599999));
  assert(!allowed(p,env,1798600000));
  for(const field of Object.keys(p))assert(!allowed({...p,[field]:'other'},env,1798599999));
  for(const field of Object.keys(env))assert(!allowed(p,{...env,[field]:undefined},1798599999));
});
test('anonymous, malformed and write requests never reach the archive',async()=>{
  const path='https://projectodisha.org/_pod-restore-20261230/bundle.json';
  let reads=0;
  for(const request of [new Request(path),new Request(path,{method:'PUT'}),new Request(path+'?download=1'),
      new Request(path,{headers:{Authorization:'Bearer invalid'}})]){
    assert.equal((await reader.fetch(request,{ARCHIVE:{get(){reads++;}}})).status,404);
  }
  assert.equal(reads,0);
});
