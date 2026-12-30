// No keys in URLs, anonymous reads, deletes, overwrites or writes to the sources.
import {createRemoteJWKSet,jwtVerify} from 'jose';
const issuer='https://token.actions.githubusercontent.com';
const keys=createRemoteJWKSet(new URL(issuer+'/.well-known/jwks'));
const repo='ahimanikya/project-odisha';
const workflow='.github/workflows/recovery.yml';
const reviewed='325ae69be8c09baef26d9b31af225ce20db9c5660e0eb9ddddc2b4be97b17ef6';
const trusted=new Set();
const headers={'Cache-Control':'private, no-store, no-transform','Content-Type':'application/octet-stream',
  'X-Content-Type-Options':'nosniff'};
const reply=(status=404,body=null)=>new Response(body,{status,headers});
const json=value=>reply(200,JSON.stringify(value));
const sha=/^[0-9a-f]{64}$/;
const snapshot=/^snap\/[0-9]{20}-[a-f0-9]{64}$/;
const address=/^data\/[a-f0-9]{64}$/;
const decode=encoded=>new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(encoded),x=>x.charCodeAt(0)));
export async function approved(p,read=fetch){
  if(p.repository_id!=='1391609622'||p.repository!==repo||p.repository_owner_id!=='308499'||
    p.actor_id!=='308499'||p.runner_environment!=='github-hosted'||p.ref!=='refs/heads/main'||
    !['schedule','workflow_dispatch'].includes(p.event_name)||p.run_attempt!=='1'||
    !/^[0-9]{8,18}$/.test(p.run_id)||!/^([0-9a-f]{40})$/.test(p.sha)||p.workflow_sha!==p.sha||
    p.workflow_ref!==repo+'/'+workflow+'@'+p.ref||
    (p.job_workflow_ref && p.job_workflow_ref!==p.workflow_ref))return false;
  if(trusted.has(p.sha))return true;
  const r=await read('https://raw.githubusercontent.com/'+repo+'/'+p.sha+'/'+workflow,
    {redirect:'manual',headers:{'User-Agent':'Project-Odisha-Recovery'}});
  if(r.status!==200)return false;
  const digest=await crypto.subtle.digest('SHA-256',await r.arrayBuffer());
  if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!==reviewed)return false;
  if(trusted.size>=32)trusted.clear();
  trusted.add(p.sha);
  return true;
}
export async function route(req,env,p,op){
  const key=decode(req.headers.get('X-Pod-Key')||'');
  const sources={media:env.MEDIA,source:env.SOURCE};
  if(req.method==='PUT' && ['data','seal'].includes(op)){
    const len=Number(req.headers.get('Content-Length'));
    if(!sha.test(key)||!req.body||!Number.isSafeInteger(len)||len<=0||len>33554432)return reply();
    const dest=op==='data'?'data/'+key:'snap/'+(10n**20n-1n-BigInt(p.run_id)).toString()+'-'+key;
    const saved=await env.VAULT.put(dest,req.body,{onlyIf:new Headers({'If-None-Match':'*'}),
      sha256:Uint8Array.from(key.match(/../g),s=>parseInt(s,16)).buffer});
    return json({key:dest,created:Boolean(saved)});
  }
  if(req.method!=='GET')return reply();
  if(op==='latest'){
    const rows=await env.VAULT.list({prefix:'snap/',limit:1});
    return json(rows.objects.length?rows.objects[0].key:null);
  }
  if(op==='vault'&&(snapshot.test(key)||address.test(key))){
    const item=await env.VAULT.get(key);
    return item?reply(200,item.body):reply();
  }
  if(op==='base'&&/^(bundle\.json|\d{5}-[0-9a-f]{64})$/.test(key)){
    const item=await env.BASE.get('git/v1/38b1d1fadaae4ceda6c20fb745d0251f/'+key);
    return item?reply(200,item.body):reply();
  }
  if(['list-media','list-source','list-data'].includes(op)){
    const isVault=op==='list-data';
    const bucket=isVault?env.VAULT:sources[op.slice(5)];
    const page=await bucket.list({limit:250,...(key?{cursor:key}:{}),
      ...(isVault?{prefix:'data/'}:{include:['httpMetadata','customMetadata']})});
    return json({cursor:page.truncated?page.cursor:null,rows:page.objects.map(o=>isVault?
      {key:o.key,size:o.size}:{key:o.key,version:o.version,size:o.size,etag:o.etag,uploaded:o.uploaded,
       http:o.httpMetadata??{},custom:o.customMetadata??{},storageClass:o.storageClass})});
  }
  if(Object.hasOwn(sources,op)){
    const start=Number(req.headers.get('X-Pod-Start'));
    const size=Number(req.headers.get('X-Pod-Size'));
    const version=req.headers.get('X-Pod-Version');
    if(!version||!Number.isSafeInteger(start)||start<0||!Number.isSafeInteger(size)||size<1||size>16777216)return reply();
    const o=await sources[op].get(key,{range:{offset:start,length:size}});
    if(!o||o.version!==version)return reply(409);
    return reply(200,o.body);
  }
  return reply();
}
export default {async fetch(req,env){
  const url=new URL(req.url);
  const m=/^\/_pod-recovery\/v1\/([a-z-]+)$/.exec(url.pathname);
  const token=/^Bearer ([\w.-]{1,16384})$/.exec(req.headers.get('Authorization')||'');
  if(!m||url.search||url.origin!=='https://projectodisha.org'||!token||!['GET','PUT'].includes(req.method))return reply();
  try{
    const {payload}=await jwtVerify(token[1],keys,{issuer,audience:'project-odisha-recovery-v1',
      algorithms:['RS256'],requiredClaims:['iat','exp','nbf'],maxTokenAge:'5m',clockTolerance:5});
    if(!await approved(payload))return reply();
    try{return await route(req,env,payload,m[1]);}catch{return reply(503);}
  }catch{return reply();}
}};
