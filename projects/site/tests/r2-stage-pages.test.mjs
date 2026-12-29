import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkIntermediate, hostedCopy, selection, verifySplit} from '../tools/r2/stage-pages.mjs';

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

test('Only the complete intermediate gets the extra 521,213,974 bytes and limits are exclusive', () => {
  checkIntermediate(1_521_213_973);
  assert.throws(() => checkIntermediate(1_521_213_974), /staging budget/);
  const entries = selection(reviewed, raw);
  const held = new Map(entries.map(([path, file]) => [path, file.bytes]));
  const split = bytes => {
    const pages = new Map([['/index.html', bytes]]);
    return verifySplit(new Map([...pages, ...held]), pages, held, entries);
  };
  assert.equal(split(999_999_999).pages.bytes, 999_999_999);
  assert.throws(() => split(1_000_000_000), /1 GB limit/);
});

test('Only hosted GitHub Actions Linux can opt into independent full copies', () => {
  const env = {CI: 'true', GITHUB_ACTIONS: 'true', RUNNER_ENVIRONMENT: 'github-hosted'};
  assert.equal(hostedCopy('linux', env), true);
  assert.equal(hostedCopy('darwin', env), false);
  for (const key of Object.keys(env)) assert.equal(hostedCopy('linux', {...env, [key]: undefined}), false);
  assert.equal(hostedCopy('linux', {...env, RUNNER_ENVIRONMENT: 'self-hosted'}), false);
});
