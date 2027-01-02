const reviewedArticleCount=JSON.parse(readFileSync('src/data/reviewed-culture.json','utf8')).length;
const independentFeaturePageCount=1+JSON.parse(readFileSync('../../kb/research/stories/independent-features/collection.json','utf8')).articles.length;
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync,statSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
const scope=JSON.parse(readFileSync('editions/coast.json','utf8'));
const dailyPages=(scope.daily_routes||[]).map(route=>route.slice(1)+'index.html');
const pioneers=JSON.parse(readFileSync('../../kb/research/pioneers/series.json','utf8'));
const standalonePages=new Set((scope.standalone_routes||[]).map(route=>route.slice(1)+(route.endsWith('/')?'index.html':'')));
const personalWorkPages=['entrepreneurs/index.html','stories/making-mana-aganare/index.html','stories/chapakala/index.html','stories/three-principles-while-falling-in-love/index.html','stories/the-sketches-i-kept/index.html','stories/bootstrap-bangalore-and-effectuation/index.html','stories/the-monkeys-in-the-mycalnet-family-album/index.html','stories/bou-has-places-to-go/index.html','stories/paying-contributors-kabita-live-toshali/index.html','stories/narmada-nilotpala-a-poet-in-her-own-right/index.html','personal-writing/index.html','stories/how-a-website-became-two-books/index.html'];
const additionalSeriesPages=['stories/odia-identity/index.html'];
const additionalCinemaPages=['cinema/odia-cinema-posters/index.html','books/odia-cinema-a-living-screen/index.html'];
const root=resolve('dist');
const files=readdirSync(root,{recursive:true}).filter(f=>statSync(join(root,f)).isFile());
const pages=files.filter(f=>f.endsWith('.html'));
const read=f=>readFileSync(join(root,f),'utf8');
test('all built local links, assets and fragment targets resolve',()=>{
  const details=JSON.parse(readFileSync('../../kb/research/destinations/details.json','utf8'));
  const voices=JSON.parse(readFileSync('../../kb/research/voices/collection.json','utf8'));
  assert.ok(pages.includes("stories/akhi-muthi-anukula/index.html"));
  assert.ok(pages.includes("stories/chitau-amavasya/index.html"));
  assert.ok(pages.includes("stories/gamha-purnima/index.html"));
  assert.ok(pages.includes("stories/puspuni/index.html"));
  assert.ok(pages.includes("stories/makar-sankranti/index.html"));
  assert.ok(pages.includes("stories/agira-purnima/index.html"));
  assert.ok(pages.includes("stories/dola-purnima/index.html"));
  assert.ok(pages.includes("stories/pana-sankranti/index.html"));
  assert.ok(pages.includes("stories/baisakha-brata/index.html"));
  assert.ok(pages.includes("stories/chandan-yatra/index.html"));
  assert.ok(pages.includes("stories/snana-purnima/index.html"));
  assert.ok(pages.includes("stories/ratha-yatra/index.html"));
  assert.ok(pages.includes("stories/bahuda-yatra/index.html"));
  assert.ok(pages.includes("stories/niladri-bije/index.html"));
  assert.ok(pages.includes("stories/garbhana-sankranti/index.html"));
  assert.ok(pages.includes("stories/nilagiri-stone-utensils/index.html"));
  assert.ok(pages.includes("stories/kula-and-the-work-of-winnowing/index.html"));
  assert.ok(pages.includes("stories/godabarish-mahapatra-and-niankhunta/index.html"));
  assert.ok(pages.includes("sounds-of-odisha/chakulia-panda/index.html"));
  assert.ok(pages.includes("knowledge/odisha-semiconductors/index.html"));
  assert.ok(pages.includes("knowledge/bhubaneswar-town-planning/index.html"));
  assert.ok(pages.includes("knowledge/chilika-restoration/index.html"));
  assert.ok(pages.includes("knowledge/bhubaneswar-jharsuguda-airport-growth/index.html"));
  assert.ok(pages.includes("knowledge/udayagiri-khandagiri-33-caves/index.html"));
  assert.ok(pages.includes("knowledge/odisha-forest-and-tree-cover/index.html"));
  assert.ok(pages.includes("knowledge/mayurbhanj-joined-odisha/index.html"));
  for (const page of dailyPages) assert.ok(pages.includes(page),page);
  assert.ok(pages.includes("knowledge/odisha-six-to-thirty-districts/index.html"));
  assert.ok(pages.includes("knowledge/rushikulya-two-nesting-waves/index.html"));
  assert.ok(pages.includes("knowledge/urban-odisha-census-2011/index.html"));
  assert.ok(pages.includes("knowledge/odisha-hockey-world-cup-two-cities/index.html"));
  assert.ok(pages.includes("knowledge/cuttack-tarakasi-gi-certificate/index.html"));
  assert.ok(pages.includes("knowledge/bhubaneswar-seven-assembly-seats/index.html"));
  assert.ok(pages.includes("knowledge/hirakud-dam-and-dykes/index.html"));
  assert.ok(pages.includes("knowledge/mayurbhanj-chhau-three-styles/index.html"));
  assert.ok(pages.includes("knowledge/bhitarkanika-ramsar-wetland/index.html"));
  assert.ok(pages.includes("knowledge/odisha-women-grama-panchayat-seats/index.html"));
  assert.ok(pages.includes("knowledge/konark-chariot-wheels/index.html"));
  assert.ok(pages.includes("knowledge/odisha-handloom-workforce/index.html"));
  assert.ok(pages.includes("knowledge/odisha-capital-budget/index.html"));
  assert.ok(pages.includes("knowledge/manikapatna-anchor/index.html"));
  assert.ok(pages.includes("knowledge/paradip-port-cargo/index.html"));
  for(const page of [...personalWorkPages,...additionalCinemaPages,...additionalSeriesPages])assert.ok(pages.includes(page),page);
  assert.ok(pages.includes("submit/index.html"));
  assert.equal(pages.length,1+additionalSeriesPages.length+additionalCinemaPages.length+1+JSON.parse(readFileSync('src/data/cuttack-chronicles.json','utf8')).pages.length+personalWorkPages.length+independentFeaturePageCount+1+pioneers.included_profiles.length+1+JSON.parse(readFileSync('src/data/cultural-book.json','utf8')).chapters.length+standalonePages.size+dailyPages.length+237+2+JSON.parse(readFileSync('src/data/dongariya.json','utf8')).length+2+JSON.parse(readFileSync('src/data/mirgan-kotpad-book.json','utf8')).chapters.length+JSON.parse(readFileSync('src/data/cinema.json','utf8')).articles.length+(JSON.parse(readFileSync('src/data/cinema.json','utf8')).book_source_profiles||[]).length+JSON.parse(readFileSync('src/data/cinema-companions.json','utf8')).articles.length+4+reviewedArticleCount+JSON.parse(readFileSync('../../kb/research/food/restaurants.json','utf8')).venues.length+JSON.parse(readFileSync('../../kb/records/pending-reading-room.json','utf8')).entries.length+JSON.parse(readFileSync('../../kb/research/references/data/osha-culture.json','utf8')).pages.length+JSON.parse(readFileSync('../../kb/research/destinations/flexible-visit-plans.json','utf8')).plans.length+JSON.parse(readFileSync('../../kb/research/culture/craft-stories.json','utf8')).pages.length+JSON.parse(readFileSync('../../kb/research/destinations/central-details.json','utf8')).records.length+details.records.length+JSON.parse(readFileSync('../../kb/research/destinations/northern-details.json','utf8')).records.length+JSON.parse(readFileSync('../../kb/research/food/collection.json','utf8')).pages.length+voices.pages.length+JSON.parse(readFileSync('../../kb/research/destinations/regions.json','utf8')).regions.length);
  for(const file of pages){
    const html=read(file);
    for(const [,raw] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
      if(!raw||raw.includes('${')||/^(https?:|mailto:|tel:|data:|\/\/)/.test(raw))continue;
      const url=new URL(raw.replaceAll('&amp;','&'),'https://preview.invalid/'+file);
      let path=decodeURIComponent(url.pathname).replace(/^\//,'');
      if(!path||path.endsWith('/'))path+='index.html';
      assert.ok(existsSync(join(root,path)),`${file}: missing ${path}`);
      if(url.hash&&path.endsWith('.html')){
        const id=decodeURIComponent(url.hash.slice(1));
        assert.ok(read(path).includes(`id="${id}"`),`${file}: missing fragment ${id}`);
      }
    }
  }
});
test('the preview exports only selected research and preserves citations and draft state',()=>{
  const notes=JSON.parse(readFileSync('src/data/selected.json','utf8'));
  assert.deepEqual(notes.map(x=>x.slug),['chilika','konark','kotpad','pakhala','boita-bandana']);
  for(const note of notes){
    const html=read('knowledge/'+note.slug+'/index.html');
    assert.match(html,['konark','chilika','kotpad'].includes(note.slug)?/By Ahimanikya Satapathy/:/Editorial draft/);
    assert.ok(note.text.length>40);
    if(note.slug==='kotpad'){const editorial=JSON.parse(readFileSync('../../kb/research/culture/kotpad-editorial.json'));for(const p of editorial.paragraphs)assert.ok(html.includes(p.text));assert.ok(html.includes(editorial.notes[0].url));assert.ok(html.includes('id="note-1"'));}
    for(const source of note.sources){assert.match(source.resource,/^https:\/\//);const url=note.slug==='chilika'?JSON.parse(readFileSync('../../kb/research/destinations/chilika-editorial.json')).sources.find(s=>s.id===source.id).url:source.resource;if(note.slug!=='kotpad')assert.ok(html.includes(url.replaceAll('&','&amp;'))||html.includes(url));}
  }
  assert.ok(!files.some(f=>/^(kb|registers|history|research)\//.test(f)&&f!=='history/index.html'));
  assert.ok(!files.includes('utkal.config.json'));
});
test('preview stays unindexed and ships no remote scripts or live submission endpoint',()=>{
  for(const file of pages){
    const html=read(file);
    assert.match(html,/<meta name="robots" content="noindex, nofollow"/);
    assert.ok(!/<script[^>]+src="https?:/.test(html),file);
    assert.ok(!/id="analytics-config"|firebaseio/.test(html),file);
  }
  assert.ok(!/<form\b/.test(read('contribute/index.html')));
  assert.match(read('robots.txt'),/Disallow: \//);
});
test('brand assets, original fonts and their licences are included',()=>{
  for(const path of ['assets/book-boat-v1.png','assets/coast-illustration-v1.png','fonts/NotoSerifOriya-Bold.ttf','fonts/NotoSansOriya-Bold.ttf','fonts/OFL.txt','fonts/OFL-NotoSansOriya.txt'])assert.ok(existsSync(join(root,path)),path);
  const html=read('brand-review/index.html');
  assert.ok(html.includes('ମାଙ୍କଡ଼ା ପଥର')&&html.includes('ପ୍ରୋଜେକ୍ଟ ଓଡ଼ିଶା'));
  assert.ok(!html.includes('Kankada'));
});

test('main website excludes the unpublished Store collection and links',()=>{
  assert.ok(!files.some(f=>/^(utkal-store|store|artwork)\//.test(f)));
  for(const file of pages) assert.ok(!/Utkal Store|utkal-store|localhost:4323|127\.0\.0\.1:4323/i.test(read(file)),file);
});

// A successful page build must also carry its shared design version and usable fonts.
test('every website page uses the same design system and retains font distribution licences',()=>{
 const pkg=JSON.parse(readFileSync('../design-system/package.json','utf8'));
 for(const file of pages.filter(f=>f!=="downloads/heritage-walks/odisha-heritage-walks.html"&&!standalonePages.has(f)))assert.ok(read(file).includes(`name="utkal-design-system" content="${pkg.version}"`),file);
 for(const file of [...standalonePages].filter(file=>file.startsWith('characters/')))assert.ok(read(file).includes('href="/characters/assets/typography.css"'),file);
 assert.match(read('characters/assets/typography.css'),/font-family:var\(--character-type\)!important/);
 assert.ok(read('characters/assets/fonts/baloo-bhaina-2-OFL.txt').includes('SIL OPEN FONT LICENSE'));
 for(const name of ['CormorantGaramond-OFL.txt','SourceSerif4-OFL.txt','NotoSerifOriya-OFL.txt'])assert.equal(read('fonts/utkal/'+name),readFileSync('../design-system/fonts/'+name,'utf8'));
 const cssFiles=files.filter(f=>f.endsWith('.css'));
 let fonts=0;
 for(const file of cssFiles)for(const [,url] of read(file).matchAll(/url\(["']?([^\)"']+)["']?\)/g)){
  if(!/\.(ttf|woff2)$/.test(url))continue;
  const target=url.startsWith('/')?join(root,url.slice(1)):resolve(root,dirname(file),url);
  assert.ok(existsSync(target),file+': missing font '+url);fonts++;
 }
 assert.ok(fonts>=5,'local display, reading and Odia fonts are delivered');
});

test('Puspuni joins the harvest series and links readers back to the first rice and grain measure',()=>{
  const series=read('stories/the-year-that-feeds-us/index.html');
  const story=read('stories/puspuni/index.html');
  assert.ok(series.includes('href="/stories/puspuni/"'));
  for(const route of ['/stories/the-year-that-feeds-us/','/culture/osha/nuakhai/','/culture/osha/manabasa-gurubara/']){
    assert.ok(story.includes('href="'+route+'"'),route);
  }
});

test('Makar Sankranti joins the harvest series and links readers back to Nuakhai and Puspuni',()=>{
  const series=read('stories/the-year-that-feeds-us/index.html');
  const story=read('stories/makar-sankranti/index.html');
  assert.ok(series.includes('href="/stories/makar-sankranti/"'));
  for(const route of ['/stories/the-year-that-feeds-us/','/culture/osha/nuakhai/','/stories/puspuni/']){
    assert.ok(story.includes('href="'+route+'"'),route);
  }
});

test('Agira Purnima joins the harvest series and links readers back to Nuakhai and Makar Sankranti',()=>{
  const series=read('stories/the-year-that-feeds-us/index.html');
  const story=read('stories/agira-purnima/index.html');
  assert.ok(series.includes('href="/stories/agira-purnima/"'));
  for(const route of ['/stories/the-year-that-feeds-us/','/culture/osha/nuakhai/','/stories/makar-sankranti/']){
    assert.ok(story.includes('href="'+route+'"'),route);
  }
});

test('Dola Purnima joins the harvest series and links readers back to Nuakhai and Agira Purnima',()=>{
  const series=read('stories/the-year-that-feeds-us/index.html');
  const story=read('stories/dola-purnima/index.html');
  assert.ok(series.includes('href="/stories/dola-purnima/"'));
  for(const route of ['/stories/the-year-that-feeds-us/','/culture/osha/nuakhai/','/stories/agira-purnima/']){
    assert.ok(story.includes('href="'+route+'"'),route);
  }
});

test('Pana Sankranti joins the harvest series and links readers back to Nuakhai and Dola Purnima',()=>{
  const series=read('stories/the-year-that-feeds-us/index.html');
  const story=read('stories/pana-sankranti/index.html');
  assert.ok(series.includes('href="/stories/pana-sankranti/"'));
  for(const route of ['/stories/the-year-that-feeds-us/','/culture/osha/nuakhai/','/stories/dola-purnima/']){
    assert.ok(story.includes('href="'+route+'"'),route);
  }
});

test('Baisakha series story and Osha profile lead readers between both accounts',()=>{
 const series='stories/the-year-that-feeds-us/index.html';
 const story='stories/baisakha-brata/index.html';
 const profile='culture/osha/baisakha-brata/index.html';
 for (const source of [series,profile]) assert.ok(read(source).includes('href="/stories/baisakha-brata/"'));
 for (const route of ['/culture/osha/baisakha-brata/','/stories/pana-sankranti/','/stories/the-year-that-feeds-us/']) assert.ok(read(story).includes('href="'+route+'"'),route);
});

test('Chandan Yatra connects with the summer vow and first sowing',()=>{
 const story=read('stories/chandan-yatra/index.html');
 for (const route of ['/stories/baisakha-brata/','/stories/akhi-muthi-anukula/','/stories/the-year-that-feeds-us/']) assert.ok(story.includes('href="'+route+'"'),route);
 for (const slug of ['the-year-that-feeds-us','baisakha-brata']) assert.ok(read('stories/'+slug+'/index.html').includes('href="/stories/chandan-yatra/"'));
});

test('Snana Purnima connects with Chandan Yatra and the summer vow',()=>{
 const story=read('stories/snana-purnima/index.html');
 for (const route of ['/stories/chandan-yatra/','/stories/baisakha-brata/','/stories/the-year-that-feeds-us/']) assert.ok(story.includes('href="'+route+'"'),route);
 for (const slug of ['the-year-that-feeds-us','chandan-yatra']) assert.ok(read('stories/'+slug+'/index.html').includes('href="/stories/snana-purnima/"'));
});

test('Ratha Yatra connects with Snana Purnima and Chandan Yatra',()=>{
 const story=read('stories/ratha-yatra/index.html');
 for (const route of ['/stories/snana-purnima/','/stories/chandan-yatra/','/stories/the-year-that-feeds-us/']) assert.ok(story.includes('href="'+route+'"'),route);
 for (const slug of ['the-year-that-feeds-us','snana-purnima']) assert.ok(read('stories/'+slug+'/index.html').includes('href="/stories/ratha-yatra/"'));
});

test('Bahuda Yatra connects with Ratha Yatra and Snana Purnima',()=>{
 const story=read('stories/bahuda-yatra/index.html');
 for (const route of ['/stories/ratha-yatra/','/stories/snana-purnima/','/stories/the-year-that-feeds-us/']) assert.ok(story.includes('href="'+route+'"'),route);
 for (const slug of ['the-year-that-feeds-us','ratha-yatra']) assert.ok(read('stories/'+slug+'/index.html').includes('href="/stories/bahuda-yatra/"'));
});

test('Niladri Bije links the temple entry to the return and outward journeys',()=>{
 const story=read('stories/niladri-bije/index.html');
 for (const route of ['/stories/bahuda-yatra/','/stories/ratha-yatra/','/stories/the-year-that-feeds-us/']) assert.ok(story.includes('href="'+route+'"'),route);
 for (const slug of ['the-year-that-feeds-us','bahuda-yatra']) assert.ok(read('stories/'+slug+'/index.html').includes('href="/stories/niladri-bije/"'));
});
