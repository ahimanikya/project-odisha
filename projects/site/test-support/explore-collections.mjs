import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';

export function checkExploreCollections(root){
 test(`${root}: books and series can be browsed through published native links`,()=>{
  const html=readFileSync(`${root}/explore/index.html`,'utf8');
  const section=html.slice(html.indexOf('id="browse-collections"'),html.indexOf('id="browse-topics"'));
  assert.ok(section.length>0);
  assert.ok(!/^id="browse-collections"[^>]*\bhidden/.test(section));
  const books=[...section.matchAll(/data-explore-book="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(books,[
   '/books/odisha-culture-memory-and-living-traditions/','/stories/dongria/book/',
   '/stories/kotpad/book/','/cinema/','/dhaga/','/books/cuttack-chronicles/'
  ]);
  const identity=['/stories/odia-cultural-identity/','/stories/rise-children-of-utkal/','/stories/a-place-to-learn-together/'];
  const positions=identity.map(route=>section.indexOf(`href="${route}"`));
  assert.ok(positions.every(n=>n>=0));assert.ok(positions[0]<positions[1]&&positions[1]<positions[2]);
  for(const route of ['/stories/odia-identity/','/sounds-of-odisha/','/stories/the-year-that-feeds-us/','/culture/osha/','/stories/pioneers/','/stories/odisha/','/characters/','/textiles/','/crafts/','/reading-room/','/stories/odia-dhaga/'])assert.ok(section.includes(`href="${route}"`),route);
  const routes=new Set(JSON.parse(readFileSync('editions/coast.json')).routes);
  for(const [,href] of section.matchAll(/href="(\/[^"#]*)"/g)){
   assert.ok(routes.has(href),`Selected route: ${href}`);
   assert.ok(existsSync(root+href+(href.endsWith('/')?'index.html':'')),`Built destination: ${href}`);
  }
  assert.ok(!section.includes('data-entry='));assert.ok(!section.includes('<article'));
  assert.ok(!section.includes('/personal-writing/')&&!section.includes('/stories/culture-trails/'));
  assert.match(section,/Review edition/);assert.match(section,/Cover photograph:/);assert.match(section,/CC BY-SA 4.0/);
  assert.ok(html.indexOf('id="search-form"')<html.indexOf('id="browse-collections"'));
  assert.match(html,/Browse articles/);
 });
 test(`${root}: Odia Identity series preserves reading order and links back from all three essays`,()=>{
  const route='/stories/odia-identity/';
  const html=readFileSync(root+route+'index.html','utf8');
  assert.equal([...html.matchAll(/<h1\b/g)].length,1);
  assert.match(html,/<h1[^>]*>Odia Identity<\/h1>/);
  assert.ok(html.includes('rel="canonical" href="https://projectodisha.org'+route+'"'));
  const list=html.match(/<ol\b[^>]*id="identity-reading-order"[^>]*>([\s\S]*?)<\/ol>/)?.[1];
  assert.ok(list,'Visible native ordered reading list');
  const expected=['/stories/odia-cultural-identity/','/stories/rise-children-of-utkal/','/stories/a-place-to-learn-together/'];
  const links=[...list.matchAll(/href="([^"#]+)"/g)].map(m=>m[1]);
  assert.deepEqual(links,expected);
  assert.equal([...list.matchAll(/<li\b/g)].length,3);
  assert.ok(html.includes('href="/explore/#explore-series"'));
  for(const article of expected){
   const page=readFileSync(root+article+'index.html','utf8');
   assert.ok(page.includes('href="'+route+'"'),article+' returns to series');
   for(const other of expected.filter(path=>path!==article))assert.ok(page.includes('href="'+other+'"'),'Existing connected reading retained');
  }
 });

}
