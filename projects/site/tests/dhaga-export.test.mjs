import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,readdirSync} from 'node:fs';
const root=process.env.DHAGA_TEST_ROOT||'dist';
const data=JSON.parse(readFileSync('../odia-dhaga/collection.json'));
const read=p=>readFileSync(root+'/dhaga/'+p,'utf8');
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#x27;');
test('public Dhaga export preserves every accepted entry and explanations without research panels',()=>{
 assert.equal(readdirSync(root+'/dhaga/sayings').length,data.entries.length);
 for(const e of data.entries){const h=read('sayings/'+e.id.toLowerCase()+'.html');assert.equal((h.match(/class="browse"/g)||[]).length,1,e.id);assert.ok(h.includes('href="#browse-top-'+e.id+'"'));assert.equal((h.match(new RegExp('id="browse-top-'+e.id+'"','g'))||[]).length,1);if(e.id!=='POD-DHAGA-001')assert.equal((h.match(/rel="prev"/g)||[]).length,2);if(e.id!==data.entries.at(-1).id)assert.equal((h.match(/rel="next"/g)||[]).length,2);assert.ok(h.includes(esc(e.odia)),e.id);assert.ok(h.includes(esc(e.explanation)),e.id);assert.ok(h.includes('noindex'));assert.ok(!h.includes('/dhaga/sources.html'));assert.doesNotMatch(h,/Sources &amp; rights|id="sources"/);assert.doesNotMatch(h,/href="[^\"]*(?:README|source127|evidence\/)/);assert.doesNotMatch(h,/Textual notes|Origins and uncertainty|class="witnesses"/);}

 const nav=read('sayings/pod-dhaga-048.html');assert.equal((nav.match(/class="browse"/g)||[]).length,1);assert.match(nav,/href="#browse-top-POD-DHAGA-048">Browse Dhaga ↑/);assert.equal((nav.match(/rel="next"/g)||[]).length,2);
 const all=readdirSync(root+'/dhaga');assert.ok(!all.includes('collection.json'));assert.ok(!all.includes('evidence'));assert.ok(!all.includes('source127.html'));
});
test('each exported Odia saying is followed by its own Romanised reading on both surfaces',()=>{
 const cards=new Map([...read('index.html').matchAll(/<article class="index-row" id="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)].map(([,id,body])=>[id,body]));
 assert.equal(cards.size,data.entries.length);
 const lines=s=>esc(s).replaceAll('\n','<br>');
 for(const e of data.entries){
  assert.ok(e.transliteration?.trim(),e.id);
  const line='<p class="transliteration" lang="or-Latn" dir="ltr">'+lines(e.transliteration)+'</p>';
  for(const [tag,body] of [['h3',cards.get(e.id)],['h2',read('sayings/'+e.id.toLowerCase()+'.html')]]){
   assert.ok(body?.includes('<'+tag+' lang="or">'+lines(e.odia)+'</'+tag+'>'+line),e.id+' '+tag);
  }
 }
});
test('Dhaga exports ship the original Chapakala 20 font and licence with the Odia fallback',()=>{
 const licence='/dhaga/assets/Chapakala20-OFL.txt';
 const edition=JSON.parse(readFileSync('editions/coast.json'));
 assert.ok(edition.downloads.includes(licence));
 assert.ok(JSON.parse(readFileSync('.astro/dhaga-export.json')).downloads.includes(licence));
 for(const name of ['Chapakala20-Regular.otf','Chapakala20-OFL.txt','NotoSerifOriya-Variable.woff2']){
  assert.deepEqual(readFileSync(root+'/dhaga/assets/'+name),readFileSync('../odia-dhaga/assets/'+name),name);
 }
 assert.match(read('index.html'),/href="(?:\/dhaga\/)?assets\/Chapakala20-OFL\.txt"/);
 for(const path of ['index.html', 'sayings/pod-dhaga-001.html']){
  assert.match(read(path),/href="\/dhaga\/assets\/Chapakala20-Regular\.otf" as="font" type="font\/otf" crossorigin>/);
 }
});
test('book navigation uses lowercase reading URLs and retains source rights',()=>{
 assert.match(read('reader.html'),/id\.toLowerCase\(\)/);const delivery=JSON.parse(readFileSync('../odia-dhaga/pdf-delivery.json'));assert.ok(!read('index.html').includes('/archive/'+delivery.asset_name));assert.match(read('index.html'),/aria-label="Read the collection"/);assert.doesNotMatch(read('index.html'),/raw\.githubusercontent\.com\/ahimanikya\/project-odisha\/221fb5b/);assert.ok(!readdirSync(root+'/dhaga').includes('sources.html'));assert.ok(readFileSync(root+'/dhaga/assets/NotoSerifOriya-OFL.txt').length>0);assert.match(read('index.html'),/lang="or"/);assert.match(read('index.html'),/Skip to search and Dhaga/);assert.match(read('index.html'),/href="#browse-controls"/);assert.match(read('index.html'),/id="browse-controls"/);
});

test('colour cover and exact book metadata match the illustrated edition',()=>{
 const packing=JSON.parse(readFileSync('../odia-dhaga/packing-report.json'));
 const exported=JSON.parse(readFileSync('.astro/dhaga-export.json'));
 assert.ok(exported.bytes<=110_000_000,'Complete public export must remain within110MB');
 assert.equal(exported.pdf_sha256,packing.pdf.sha256);assert.equal(exported.entries,data.entries.length);
 const h=read('index.html');
 const cover=data.cover.src.replace(/\.[^.]+$/,'.webp');
 assert.ok(h.includes('class="book-cover" src="'+cover+'"'));
 const coverTag=h.match(/<img class="book-cover"[^>]+>/)?.[0];assert.ok(coverTag);assert.doesNotMatch(coverTag,/loading="lazy"/);
 assert.match(coverTag,/width="[1-9][0-9]*"/);assert.match(coverTag,/height="[1-9][0-9]*"/);
 assert.doesNotMatch(h,/Download (?:PDF book|book)|Read or download|download the complete book/);
 assert.ok(h.includes('og:image" content="https://projectodisha.org/dhaga/'+cover));
 for(const section of data.book_intro?.sections||[])for(const paragraph of section.paragraphs){assert.ok(h.includes(esc(paragraph.odia)));assert.ok(h.includes(esc(paragraph.english)));assert.doesNotMatch(h,/intro-source-|Notes to the introduction|<sup>/);}
});


test('public source credits retain exact revisions and distinct quotation rights without research logs',async()=>{
 const {publicSourceCredit}=await import('../tools/export-dhaga.mjs');
 const wiki=data.sources.find(s=>s.url?.includes('oldid='));const credit=publicSourceCredit(wiki);
 assert.ok(credit.includes(new URL(wiki.url).searchParams.get('oldid')));assert.ok(credit.includes('creativecommons.org/licenses/by-sa/4.0/'));assert.ok(credit.includes(esc(wiki.title)));assert.ok(!credit.includes(esc(wiki.access)));
 const scert=data.sources.find(s=>s.id.includes('scert'));assert.match(publicSourceCredit(scert),/2024, p.139/);assert.match(publicSourceCredit(scert),/not openly licensed/);
});
test('all public book pages use shared chrome with one main, preserved controls and no build endpoint',()=>{
 const paths=['index.html','reader.html',...data.entries.map(e=>'sayings/'+e.id.toLowerCase()+'.html')];
 for(const path of paths){const h=read(path);assert.equal((h.match(/data-dhaga-header/g)||[]).length,1,path);assert.equal((h.match(/data-dhaga-footer/g)||[]).length,1,path);assert.equal((h.match(/<main\b/g)||[]).length,1,path);assert.match(h,/class="mobile-navigation"/);assert.match(h,/aria-label="About Project Odisha"/);assert.match(h,/aria-label="Website help"/);assert.match(h,/data-page-share/);assert.match(h,/site-chrome.css/);assert.doesNotMatch(h,/__DHAGA_PATH__|internal\/dhaga-chrome/);const ids=[...h.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size,path);}
 assert.throws(()=>readFileSync(root+'/internal/dhaga-chrome/index.html'));
});

test('new dictionary readings retain full bilingual explanations and context-only source qualifications',()=>{
 for(const e of data.entries.filter(e=>Number(e.id.slice(-3))>=202)){
  const h=read('sayings/'+e.id.toLowerCase()+'.html');
  for(const key of ['literal_meaning','explanation','meaning_odia','usage_example','cultural_context'])assert.ok((key==='narrative_credit'?h.replace(/<[^>]*>/g,''):h).includes(esc(e[key])),e.id+': '+key);
 }
 const entry=data.entries.find(e=>e.id==='POD-DHAGA-202');
 const context=entry.witnesses.find(w=>w.source_id==='dhaga-rudrakshya-meal-context');
 assert.ok(context&&!context.wording,'Literary context must not become a proverb attestation');
 const h=read('sayings/pod-dhaga-202.html');assert.ok(context.note);
 assert.ok(data.sources.find(s=>s.id===context.source_id).url);
});

test('flower reading preserves separate corrected print and digital witnesses',()=>{
 const entry=data.entries.find(e=>e.id==='POD-DHAGA-214');
 const digital=entry.witnesses.find(w=>w.source_id==='dhaga-wiktionary-67652');
 const print=entry.witnesses.find(w=>w.source_id==='dhaga-praharaj-jahniphula-2941');
 assert.notEqual(digital.wording,print.wording);assert.equal(entry.odia,print.wording);
 const h=read('sayings/pod-dhaga-214.html');
 for(const witness of [digital,print]){assert.ok(witness.wording);assert.ok(witness.note);}
 assert.ok(h.includes(esc(entry.odia)));
 assert.ok(entry.witnesses.some(w=>/same dictionary lineage/i.test(w.note||'')));
});


test('hot-rice lexical context stays visible without becoming a second saying witness',()=>{
 const entry=data.entries.find(e=>e.id==='POD-DHAGA-217');
 const context=entry.witnesses.find(w=>w.source_id==='dhaga-wiktionary-221175');
 assert.ok(context&&!Object.hasOwn(context,'wording'));
 const main=entry.witnesses.find(w=>w.source_id==='dhaga-wiktionary-57051');
 assert.equal(main.wording,entry.odia);
 const h=read('sayings/pod-dhaga-217.html');
 assert.ok(context.note);assert.ok(context.locator);
 assert.match(context.note,/Lexical context only/);
 const source=data.sources.find(s=>s.id===context.source_id);
 assert.ok(source.url);
});


test('plant context stays lexical and the print-corrected variant preserves its digital reading internally',()=>{
 const entry=data.entries.find(e=>e.id==='POD-DHAGA-220');
 const context=entry.witnesses.find(w=>w.source_id==='dhaga-wiktionary-199211');
 assert.ok(context&&!Object.hasOwn(context,'wording'));
 const h=read('sayings/pod-dhaga-220.html');
 assert.ok(context.note);assert.ok(context.locator);
 assert.match(context.note,/Lexical context only/);
 const source=data.sources.find(s=>s.id===context.source_id);
 assert.ok(source.url);
 const variant=data.entries.find(e=>e.id==='POD-DHAGA-222').variants.find(v=>v.source_id==='dhaga-wiktionary-88757');
 assert.ok(variant&&variant.normalized_odia===null);
 const last=read('sayings/pod-dhaga-222.html');
 assert.equal(variant.odia,'ଅଳଙ୍କାର ମଧ୍ୟେ ନାକରେ ନିମକାଠି ଥାନେ');
 assert.ok(last.includes(esc(variant.odia)));
 assert.match(variant.note,/digital transcription was ନୀକରେ ନିମ୍ୱକାଠି/);
 assert.ok(!last.includes('ନୀକରେ'),'Superseded digital reading stays in internal provenance');
});


test('227 lexical notes and thematic comparison retain their distinct source roles',()=>{
 for(const [id,sourceId] of [['223','dhaga-wiktionary-8859'],['226','dhaga-wiktionary-199397']]){
  const entry=data.entries.find(e=>e.id===`POD-DHAGA-${id}`),context=entry.witnesses.find(w=>w.source_id===sourceId);
  assert.ok(context&&!Object.hasOwn(context,'wording'));
  const h=read(`sayings/pod-dhaga-${id}.html`);
  for(const text of [context.note,context.locator])assert.ok(text);
  const source=data.sources.find(s=>s.id===sourceId);assert.ok(source.url);
 }
 const related=data.entries.find(e=>e.id==='POD-DHAGA-176').variants.find(v=>v.source_id==='dhaga-wiktionary-166545');
 assert.ok(related);const h=read('sayings/pod-dhaga-176.html');
 assert.ok(h.includes(esc(related.odia).replaceAll('\n','<br>'))&&h.includes(esc(related.note)));
 assert.match(related.note,/Editorial comparison only/);
});


test('244 shared dictionary source retains lexical228 and primary241 roles',()=>{
 const sid='dhaga-wiktionary-169883';
 assert.equal(data.sources.filter(s=>s.id===sid).length,1);
 const context=data.entries.find(e=>e.id==='POD-DHAGA-228').witnesses.find(w=>w.source_id===sid);
 assert.ok(context);assert.equal(context.wording,undefined);assert.match(context.note,/Lexical context only/);
 const h=read('sayings/pod-dhaga-228.html');assert.ok(context.note);assert.ok(context.locator);
 const primary=data.entries.find(e=>e.id==='POD-DHAGA-241').witnesses.find(w=>w.source_id===sid);assert.ok(primary.wording);
 const full=read('sayings/pod-dhaga-241.html');assert.ok(full.includes(esc(primary.wording)));assert.ok(primary.locator);
});

test('245 edition keeps009 medicine narrative and hunger parallel with lexical-only context',()=>{
 const entry=data.entries.find(e=>e.id==='POD-DHAGA-009');
 const h=read('sayings/pod-dhaga-009.html');
 assert.equal(entry.odia,'ଓଷଦ ରାଗରେ ତାଟିଆ କାମୁଡିବା');
 assert.ok(h.includes(esc(entry.explanation)));
 const parallel=entry.variants.find(v=>v.source_id==='dhaga-wiktionary-119031');
 assert.equal(parallel.relation,'related_image_parallel');assert.ok(h.includes(esc(parallel.odia).replaceAll('\n','<br>')));assert.ok(h.includes('Hunger is the explicit trigger here'));
 const context=entry.witnesses.find(w=>w.source_id==='dhaga-wiktionary-74876');
 assert.equal(context.wording,undefined);assert.ok(context.note);assert.ok(data.sources.find(s=>s.id===context.source_id).url);
 const added=data.entries.find(e=>e.id==='POD-DHAGA-245');assert.equal(added.odia,'ଯତ୍ନ କଲେ ରତ୍ନ ମିଳେ');
 assert.ok(read('sayings/pod-dhaga-245.html').includes(esc(added.explanation)));
});


test('249 edition retains exact new prose and248 lexical-only source role',()=>{
 for(const id of ['246','247','248','249']){const e=data.entries.find(e=>e.id==='POD-DHAGA-'+id);assert.ok(e);const h=read('sayings/pod-dhaga-'+id+'.html');assert.ok(h.includes(esc(e.explanation)));assert.ok(h.includes(esc(e.meaning_odia)));assert.ok(h.includes(esc(e.graphic.caption)));}
 const e=data.entries.find(e=>e.id==='POD-DHAGA-248'),w=e.witnesses.filter(w=>w.source_id==='dhaga-wiktionary-216767');assert.equal(w.length,1);assert.ok(!('wording' in w[0]));assert.match(w[0].note,/Lexical context only/);const h=read('sayings/pod-dhaga-248.html');assert.ok(w[0].note);assert.ok(data.sources.find(s=>s.id===w[0].source_id).url.includes('oldid=216767'));
});


test('251 edition visibly retains both lexical-only notes and exact critical commentary',()=>{
 for(const [id,sid] of [['250','212713'],['251','227729']]){
  const e=data.entries.find(e=>e.id==='POD-DHAGA-'+id),h=read('sayings/pod-dhaga-'+id+'.html');
  const notes=e.witnesses.filter(w=>w.source_id==='dhaga-wiktionary-'+sid);
  assert.equal(notes.length,1);assert.ok(!('wording' in notes[0]));assert.match(notes[0].note,/Lexical context only/);
  assert.ok(notes[0].note);assert.ok(data.sources.find(s=>s.id===notes[0].source_id).url.includes('oldid='+sid));
  for(const field of ['explanation','meaning_odia','cultural_context'])assert.ok(h.includes(esc(e[field])),id+': '+field);
  assert.ok(h.includes(esc(e.graphic.caption)));
 }
});


test('299 lexical context and related variant retain exact source roles',()=>{
 const e=data.entries.find(e=>e.id==='POD-DHAGA-256'),w=e.witnesses.find(w=>w.source_id==='dhaga-wiktionary-220334');assert.ok(w&&!Object.hasOwn(w,'wording'));const h=read('sayings/pod-dhaga-256.html');assert.ok(w.note);assert.ok(w.locator);
 const v=data.entries.find(e=>e.id==='POD-DHAGA-260').variants[0];assert.ok(v.odia);assert.ok(read('sayings/pod-dhaga-260.html').includes(esc(v.odia).replaceAll('\n','<br>')));assert.ok(read('sayings/pod-dhaga-260.html').includes(esc(v.note)));
});

test('library cards use optimized shared artwork, full bilingual text and native reading links',()=>{
 const h=read('index.html');
 const cards=[...h.matchAll(/<article class="index-row" id="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)];
 assert.equal(cards.length,data.entries.length);
 for(const [_,id,card] of cards){
  const e=data.entries.find(e=>e.id===id);assert.ok(e);
  for(const key of ['odia_summary','english_summary'])assert.ok(card.includes(esc(e[key])),id+': '+key);
  assert.ok(card.includes(esc(e.odia).replaceAll('\n','<br>')),id+': full original');
  assert.ok(card.includes('/dhaga/sayings/'+id.toLowerCase()+'.html'));
  const images=[...card.matchAll(/<img [^>]*src="([^"]+)"[^>]*>/g)];
  assert.equal(images.length,e.graphic?1:0,id+': optional art');
  if(e.graphic){const expected=e.graphic.src.replace(/\.[^.]+$/,'.webp');assert.equal(images[0][1],expected);assert.match(images[0][0],/loading="lazy"/);assert.ok(readFileSync(root+'/dhaga/'+expected).length>0);}
 }
 assert.doesNotMatch(h,/src="assets\/cards\/|src="assets\/[^\"]+\.png"/);
});

test('card packaging refuses missing, duplicated or heavy original references before export',async()=>{
 const {validateCardImages}=await import('../tools/export-dhaga.mjs');
 const entries=[{id:'POD-DHAGA-001',graphic:{src:'assets/one.png'}},{id:'POD-DHAGA-302',graphic:null}];
 const good='<img class="card-art" src="assets/cards/pod-dhaga-001.webp" loading="lazy">';
 assert.deepEqual(validateCardImages(entries,good),['assets/cards/pod-dhaga-001.webp']);
 for(const bad of ['',good+good,good.replace('assets/cards/pod-dhaga-001.webp','assets/one.png'),good+'<img class="card-art" src="assets/cards/pod-dhaga-302.webp">'])assert.throws(()=>validateCardImages(entries,bad),/optimized thumbnail/);
});

test('unhosted document source is escaped and has no invented hyperlink',async()=>{
 const {publicSourceCredit}=await import('../tools/export-dhaga.mjs');
 const rendered=publicSourceCredit({kind:'document',title:'Uploaded <work>',rights:'Unknown & retained'});
 assert.match(rendered,/<cite>Uploaded &lt;work&gt;<\/cite>/);
 assert.match(rendered,/not publicly hosted/);assert.doesNotMatch(rendered,/href=/);
});

test('public witness notes retain inspection limits without internal reviewer attribution',()=>{
 const h=read('sayings/pod-dhaga-001.html');
 assert.doesNotMatch(h,/The scan was visually inspected\./);
 assert.doesNotMatch(h,/Anvesha and Disha visually inspected/);
});


test('reader cleanup keeps all variants and removes source navigation and introduction references',()=>{
 assert.ok(!readdirSync(root+'/dhaga').includes('sources.html'));
 for(const e of data.entries){
  const h=read('sayings/'+e.id.toLowerCase()+'.html');
  for(const v of e.variants||[]){assert.ok(h.includes(esc(v.odia).replaceAll('\n','<br>')),e.id);}
  assert.doesNotMatch(h,/Textual notes|Origins and uncertainty|class="witnesses"/);
  assert.doesNotMatch(h,/Sources &amp; rights|href="#sources"|href="#source-/);
 }
 const intro=read('index.html');assert.doesNotMatch(intro,/Notes to the introduction|intro-source-|<sup>/);
});
