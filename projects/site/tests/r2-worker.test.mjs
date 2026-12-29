import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorker} from '../tools/r2/worker.mjs';

const path = '/books/sample.pdf';
const url = 'https://projectodisha.org' + path;
const bytes = '0123456789';
const file = {key: 'media/v1/sample.pdf', bytes: bytes.length, sha256: 'a'.repeat(64), type: 'application/pdf'};
const tag = '"' + file.sha256 + '"';
const uploaded = new Date('2026-12-20T00:00:00.999Z');
const earlier = 'Fri, 18 Dec 2026 00:00:00 GMT';

function fixture({files = {[path]: file}, overrides = {}, getOverrides = {}, fail = false} = {}) {
  const calls = [], origins = [];
  const metadata = {key: file.key, size: file.bytes, version: 'v1', uploaded,
    customMetadata: {sha256: file.sha256}, httpMetadata: {contentType: file.type}, ...overrides};
  const MEDIA = {
    async head(key) {
      calls.push(['head', key]);
      if (fail) throw Error('R2 unavailable');
      return metadata;
    },
    async get(key, options) {
      calls.push(['get', key, options]);
      if (fail) throw Error('R2 unavailable');
      const range = options?.range || {offset: 0, length: bytes.length};
      const chunk = bytes.slice(range.offset, range.offset + range.length);
      return {...metadata, range, body: new Response(chunk).body, ...getOverrides};
    }
  };
  const worker = createWorker(files, original => {
    origins.push(original);
    return new Response(null, {status: 404});
  });
  const send = (headers = {}, method = 'GET') => worker.fetch(new Request(url, {method, headers}), {MEDIA});
  return {worker, send, calls, origins, MEDIA};
}

test('full GET streams the manifest object, with public MIME and caching headers', async () => {
  const {send, calls, origins} = fixture();
  const response = await send();
  assert.equal(response.status, 200);
  assert.equal(await response.text(), bytes);
  assert.equal(response.headers.get('Content-Type'), file.type);
  assert.equal(response.headers.get('Content-Length'), '10');
  assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
  assert.equal(response.headers.get('ETag'), tag);
  assert.equal(response.headers.get('Last-Modified'), uploaded.toUTCString());
  assert.equal(response.headers.get('Accept-Ranges'), 'bytes');
  assert.match(response.headers.get('Cache-Control'), /public, max-age=86400, s-maxage=604800/);
  assert.equal(response.headers.get('Content-Range'), null);
  assert.deepEqual(calls, [['get', file.key, undefined]]);
  assert.deepEqual(origins, []);
});

test('HEAD checks metadata only, ignores Range and returns no body', async () => {
  const {send, calls} = fixture();
  const response = await send({Range: 'bytes=2-4'}, 'HEAD');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Content-Length'), '10');
  assert.equal(response.headers.get('ETag'), tag);
  assert.equal(response.body, null);
  assert.deepEqual(calls, [['head', file.key]]);
});

test('single ranges read just the requested bytes, including open, bounded and suffix ranges', async () => {
  for (const [spec, offset, length] of [['2-4', 2, 3], ['7-', 7, 3], ['-2', 8, 2], ['0-99', 0, 10], ['-33', 0, 10]]) {
    const {send, calls} = fixture();
    const response = await send({Range: 'bytes=' + spec});
    assert.equal(response.status, 206, spec);
    assert.equal(response.headers.get('Content-Range'), 'bytes ' + offset + '-' + (offset + length - 1) + '/10');
    assert.equal(response.headers.get('Content-Length'), String(length));
    assert.equal(await response.text(), bytes.slice(offset, offset + length));
    assert.deepEqual(calls, [['get', file.key, {range: {offset, length}}]]);
  }
});

test('unsatisfiable ranges yield 416, unsupported range syntax yields full content', async () => {
  for (const Range of ['bytes=10-', 'bytes=9-3', 'bytes=-0']) {
    const {send, calls} = fixture();
    const response = await send({Range});
    assert.equal(response.status, 416);
    assert.equal(response.headers.get('Content-Range'), 'bytes */10');
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.equal(response.body, null);
    assert.deepEqual(calls, [['head', file.key]]);
  }
  for (const Range of ['items=1-3', 'bytes=0-1,4-6', 'bytes=-', 'bytes=x-y']) {
    const response = await fixture().send({Range});
    assert.equal(response.status, 200);
    assert.equal(await response.text(), bytes);
  }
});

