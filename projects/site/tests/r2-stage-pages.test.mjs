import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkIntermediate, hostedCopy, selection, verifySplit, preflightSizes, releaseEntries} from '../tools/r2/stage-pages.mjs';

const raw = readFileSync(new URL('../tools/r2/manifest.json', import.meta.url));
const reviewed = JSON.parse(raw);
const first = Object.keys(reviewed)[0];

test('Pages staging selects the frozen 81 exact paths despite additional candidates', () => {
  const files = {...reviewed, '/images/weekly/extra.png': reviewed[first]};
  const entries = selection(files, raw);
  assert.deepEqual(entries, Object.entries(reviewed));
  assert.equal(entries.length, 81);
  assert.equal(entries.reduce((total, [, file]) => total + file.bytes, 0), 521213974);
});

test('Pages staging rejects an altered manifest, missing files and same-size changes', () => {
  const incomplete = {...reviewed};
  delete incomplete[first];
  for (const invalid of ['{}', '{', JSON.stringify(incomplete)]) {
    assert.throws(() => selection(reviewed, invalid), /Unexpected trial manifest/);
  }
  assert.throws(() => selection(incomplete, raw), /Missing reviewed file/);
  assert.throws(() => selection({...reviewed, [first]: {...reviewed[first], sha256: 'changed'}}, raw), /Reviewed file changed/);
});

test('The staged partition retains every unlisted file and counts every listed path', () => {
  const entries = selection(reviewed, raw);
  const held = new Map(entries.map(([path, file]) => [path, file.bytes]));
  const pages = new Map([['/index.html', 12], ['/images/weekly/extra.png', 20], ['/.nojekyll', 0]]);
  const complete = new Map([...held, ...pages]);
  assert.deepEqual(verifySplit(complete, pages, held, entries), {
    complete: {files: 84, bytes: 521214006}, pages: {files: 3, bytes: 32}, held: {files: 81, bytes: 521213974}
  });
  assert.throws(() => verifySplit(complete, new Map(pages).set('/index.html', 11), held, entries), /Pages file set/);
  assert.throws(() => verifySplit(complete, pages, new Map(held).set('/extra', 0), entries), /held file set/);
  assert.throws(() => verifySplit(complete, pages, held, [...entries, entries[0]]), /original size/);
});

test('The pinned batch alone still leaves an exclusive 1 GB Pages limit', () => {
  const entries = selection(reviewed, raw);
  const held = new Map(entries.map(([path, file]) => [path, file.bytes]));
  const split = bytes => {
    const pages = new Map([['/index.html', bytes]]);
    return verifySplit(new Map([...pages, ...held]), pages, held, entries);
  };
  assert.equal(split(999_999_999).pages.bytes, 999_999_999);
  assert.throws(() => split(1_000_000_000), /1 GB limit/);
});

const newPath = '/images/weekly/new.png';
const fresh = {bytes: 1000, sha256: 'a'.repeat(64), type: 'image/png', key: 'new-object'};
const automatic = {[newPath]: fresh};

test('Preflight removes only provisional media candidates and always counts HTML', () => {
  const sizes = new Map([[first.slice(1), reviewed[first].bytes], [newPath.slice(1), 1000],
    ['index.html', 42], ['fixed.bin', 1_000_000_000]]);
  const result = preflightSizes(sizes, raw, path => path === newPath || path === '/index.html');
  assert.deepEqual([...result], [['index.html', 42], ['fixed.bin', 1_000_000_000]]);
  assert.equal(sizes.size, 4);
});

test('Verified releases reject stale, incomplete or unexpected proof even at the same byte count', () => {
  assert.deepEqual(releaseEntries(reviewed, raw, automatic, structuredClone(automatic)),
    releaseEntries(reviewed, raw, automatic));
  for (const proof of [null, {}, {...automatic, '/extra.png': fresh}, {[newPath]: {...fresh, sha256: 'b'.repeat(64)}}]) {
    assert.throws(() => releaseEntries(reviewed, raw, automatic, proof), /verification proof/);
  }
  assert.throws(() => releaseEntries(reviewed, raw, {[first]: fresh}), /overlaps pinned/);
  for (const path of ['../book.pdf', '/images/../book.pdf', '/index.html', '//book.pdf']) {
    assert.throws(() => releaseEntries(reviewed, raw, {[path]: fresh}), /Invalid media path/);
  }
});

test('New media can increase intermediate size only by its exact held bytes', () => {
  const entries = releaseEntries(reviewed, raw, automatic, automatic);
  const held = new Map(entries.map(([path, file]) => [path, file.bytes]));
  const pages = new Map([['/index.html', 999_999_999]]);
  const complete = new Map([...pages, ...held]);
  const report = verifySplit(complete, pages, held, entries);
  assert.deepEqual(report.held, {files: 82, bytes: 521_214_974});
  assert.equal(report.complete.bytes, 1_521_214_973);
  assert.throws(() => checkIntermediate(complete, selection(reviewed, raw)), /1 GB limit/);
  assert.throws(() => checkIntermediate(new Map(complete).set(newPath, 999), entries), /original size/);
  assert.throws(() => checkIntermediate(new Map(complete).set('/fixed.bin', 1), entries), /1 GB limit/);
  assert.throws(() => verifySplit(complete, complete, held, entries), /Pages file set/);
});

test('Only hosted GitHub Actions Linux can opt into independent full copies', () => {
  const env = {CI: 'true', GITHUB_ACTIONS: 'true', RUNNER_ENVIRONMENT: 'github-hosted'};
  assert.equal(hostedCopy('linux', env), true);
  assert.equal(hostedCopy('darwin', env), false);
  for (const key of Object.keys(env)) assert.equal(hostedCopy('linux', {...env, [key]: undefined}), false);
  assert.equal(hostedCopy('linux', {...env, RUNNER_ENVIRONMENT: 'self-hosted'}), false);
});
