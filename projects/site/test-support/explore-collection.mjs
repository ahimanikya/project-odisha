import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const decode=value=>value.replaceAll('&quot;','"').replaceAll('&#39;',"'").replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&');
export function personalCollectionRoutes(directory){
 const personal=readFileSync(`${directory}/personal-writing/index.html`,'utf8');
 const accounts=personal.match(/<nav\b[^>]*aria-label="Read the accounts"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
 assert.ok(accounts,'Personal collection keeps its reading list');
 return [...accounts.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(([,href])=>href);
}
export function checkExploreCollection(directory){
 test('Explore excludes Personal cards and filters while preserving the Personal collection and articles',()=>{
  const html=readFileSync(`${directory}/explore/index.html`,'utf8');
  const cards=[...html.matchAll(/<article\b[^>]*data-entry="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)].map(([,data,body])=>({...JSON.parse(decode(data)),href:body.match(/href="([^"]+)"/)[1],body}));
  assert.ok(cards.length>100,'The encyclopedia collection remains available');
  assert.ok(cards.every(card=>card.category!=='Personal'));
  const personalRoutes=personalCollectionRoutes(directory);
  for(const route of ['/stories/chapakala/','/stories/the-sketches-i-kept/','/stories/three-principles-while-falling-in-love/'])assert.ok(personalRoutes.includes(route),route);
  for(const route of personalRoutes){
   assert.ok(!cards.some(card=>card.href===route),`${route} stays out of Explore`);
   assert.match(readFileSync(`${directory}${route}index.html`,'utf8'),/<h1\b/,`${route} stays published`);
  }
  const topics=[...html.matchAll(/<a\b[^>]*data-topic="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map(([,topic,body])=>({topic:decode(topic),count:Number(body.match(/data-topic-count[^>]*>\((\d+)\)/)?.[1])}));
  assert.deepEqual(new Set(topics.map(({topic})=>topic)),new Set(['All',...cards.map(card=>card.category)]));
  for(const {topic,count} of topics)assert.equal(count,topic==='All'?cards.length:cards.filter(card=>card.category===topic).length,topic);
  const regionSelect=html.match(/<select\b[^>]*id="region"[^>]*>([\s\S]*?)<\/select>/)?.[1];assert.ok(regionSelect);
  const areas=[...regionSelect.matchAll(/<option\b[^>]*value="([^"]+)"/g)].map(([,value])=>decode(value));
  assert.deepEqual(areas,['All',...new Set(cards.flatMap(card=>card.regions))].sort((a,b)=>a==='All'?-1:b==='All'?1:a.localeCompare(b)));
  assert.match(html,new RegExp(`id="result-count"[^>]*>${cards.length} entries in this preview`));
  assert.match(html,/<noscript>[\s\S]*All entries are shown below/);
  const credits=html.match(/<details\b[^>]*class="[^"]*explore-credits[^>]*>([\s\S]*?)<\/details>/)?.[1];assert.ok(credits);
  const labels=new Set(cards.flatMap(card=>[...card.body.matchAll(/<img\b[^>]*alt="([^"]*)"/g)].map(([,alt])=>decode(alt))));
  // These Personal-only artwork descriptions must disappear from credits too.
  for(const alt of ['A sketch of two figures holding one another, with sweeping shaded lines across the paper.','A dark profile study with grey highlights, signed and dated 1993.']){assert.ok(!labels.has(alt));assert.ok(!decode(credits).includes(alt));}
  if(directory==='dist-coast')assert.match(readFileSync(`${directory}/index.html`,'utf8'),new RegExp(`Explore ${cards.length} stories &amp; guides`));
 });
}
