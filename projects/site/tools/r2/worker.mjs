import manifest from './manifest.json' with {type: 'json'};

const types = new Set([
  'application/pdf', 'image/png', 'image/webp', 'image/jpeg', 'image/avif',
  'image/gif', 'audio/mpeg', 'audio/mp4', 'video/mp4', 'video/webm'
]);

function eligible(file) {
  return file && typeof file.key === 'string' && file.key.length > 0 &&
    Number.isSafeInteger(file.bytes) && file.bytes > 0 && types.has(file.type) &&
    typeof file.sha256 === 'string' && /^[a-f0-9]{64}$/.test(file.sha256);
}

function matches(object, file) {
  return object?.key === file.key && object.size === file.bytes &&
    (file.etag ? /^[0-9a-f]{32}$/.test(file.etag) && object.etag === file.etag &&
      file.key === 'v1/sha256/' + file.sha256 : object.customMetadata?.sha256 === file.sha256) &&
    (!object.httpMetadata?.contentType || object.httpMetadata.contentType === file.type) &&
    !object.httpMetadata?.contentEncoding;
}

// Ignore unsupported units and multipart requests. A valid but unsatisfiable
// single range has a distinct result so the caller can return 416.
function parseRange(value, size) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(value);
  if (!match || (!match[1] && !match[2])) return null;
  const offset = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  if (offset > end) return {unsatisfiable: true};
  return {offset, length: end - offset + 1};
}

function tagMatches(value, tag, weak) {
  return value === '*' || value.split(',').some(item => {
    const candidate = item.trim();
    return candidate === tag || (weak && candidate === 'W/' + tag);
  });
}

// RFC 9110 §13.2.2. Entity tags take precedence over their date equivalents.
function precondition(headers, tag, modified) {
  const match = headers.get('If-Match');
  const none = headers.get('If-None-Match');
  if (match !== null ? !tagMatches(match, tag, false) :
      modified > Date.parse(headers.get('If-Unmodified-Since'))) return 412;
  if (none !== null ? tagMatches(none, tag, true) :
      modified <= Date.parse(headers.get('If-Modified-Since'))) return 304;
  return 200;
}

export async function serve(request, bucket, file, metadata) {
  const tag = '"' + file.sha256 + '"';
  const input = request.headers;
  const head = request.method === 'HEAD';
  const ifRange = input.get('If-Range');
  let range = head ? null : parseRange(input.get('Range'), file.bytes);
  const headers = new Headers({
    'Content-Type': file.type, 'X-Content-Type-Options': 'nosniff',
    'Access-Control-Allow-Origin': '*', 'Accept-Ranges': 'bytes',
    'X-Odisha-Media': 'r2-v1',
    'Cache-Control': 'public, max-age=86400, s-maxage=604800, no-transform', ETag: tag
  });

  if (file.key.startsWith('v2/public/')) {
    headers.set('X-Odisha-Media','r2-v2');
    if (file.type === 'image/svg+xml') headers.set('Content-Security-Policy', "sandbox; default-src 'none'; style-src 'unsafe-inline'");
  }

  // Ordinary full and ranged GETs need only one R2 read. Confirm that the
  // expected version exists even when returning just metadata or a 304.
  const checkFirst = head || range?.unsatisfiable || (range && ifRange !== null) ||
    ['If-Match', 'If-None-Match', 'If-Modified-Since', 'If-Unmodified-Since'].some(h => input.has(h));
  let info;
  if (checkFirst) {
    info = metadata ?? await bucket.head(file.key);
    if (!matches(info, file)) return null;
    const date = info.uploaded?.toUTCString();
    if (date) headers.set('Last-Modified', date);
    const modified = Date.parse(date);
    const status = precondition(input, tag, modified);
    if (status === 304) return new Response(null, {status, headers});
    if (range && ifRange !== null && ifRange !== tag && ifRange !== date) range = null;
    if (status === 412 || range?.unsatisfiable) {
      headers.set('Cache-Control', 'no-store');
      if (status !== 412) headers.set('Content-Range', 'bytes */' + file.bytes);
      return new Response(null, {status: status === 412 ? 412 : 416, headers});
    }
    if (head) {
      headers.set('Content-Length', file.bytes);
      return new Response(null, {headers});
    }
  }

  const object = await bucket.get(file.key, range ? {range} : undefined);
  // R2 may also report offset and length for the complete object.
  const expected = range || {offset: 0, length: file.bytes};
  const wrongRange = object?.range
    ? object.range.offset !== expected.offset || object.range.length !== expected.length
    : Boolean(range);
  if (!matches(object, file) || !object.body || object.bodyUsed || wrongRange ||
      (info && info.version !== object.version)) {
    await object?.body?.cancel();
    return null;
  }
  if (object.uploaded) headers.set('Last-Modified', object.uploaded.toUTCString());
  headers.set('Content-Length', range ? range.length : file.bytes);
  if (range) {
    const end = range.offset + range.length - 1;
    headers.set('Content-Range', 'bytes ' + range.offset + '-' + end + '/' + file.bytes);
  }
  return new Response(object.body, {status: range ? 206 : 200, headers});
}

// Bind as a Worker Route over the existing origin. A single unmodified
// fetch(request) on that route goes to the origin, never a public R2 URL.
export function createWorker(files, originFetch = fetch) {
  return {
    async fetch(request, env) {
      const url = new URL(request.url);
      if (url.origin === 'https://projectodisha.org' &&
          (request.method === 'GET' || request.method === 'HEAD') &&
          Object.hasOwn(files, url.pathname) && eligible(files[url.pathname])) {
        try {
          const response = await serve(request, env.MEDIA, files[url.pathname]);
          if (response) return response;
        } catch {
          // Missing binding, R2 read failure or invalid object. Keep origin delivery.
        }
      }
      return originFetch(request);
    }
  };
}

export default createWorker(manifest);
