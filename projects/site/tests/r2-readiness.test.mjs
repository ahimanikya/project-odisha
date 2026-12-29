import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewedItems} from '../tools/r2/media.mjs';
import {comparePublication} from '../tools/r2/readiness.mjs';

const book = Object.freeze({bytes: 50, sha256: 'digest', etag: 'etag', key: 'v1/sha256/digest', type: 'application/pdf'});
const poster = Object.freeze({bytes: 12, sha256: 'photo', etag: 'tag', key: 'v1/sha256/photo', type: 'image/png'});
const path = '/archive/book.pdf';
const alias = '/characters/downloads/book.pdf';
const added = '/images/weekly/new.png';
const manifest = Object.freeze({[path]: book});

test('R2 readiness allows new candidates and counts each matched Pages path even for one object', () => {
  const frozen = Object.freeze({[alias]: book, [path]: book});
  const build = Object.freeze({[added]: poster, [path]: {...book}, [alias]: book});
  const result = comparePublication(frozen, build, 150);
  assert.equal(result.manifestMatches, true);
  assert.deepEqual(result.matched, {paths: [path, alias], manifestBytes: 100, publicationBytes: 100});
  assert.deepEqual(result.added, {paths: [added], manifestBytes: 0, publicationBytes: 12});
  assert.equal(result.estimatedOriginOnlyBytes, 50);
});

test('R2 readiness flags missing paths even if the same bytes exist elsewhere', () => {
  const result = comparePublication(manifest, {[alias]: book}, 75);
  assert.equal(result.manifestMatches, false);
  assert.deepEqual(result.missing, {paths: [path], manifestBytes: 50, publicationBytes: 0});
  assert.deepEqual(result.added.paths, [alias]);
  assert.equal(result.estimatedOriginOnlyBytes, 75);
});

test('R2 readiness flags any metadata change and leaves changed paths on the origin', () => {
  for (const delta of [{bytes: 51}, {sha256: 'new'}, {etag: 'new'}, {key: 'other'}, {type: 'image/png'}]) {
    const file = {...book, ...delta};
    const result = comparePublication(manifest, {[path]: file}, 80);
    assert.equal(result.manifestMatches, false);
    assert.deepEqual(result.changed, {paths: [path], manifestBytes: 50, publicationBytes: file.bytes});
    assert.equal(result.estimatedOriginOnlyBytes, 80);
  }
});

test('R2 readiness rejects an empty manifest and inconsistent byte totals', () => {
  assert.throws(() => comparePublication({}, manifest, 100), /Empty reviewed manifest/);
  assert.throws(() => comparePublication(manifest, manifest, 49), /exceed publication size/);
  assert.throws(() => comparePublication(manifest, {[path]: {bytes: -1}}, 100), /Invalid byte count/);
});

test('Only read-only verification accepts unlisted additions, never a missing or changed original', () => {
  const build = {[path]: {...book}, [added]: poster};
  for (const mode of ['verify-bucket', 'verify-origin', 'verify-route']) {
    assert.deepEqual(reviewedItems(build, manifest, mode), [[path, book]]);
    assert.throws(() => reviewedItems({[added]: poster}, manifest, mode), /Missing reviewed file/);
    assert.throws(() => reviewedItems({[path]: poster}, manifest, mode), /Reviewed file changed/);
    assert.throws(() => reviewedItems(build, {}, mode), /Empty reviewed manifest/);
  }
  for (const mode of ['upload', 'check']) {
    assert.throws(() => reviewedItems(build, manifest, mode), /Unexpected change/);
    assert.deepEqual(reviewedItems({[path]: book}, manifest, mode), [[path, book]]);
  }
});
