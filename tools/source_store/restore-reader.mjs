// Temporary, dedicated read-only gateway. No website or source-reader binding.
import {createRemoteJWKSet,jwtVerify} from 'jose';
const issuer='https://token.actions.githubusercontent.com';
const keys=createRemoteJWKSet(new URL(issuer+'/.well-known/jwks'));
const archive='git/v1/38b1d1fadaae4ceda6c20fb745d0251f/';
const repo='ahimanikya/project-odisha';
const deny=()=>new Response(null,{status:404,headers:{'Cache-Control':'private, no-store'}});

export function allowed(p,env,now=Math.floor(Date.now()/1000)){
  return /^\d{8,20}$/.test(env.RUN_ID) && /^[a-f0-9]{40}$/.test(env.REVISION) &&
    /^\d{10}$/.test(env.EXPIRES) && now<Number(env.EXPIRES) &&
    p.repository_id==='1391609622' && p.repository===repo &&
    p.repository_owner_id==='308499' && p.actor_id==='308499' &&
    p.event_name==='workflow_dispatch' && p.runner_environment==='github-hosted' &&
    p.ref==='refs/heads/main' && p.run_id===env.RUN_ID && p.run_attempt==='1' &&
    p.sha===env.REVISION && p.workflow_sha===env.REVISION &&
    p.workflow_ref===repo+'/.github/workflows/restore-archive.yml@refs/heads/main';
}

export default {
  async fetch(request,env){
    const url=new URL(request.url);
    const match=/^\/_pod-restore-20261230\/(bundle\.json|\d{5}-[0-9a-f]{64})$/.exec(url.pathname);
    const token=/^Bearer ([\w.-]{1,16384})$/.exec(request.headers.get('Authorization')||'');
    if(request.method!=='GET'||url.origin!=='https://projectodisha.org'||url.search||!match||!token)return deny();
    try {
      const {payload}=await jwtVerify(token[1],keys,{issuer,audience:'project-odisha-restore-20261230',
        algorithms:['RS256'],requiredClaims:['iat','exp','nbf'],maxTokenAge:'5m',clockTolerance:5});
      if(!allowed(payload,env))return deny();
      const item=await env.ARCHIVE.get(archive+match[1]);
      if(!item)return deny();
      return new Response(item.body,{headers:{'Content-Type':'application/octet-stream',
        'Content-Length':String(item.size),'Cache-Control':'private, no-store, no-transform',
        'X-Content-Type-Options':'nosniff'}});
    } catch {return deny();}
  }
};
