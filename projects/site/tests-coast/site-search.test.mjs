import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {createSiteSearch,validateSiteSearch} from '../src/lib/site-search.mjs';

test('public edition retains its complete allowlisted search index and searchable books, series and bilingual pages',()=>{
 const packed=readFileSync('dist-coast/assets/site-search.json.gz');
 const index=validateSiteSearch(JSON.parse(gunzipSync(packed)));
 const excluded=new Set(['/404.html','/404/','/explore/','/dhaga/reader.html']);
 const routes=JSON.parse(readFileSync('editions/coast.json')).routes.filter(route=>!excluded.has(route)).sort();
 assert.deepEqual(index.documents.map(row=>row[0]),routes);
 const report=JSON.parse(readFileSync('.astro/coast-build-report.json'));
 const file=report.files.find(file=>file.path==='assets/site-search.json.gz');assert.ok(file);assert.equal(file.sha256,createHash('sha256').update(packed).digest('hex'));
 assert.equal(report.site_search.pages,routes.length);assert.equal(report.site_search.gzip_bytes,packed.length);
 const search=createSiteSearch(index);
 const ownSaying=index.documents.find(row=>row[0]==='/dhaga/sayings/pod-dhaga-390.html');
 assert.match(ownSaying[1],/ଓଲୁଅ ତିଆରେ/);
 assert.ok(!search('ଅତି ଲେମ୍ବୁ ଚିପୁଡ଼ିଲେ').some(row=>row.href==='/dhaga/sayings/pod-dhaga-390.html'),'A different saying in the shared selector must not match this article');
 const aliasHTML=readFileSync('dist-coast/explore/index.html','utf8');
 const decode=value=>value.replaceAll('&quot;','"').replaceAll('&#39;',"'").replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&');
 for(const [,data,card] of aliasHTML.matchAll(/<article\b[^>]*data-entry="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)){
  const metadata=JSON.parse(decode(data)),href=card.match(/href="([^"]+)"/)[1];
  if(routes.includes(href)){
   for(const alias of metadata.aliases||[])assert.ok(search(alias).some(row=>row.href===href),`Public alias ${alias} finds ${href}`);
  }else{
   assert.ok(!index.documents.some(row=>row[0]===href),`Unselected preview route ${href} stays out of the public index`);
   for(const alias of metadata.aliases||[])assert.ok(!search(alias).some(row=>row.href===href),`Public search excludes unselected ${href}`);
  }
 }
 for(const [q,route] of [
  ['Odia Identity','/stories/odia-identity/'],['Odia Cultural Identity','/stories/odia-cultural-identity/'],['Rise Children of Utkal','/stories/rise-children-of-utkal/'],
  ['A Place to Learn Together','/stories/a-place-to-learn-together/'],['Odisha Culture Memory','/books/odisha-culture-memory-and-living-traditions/'],
  ['The Making of ମନ ଅଗଣାରେ','/stories/making-mana-aganare/'],
  ['Chapakala 19 and 20','/stories/chapakala/'],
  ['The Sketches I Kept','/stories/the-sketches-i-kept/'],['Three Principles While Falling in Love','/stories/three-principles-while-falling-in-love/'],
 ])assert.equal(search(q)[0].href,route,q);
 assert.ok(search('ଓଡ଼ିଆ').some(row=>row.href.startsWith('/dhaga/sayings/')));
 const explore=readFileSync('dist-coast/explore/index.html','utf8');assert.match(explore,/id="site-search-panel"[^>]*hidden/);
 const scripts=[...explore.matchAll(/<script[^>]*src="([^"]+)"/g)].map(([,src])=>src).filter(src=>src.startsWith('/_astro/'));
 assert.ok(scripts.some(src=>readFileSync('dist-coast'+src,'utf8').includes('/assets/site-search.json.gz')));
});
