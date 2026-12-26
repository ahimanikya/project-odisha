import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('Personal listening guide has the seven approved recordings and 17 passage links', () => {
  const load = route => readFileSync('dist-coast/'+route+'/index.html', 'utf8');
  const guide = load('stories/making-mana-aganare');
  const cues = JSON.parse(readFileSync('../../kb/records/making-mana-aganare-20261226.json','utf8')).listening_links;
  assert.equal(cues.length,17);
  const ids = [...new Set(cues.map(url=>new URL(url).pathname.slice(1)))];
  assert.equal(ids.length,7);
  assert.deepEqual([...guide.matchAll(/data-song="([^"]+)"/g)].map(m=>m[1]),ids);
  assert.deepEqual([...guide.matchAll(/href="(https:\/\/youtu\.be\/[^"?]+\?t=\d+)"/g)].map(m=>m[1]),cues);
  assert.doesNotMatch(guide, /<iframe\b/i);
  for (const page of ['personal-writing','founder']) assert.ok(load(page).includes('href="/stories/making-mana-aganare/"'));
});
