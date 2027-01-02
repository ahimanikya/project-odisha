// Private build reader. No ability to enumerate, update or access Git archives.
import {createRemoteJWKSet,jwtVerify} from 'jose';
const issuer='https://token.actions.githubusercontent.com';
const keys=createRemoteJWKSet(new URL(issuer+'/.well-known/jwks'));
const repo='ahimanikya/project-odisha';
const trusted={
  'validate-site.yml':['8dd1a5756945cb0fb8b2ad82876db7d106e754be708311f6b444b683de31470a','dd243a5e7221b9b400ccc517e724d0a83c7ee3f3677494d413eeebf622da3736'],
  'publish-site.yml':['4d52663129756fc41fdf2b0f8fa2d3a7351d74ab5b94c840aa22f622b891ebba','76ab5b46330bb8458b7c40cc50c1d5c9e15e5c8a7640a982707eb685956fce59']
};
const fail=()=>new Response(null,{status:404,headers:{'Cache-Control':'private, no-store'}});
const verified=new Set();
// Log only fixed diagnostic categories, never URLs, tokens, keys or payloads.
function denied(code){console.warn('pod-read-check:'+code);return false;}

export async function approved(p,read=fetch){
  if(p.repository_id!=='1391609622'||p.repository!==repo||p.repository_owner_id!=='308499'||
      p.actor_id!=='308499'||p.runner_environment!=='github-hosted'||!/^[a-f0-9]{40}$/.test(p.workflow_sha)){
    if(p.actor_id!=='308499')return denied('actor');
    if(p.repository_id!=='1391609622'||p.repository!==repo||p.repository_owner_id!=='308499')return denied('repository');
    if(p.runner_environment!=='github-hosted')return denied('runner');
    return denied('revision');
  }
  const review=p.event_name==='pull_request' && p.base_ref==='main' && /^refs\/pull\/\d+\/merge$/.test(p.ref);
  const scheduled=p.event_name==='schedule' && p.ref==='refs/heads/main' && p.environment==='r2-publication';
  if(!review && !scheduled && !(p.event_name==='workflow_dispatch' && p.ref==='refs/heads/main'))return denied('event');
  const file=Object.keys(trusted).find(name=>p.workflow_ref===repo+'/.github/workflows/'+name+'@'+p.ref);
  if(!file || (scheduled && file!=='publish-site.yml') || (review && file!=='validate-site.yml'))return denied('workflow');
  const url='https://raw.githubusercontent.com/'+repo+'/'+p.workflow_sha+'/.github/workflows/'+file;
  const key=url+'#'+p.event_name;
  if(verified.has(key))return true;
  let response;
  try {
    response=await read(url,{redirect:'manual',headers:{'User-Agent':'Project-Odisha-Build-Verification'}});
  } catch { return denied('workflow-connect'); }
  if(response.status!==200)return denied('workflow-http-'+response.status);
  const bytes=await response.arrayBuffer();
  const sum=await crypto.subtle.digest('SHA-256',bytes);
  const digest=Array.from(new Uint8Array(sum),n=>n.toString(16).padStart(2,'0')).join('');
  if(!(scheduled ? digest===trusted[file][0] : trusted[file].includes(digest)))return denied('digest');
  if(verified.size>=32)verified.clear();
  verified.add(key);
  return true;
}

export default {
  async fetch(request,env){
    const url=new URL(request.url);
    if(request.method!=='GET'||url.origin!=='https://projectodisha.org'||url.search)return fail();
    const match=/^\/_pod-build-store\/(v1\/[0-9a-f]{32}\/[0-9a-f]{64}\/[0-9]{6})$/.exec(url.pathname);
    const token=/^Bearer ([\w.-]{1,16384})$/.exec(request.headers.get('Authorization')||'');
    if(!match||!token)return fail();
    let step='token';
    try {
      const {payload}=await jwtVerify(token[1],keys,{issuer,audience:'project-odisha-source-reader',
        algorithms:['RS256'],requiredClaims:['iat','exp','nbf'],maxTokenAge:'5m',clockTolerance:5});
      step='approval';
      if(!await approved(payload))return fail();
      step='read';
      const result=await env.ASSETS.get(match[1]);
      if(!result){denied('missing');return fail();}
      return new Response(result.body,{headers:{'Content-Type':'application/octet-stream',
        'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Length':String(result.size)}});
    } catch(e) {
      const code=/^ERR_[A-Z_]{1,40}$/.test(e.code)?e.code:'error';
      denied(step+'-'+code);
      return fail();
    }
  }
};
