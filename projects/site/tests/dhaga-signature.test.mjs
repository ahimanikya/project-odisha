import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dhagaSignatureManifest,signatureAssets,publicDhagaText} from '../tools/dhaga-signature.mjs';
import {publicSourceCredit} from '../tools/export-dhaga.mjs';
import {productionLabels} from '../tools/check-public-disclosures.mjs';
const data=JSON.parse(readFileSync('../odia-dhaga/collection.json'));
const manifest=dhagaSignatureManifest(data,'Author biography',publicSourceCredit);
const esc=s=>publicDhagaText(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll('\n','<br>');
test('signature edition derives all saying links and qualified notes from canonical records',()=>{
 assert.equal(manifest.entries.length,data.entries.length);
 data.entries.forEach((entry,i)=>{
  const output=manifest.entries[i];
  assert.equal(output.id,entry.id);assert.equal(output.odia,entry.odia);assert.equal(output.transliteration,entry.transliteration);
  assert.equal(output.route,'/dhaga/sayings/'+entry.id.toLowerCase()+'.html');
  for(const field of ['origin_note','rights_note','attribution_lead','normalization_note'])if(entry[field])assert.ok(output.notesHTML.includes(esc(entry[field])),entry.id+' '+field);
  for(const w of entry.witnesses)for(const field of ['locator','wording','note','source_label','source_explanation','supplied_gloss_odia'])if(w[field])assert.ok(output.notesHTML.includes(esc(w[field])),entry.id+' '+field);
  for(const v of entry.variants)assert.ok(output.notesHTML.includes(esc(v.odia)),entry.id+' variant');
  assert.doesNotMatch(output.notesHTML,/\[object Object\]|href="(?:evidence|file:)/);
  assert.deepEqual(productionLabels(output.notesHTML),[],entry.id);
 });
 assert.ok(manifest.entries[30].notesHTML.includes('ଦରପଡ଼ା → ଦରପୋଡ଼ା'));
 assert.ok(manifest.entries[109].notesHTML.includes(esc(data.entries[109].editorial_lemma.status)));
});
test('signature manifest retains bilingual introduction and safe serialization with retained cover resource',()=>{
 for(const section of data.book_intro.sections)for(const p of section.paragraphs)for(const lang of ['odia','english'])assert.ok(manifest.introHTML.includes(esc(p[lang])));
 const html=signatureAssets(manifest);
 for(const panel of ['back','spine']){
  const resource=panel==='back'?manifest.backCover:manifest.spine;
  assert.equal(resource.src,'/dhaga/assets/signature-'+panel+'.webp');
  assert.ok(html.includes('rel="prefetch" as="image" href="'+resource.src+'"'));
 }
 assert.match(html,/rel="preload" as="image" href="\/dhaga\/assets\/signature-cover.webp"/);
 const json=html.match(/type="application\/json">([\s\S]*?)<\/script>/)[1];
 assert.deepEqual(JSON.parse(json),manifest);assert.ok(!json.includes('<'));
});
test('the exported book has static fallback anchors and no PDF controls',()=>{
 const h=readFileSync('dist/dhaga/index.html','utf8');
 for(const [panel,source] of [['cover',''],['back','-back'],['spine','-spine']])assert.deepEqual(readFileSync('dist/dhaga/assets/signature-'+panel+'.webp'),readFileSync('tools/lp-words-we-carry'+source+'.webp'));
 assert.match(h,/id="book-cover"/);assert.match(h,/id="book-contents"/);
 assert.match(h,/id="dhaga-signature-manifest"/);
 for(const route of ['index.html','reader.html',...data.entries.map(e=>'sayings/'+e.id.toLowerCase()+'.html')])assert.doesNotMatch(readFileSync('dist/dhaga/'+route,'utf8'),/Preview edition|articles await editorial review|AI reviewer|proofreading remains pending|explanation and variant review pending/,route);
 assert.doesNotMatch(h,/<a[^>]*href="[^"]*\.pdf/);
 const forms=readFileSync('src/components/DhagaInvitation.astro','utf8');
 assert.match(forms,/Words We Carry — ଓଡ଼ିଆ ଢଗଢମାଳି/);
 assert.match(forms,/data-dhaga-invitation/);assert.doesNotMatch(forms,/Cuttack Chronicles|cultureTitle/);
});

test('public wording preserves source uncertainty without production-status labels',()=>{
 for(const n of [47,48,49]){
  assert.match(manifest.entries[n].notesHTML,/not independently established traditional meanings/);
  assert.match(manifest.entries[n].notesHTML,/does not establish a first author/);
  assert.doesNotMatch(manifest.entries[n].notesHTML,/AI reviewer|proofreading remains pending/);
 }
 assert.match(manifest.entries[48].notesHTML,/relationship to other variants are not established/);
 assert.match(data.entries[47].origin_note,/human Odia proofreading remains pending/);
});


test('paired reading typography keeps Cuttack English order and script-limited Odia fallbacks',()=>{
 const css=readFileSync('src/scripts/dhaga/reading-typography.css','utf8');
 assert.match(css,/DhagaChapakala,Baskerville,'Palatino Linotype','Book Antiqua',Palatino,Georgia,DhagaOdia,DhagaSourceFallback,serif/);
 assert.match(css,/unicode-range:U\+0B00-0B7F,U\+0964-0965,U\+200C-200D/);
 assert.match(css,/unicode-range:U\+0080-10FFFF/);
 for(const name of ['body','display','odia'])assert.ok(css.includes('--press-'+name+':var(--dhaga-book-face)'));
 assert.match(css,/#page-top\[data-dhaga-reading\]>:is\(header,main,footer\)/);
 assert.doesNotMatch(css,/src:[^;]*(?:Baskerville|Palatino|BookAntiqua|Georgia)/i);
 const reader=readFileSync('src/scripts/dhaga/signature-reader.css','utf8');
 assert.ok(reader.includes('var(--dhaga-book-face)'));
 assert.doesNotMatch(reader,/DhagaSerif|font-family:DhagaChapakala/);
});
test('every exported reading route retains paired typography and accurate credits without changing offline text',()=>{
 for(const route of ['index.html','reader.html',...data.entries.map(e=>'sayings/'+e.id.toLowerCase()+'.html')]){
  const html=readFileSync('dist/dhaga/'+route,'utf8');
  assert.match(html,/<body id="page-top" data-dhaga-reading/,route);
  assert.match(html,/<link rel="stylesheet" href="\/dhaga\/assets\/reading-typography.css">/,route);
  assert.match(html,/English: Baskerville and system serif fallbacks/,route);
  assert.doesNotMatch(html,/Offline typefaces:/,route);
  for(const font of ['Chapakala20','NotoSerifOriya','SourceSerif4'])assert.ok(html.includes('/dhaga/assets/'+font+'-OFL.txt'),route+' '+font);
 }
 assert.deepEqual(readFileSync('dist/dhaga/assets/reading-typography.css'),readFileSync('src/scripts/dhaga/reading-typography.css'));
 assert.match(readFileSync('../odia-dhaga/sayings/POD-DHAGA-001.html','utf8'),/Offline typefaces: Noto Serif Oriya and Source Serif 4/);
});
