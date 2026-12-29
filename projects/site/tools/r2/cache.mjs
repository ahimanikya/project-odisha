// Only verified R2 objects have a version marker and a SHA-256 ETag.
// Never cache origin fallbacks, error responses, auth probes or partial bodies.
const version='pod-r2-v1';
const conditional=['Range','If-Range','If-Match','If-None-Match','If-Modified-Since',
  'If-Unmodified-Since','Authorization','X-Media-Verify','X-Media-Probe'];
const cloneLimit=24*1024*1024;

function isVerified(response){
  return response?.status===200 && ['r2-v2','r2-v1'].includes(response.headers.get('X-Odisha-Media')) &&
    /^"[a-f0-9]{64}"$/.test(response.headers.get('ETag')) &&
    !response.headers.has('Set-Cookie') && !response.headers.has('Content-Range') &&
    !/no-store|private/i.test(response.headers.get('Cache-Control')||'');
}

export async function cachedMedia(request,ctx,load,cache=globalThis.caches?.default) {
  if (!cache || !ctx?.waitUntil || request.method!=='GET' ||
      conditional.some(header=>request.headers.has(header)) ||
      /no-cache|no-store|max-age=0/i.test(request.headers.get('Cache-Control')||'')) return load();

  // The public filename is immutable. Tracking parameters never select object bytes.
  const key=new URL(request.url);
  key.search='?__pod_cache='+version;
  const lookup=new Request(key.toString());
  try {
    const hit=await cache.match(lookup);
    if(isVerified(hit) && hit.headers.get('X-Odisha-Cache')===version){
      const headers=new Headers(hit.headers);
      headers.set('X-Odisha-Cache','HIT');
      return new Response(hit.body,{headers});
    }
  } catch { /* An unavailable edge cache must not block R2. */ }

  const response=await load();
  if (!isVerified(response)) return response;
  const length=Number(response.headers.get('Content-Length'));
  if (!(length>0 && length<=cloneLimit)) return response;
  try {
    const copy=response.clone();
    copy.headers.set('X-Odisha-Cache',version);
    ctx.waitUntil(cache.put(lookup,copy).catch(()=>{}));
    response.headers.set('X-Odisha-Cache','MISS');
  } catch { /* Preserve the original response on cache failures. */ }
  return response;
}