test('If-Range needs the current strong validator or exact upload date', async () => {
  for (const [validator, expected] of [[tag, 206], [uploaded.toUTCString(), 206], ['W/' + tag, 200], [earlier, 200], ['"stale"', 200]]) {
    const response = await fixture().send({'If-Range': validator, Range: 'bytes=1-2'});
    assert.equal(response.status, expected);
    assert.equal(await response.text(), expected === 206 ? '12' : bytes);
  }
});

test('conditional requests respect ETag precedence, weak cache matches and date validators', async () => {
  for (const [headers, expected] of [
    [{'If-None-Match': '*'}, 304],
    [{'If-None-Match': '"other", W/' + tag, Range: 'bytes=12-'}, 304],
    [{'If-Modified-Since': uploaded.toUTCString()}, 304],
    [{'If-Modified-Since': uploaded.toUTCString(), 'If-None-Match': '"old"'}, 200],
    [{'If-Unmodified-Since': earlier}, 412],
    [{'If-Match': 'W/' + tag}, 412],
    [{'If-Match': tag, 'If-Unmodified-Since': earlier}, 200]
  ]) {
    const {send, calls} = fixture();
    const response = await send(headers);
    assert.equal(response.status, expected);
    assert.equal(response.headers.get('ETag'), tag);
    if (expected !== 200) {
      assert.equal(response.body, null);
      assert.deepEqual(calls, [['head', file.key]]);
    }
  }
});

test('only exact manifest paths on the canonical host use R2, never a supplied key', async () => {
  const {worker, calls, origins, MEDIA} = fixture();
  for (const request of [
    new Request(url + '/other'), new Request(url.replace('sample', '%73ample')),
    new Request('https://elsewhere.test' + path), new Request(url.replace('https:', 'http:')),
    new Request('https://projectodisha.org/' + file.key), new Request(url, {method: 'POST'})
  ]) {
    const response = await worker.fetch(request, {MEDIA});
    assert.equal(response.status, 404);
    assert.equal(origins.at(-1), request);
  }
  assert.equal(calls.length, 0);
  const result = await worker.fetch(new Request(url + '?key=private'), {MEDIA});
  assert.equal(await result.text(), bytes);
  assert.deepEqual(calls, [['get', file.key, undefined]]);
});

test('unsafe or malformed manifest entries cannot trigger object reads', async () => {
  for (const invalid of [{type: 'text/html'}, {type: 'image/svg+xml'}, {key: ''}, {bytes: -1}, {sha256: 'bad'}]) {
    const {send, calls, origins} = fixture({files: {[path]: {...file, ...invalid}}});
    assert.equal((await send()).status, 404);
    assert.deepEqual(calls, []);
    assert.equal(origins.length, 1);
  }
});

test('missing, wrong, stale or unavailable objects fall through once with the unchanged request', async () => {
  for (const options of [
    {fail: true}, {overrides: {size: 9}}, {overrides: {key: 'other'}},
    {overrides: {customMetadata: {sha256: 'b'.repeat(64)}}}, {overrides: {customMetadata: null}},
    {overrides: {httpMetadata: {contentType: 'text/html'}}}, {getOverrides: {body: null}},
    {getOverrides: {range: {offset: 0, length: 10}}}, {getOverrides: {version: 'v2'}}
  ]) {
    const {worker, origins, MEDIA} = fixture(options);
    const request = new Request(url, {headers: {Range: 'bytes=2-4', 'If-Range': tag}});
    assert.equal((await worker.fetch(request, {MEDIA})).status, 404);
    assert.deepEqual(origins, [request]);
  }
  for (const env of [{}, {MEDIA: {head: async () => null, get: async () => null}}]) {
    const {worker, origins} = fixture();
    for (const headers of [{}, {'If-None-Match': tag}, {Range: 'bytes=99-'}]) {
      assert.equal((await worker.fetch(new Request(url, {headers}), env)).status, 404);
    }
    assert.equal(origins.length, 3);
  }
});

test('single-part objects must match both the reviewed ETag and the content-addressed key',async()=>{
 const entry={...file,etag:'c'.repeat(32),key:'v1/sha256/'+file.sha256};
 for(const etag of [entry.etag,'e'.repeat(32),null]){
  const {send}=fixture({files:{[path]:entry},overrides:{key:entry.key,etag,customMetadata:{}}});
  assert.equal((await send()).status,etag===entry.etag?200:404);
 }
});
