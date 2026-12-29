import pinned from './manifest.json' with {type:'json'};
import {cachedMedia} from './cache.mjs';
import pinnedWorker, {serve} from './worker.mjs';
import {descriptor,maxBytes} from './policy.mjs';

const reply = status => new Response(null,{status,headers:{'Cache-Control':'no-store'}});
const binary = hex => Uint8Array.from(hex.match(/../g),part=>parseInt(part,16));
const digest = /^[0-9a-f]{64}$/;

async function upload(request,env,path,file) {
  const h=request.headers, sha=h.get('X-Media-SHA256'), length=h.get('Content-Length');
  const time=h.get('X-Media-Time'), signature=h.get('X-Media-Signature');
  if (!digest.test(env.MEDIA_UPLOAD_KEY) || !digest.test(signature) || !digest.test(sha) ||
      !/^\d{13}$/.test(time) || Math.abs(Date.now()-Number(time))>300_000) return reply(403);
  if (!request.body || !/^[1-9]\d*$/.test(length) || Number(length)>maxBytes ||
      h.get('Content-Type')!==file.type || h.has('Content-Encoding')) return reply(400);
  const key=await crypto.subtle.importKey('raw',binary(env.MEDIA_UPLOAD_KEY),
    {name:'HMAC',hash:'SHA-256'},false,['verify']);
  const data=new TextEncoder().encode(JSON.stringify([path,file.type,length,sha,time]));
  if (!await crypto.subtle.verify('HMAC',key,binary(signature),data)) return reply(403);

  // R2 validates the bytes while streaming. Never update or delete a public key.
  if (await env.MEDIA.head(file.key)) return reply(412);
  const saved=await env.MEDIA.put(file.key,request.body,{
    onlyIf:new Headers({'If-None-Match':'*'}),sha256:binary(sha).buffer,
    httpMetadata:{contentType:file.type},customMetadata:{sha256:sha}
  });
  return reply(saved ? 201 : 412);
}

export function delivery(fallback=pinnedWorker) {
  return {async fetch(request,env,ctx) {
    const url=new URL(request.url);
    let path;
    try { path=decodeURIComponent(url.pathname); } catch { return fallback.fetch(request,env); }
    const file=url.origin==='https://projectodisha.org' && !/%2f/i.test(url.pathname) && descriptor(path);
    if (!file) {
      const fetchOriginal=()=>fallback.fetch(request,env);
      return url.origin==='https://projectodisha.org' && Object.hasOwn(pinned,url.pathname)
        ? cachedMedia(request,ctx,fetchOriginal) : fetchOriginal();
    }
    return cachedMedia(request,ctx,()=>readOrUpload(request,env,url,path,file,fallback));
  }};
}
async function readOrUpload(request,env,url,path,file,fallback){
    const probe=request.method==='HEAD' && request.headers.get('X-Media-Probe')==='v2';
    try {
      if (request.method==='PUT') return url.search ? reply(400) : await upload(request,env,path,file);
      if (request.method==='GET' || request.method==='HEAD') {
        const meta=await env.MEDIA.head(file.key);
        if (meta && digest.test(meta.customMetadata?.sha256) && meta.size>0 && meta.size<=maxBytes) {
          const response=await serve(request,env.MEDIA,{...file,bytes:meta.size,sha256:meta.customMetadata.sha256},meta);
          if (response) return response;
        }
        if (probe) return meta ? reply(409) : new Response(null,{status:204,
          headers:{'X-Odisha-Media':'available-v2','Cache-Control':'no-store'}});
      }
    } catch {
      if (probe || request.method==='PUT') return reply(503);
    }
    return fallback.fetch(request,env);
}
export default delivery();
