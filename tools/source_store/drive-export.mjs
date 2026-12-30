import {createRemoteJWKSet,jwtVerify} from 'jose';
import restore from '../drive_restore.py';
import base from '../restore_archive.py';
import git from '../recovery_git.py';
import recovery from '../recovery.py';
import check from '../restore_check.py';
import instructions from './DRIVE-RECOVERY.txt';

const kit={'drive_restore.py':restore,'restore_archive.py':base,'recovery_git.py':git,
  'recovery.py':recovery,'restore_check.py':check,'DRIVE-RECOVERY.txt':instructions};
const jwks=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const prefix='git/v1/38b1d1fadaae4ceda6c20fb745d0251f/';
const manifest='8f186eba903fbb11a7ba22bcf3645e94b1367e7429810e94d5abbc7a9ac9919d';
const sha=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),
  b=>b.toString(16).padStart(2,'0')).join('');
const bytes=s=>new TextEncoder().encode(s);
const resp=(body=null,status=404)=>new Response(body,{status,headers:{
  'Cache-Control':'private, no-store, no-transform','Content-Type':'application/octet-stream',
  'X-Content-Type-Options':'nosniff'}});
const json=value=>resp(JSON.stringify(value),200);
const vault=/^(data|snap)-([0-9a-f]{64}|[0-9]{20}-[0-9a-f]{64})$/;
export async function trusted(p,env){
  return typeof p.aud==='string' && /^[a-z0-9-]+\.apps\.googleusercontent\.com$/.test(p.aud) &&
    typeof p.sub==='string' && /^\d{15,30}$/.test(p.sub) && (!p.azp || p.azp===p.aud) &&
    await sha(bytes(p.aud+'|'+p.sub))===env.BINDING_HASH;
}
export async function serve(req,env,op){
  if(op==='kit'){
    return json(await Promise.all(Object.entries(kit).map(async ([name,content])=>{
      const b=bytes(content);
      return [name,b.byteLength,await sha(b)];
    })));
  }
  if(op==='base'){
    const raw=await (await env.BASE.get(prefix+'bundle.json')).arrayBuffer();
    if(await sha(raw)!==manifest)return resp(null,409);
    const info=JSON.parse(new TextDecoder().decode(raw));
    return json([['bundle.json',raw.byteLength,manifest],
      ...info.parts.map(([name,size,h])=>['base-'+name.slice(prefix.length),size,h])]);
  }
  if(op==='data'||op==='snap'){
    const cursor=req.headers.get('X-Cursor');
    const page=await env.VAULT.list({prefix:op+'/',limit:1000,...(cursor?{cursor}:{})});
    const rows=page.objects.map(o=>[o.key.replace('/','-'),o.size,o.key.slice(-64)]);
    return json({rows,cursor:page.truncated?page.cursor:null});
  }
  if(op!=='file')return resp();
  const name=req.headers.get('X-Name')||'';
  if(Object.hasOwn(kit,name))return resp(bytes(kit[name]),200);
  let item;
  if(name==='bundle.json'||/^base-\d{5}-[a-f0-9]{64}$/.test(name)){
    item=await env.BASE.get(prefix+name.replace(/^base-/,''));
  }else if(vault.test(name) && ((name.startsWith('data-') && name.length===69) ||
           (name.startsWith('snap-') && name.length===90))){
    item=await env.VAULT.get(name.replace('-','/'));
  }
  return item?resp(item.body,200):resp();
}
export default {async fetch(req,env){
  const u=new URL(req.url);
  const m=/^\/_pod-drive\/v1\/(base|data|snap|kit|file)$/.exec(u.pathname);
  const token=/^Bearer ([\w.-]{1,16384})$/.exec(req.headers.get('Authorization')||'');
  if(req.method!=='GET'||!m||u.origin!=='https://projectodisha.org'||u.search||!token)return resp();
  try{
    const {payload}=await jwtVerify(token[1],jwks,{issuer:['https://accounts.google.com','accounts.google.com'],
      algorithms:['RS256'],requiredClaims:['aud','sub','exp','iat'],clockTolerance:5,maxTokenAge:'65m'});
    if(!await trusted(payload,env))return resp();
  }catch{return resp();}
  try{return await serve(req,env,m[1]);}catch{return resp(null,503);}
}};
