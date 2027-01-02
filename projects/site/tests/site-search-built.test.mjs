import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createSiteSearch,validateSiteSearch} from '../src/lib/site-search.mjs';

test('full preview search indexes exactly the public HTML allowlist, including books and Personal pages',()=>{
 const index=validateSiteSearch(JSON.parse(gunzipSync(readFileSync('dist/assets/site-search.json.gz'))));
 const excluded=new Set(['/404.html','/404/','/explore/','/dhaga/reader.html']);
 const routes=JSON.parse(readFileSync('editions/coast.json')).routes.filter(route=>!excluded.has(route)).sort();
 assert.deepEqual(index.documents.map(row=>row[0]),routes);
 const search=createSiteSearch(index);
 const ownSaying=index.documents.find(row=>row[0]==='/dhaga/sayings/pod-dhaga-390.html');
 assert.match(ownSaying[1],/ଓଲୁଅ ତିଆରେ/);
 assert.ok(!search('ଅତି ଲେମ୍ବୁ ଚିପୁଡ଼ିଲେ').some(row=>row.href==='/dhaga/sayings/pod-dhaga-390.html'),'A different saying in the shared selector must not match this article');
 const aliasHTML=readFileSync('dist/explore/index.html','utf8');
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
  ['GI certificate Cuttack silver filigree','/knowledge/cuttack-tarakasi-gi-certificate/'],
  ['Odisha cities hockey World Cup','/knowledge/odisha-hockey-world-cup-two-cities/'],
  ['seven million urban residents','/knowledge/urban-odisha-census-2011/'],
  ['Two waves of olive ridleys at Rushikulya','/knowledge/rushikulya-two-nesting-waves/'],
  ['How Koraput became four districts','/knowledge/odisha-six-to-thirty-districts/'],
  ['Which airport grew faster, Bhubaneswar or Jharsuguda?','/knowledge/bhubaneswar-jharsuguda-airport-growth/'],
  ['How do you count 33 caves on two hills?','/knowledge/udayagiri-khandagiri-33-caves/'],
  ['Where does a roadside tree count in Odisha’s forest survey?','/knowledge/odisha-forest-and-tree-cover/'],
  ['Why did Mayurbhanj join Odisha in January if the agreement was signed in October?','/knowledge/mayurbhanj-joined-odisha/'],
  ['The Sketches I Kept','/stories/the-sketches-i-kept/'],['Three Principles While Falling in Love','/stories/three-principles-while-falling-in-love/'],
 ])assert.equal(search(q)[0].href,route,q);
 assert.ok(search('ଓଡ଼ିଆ').some(row=>row.href.startsWith('/dhaga/sayings/')));
 assert.ok(index.documents.find(row=>row[0]==='/books/cuttack-chronicles/chapter-01/')[4].includes('Cuttack Chronicles'));
 assert.ok(!routes.includes('/stories/paying-contributors-kabita-live-toshali/'));
 const explore=readFileSync('dist/explore/index.html','utf8');
 assert.match(explore,/id="site-search-panel"[^>]*hidden/);assert.match(explore,/id="site-search-more"[^>]*hidden/);
 assert.ok(![...explore.matchAll(/<article\b[^>]*data-entry="([^"]+)"/g)].some(([,data])=>data.includes('&quot;category&quot;:&quot;Personal&quot;')));
});
