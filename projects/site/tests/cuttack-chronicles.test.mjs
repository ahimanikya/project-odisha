import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const book=JSON.parse(read('src/data/cuttack-chronicles.json'));
const scope=JSON.parse(read('editions/coast.json'));
const route=p=>book.route+p.slug+'/';
test('Cuttack retains thirteen narrative sections and all 446 uniquely numbered notes',()=>{
 assert.equal(book.chapters.length,13);
 const notes=book.pages.flatMap(p=>[...p.html.matchAll(/class="source-note" id="note-(\d+)"/g)].map(m=>Number(m[1])));
 assert.equal(notes.length,446);assert.equal(new Set(notes).size,446);
 assert.deepEqual(notes.sort((a,b)=>a-b),Array.from({length:446},(_,i)=>i+1));
 assert.ok(scope.routes.includes(book.route));
 for(const p of book.pages){assert.ok(scope.routes.includes(route(p)));assert.doesNotMatch(p.html,/href="\/(?:read|maps\.html|references\.html)|chatgpt\.site|Private review edition/i);}
});
test('all migrated internal links resolve within the book and map assets',()=>{
 const ids=new Map(book.pages.map(p=>[route(p),new Set([...p.html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]))]));
 for(const p of book.pages)for(const m of p.html.matchAll(/(?:href|src)="([^"]+)"/g)){
  const u=m[1];if(/^https?:/.test(u))continue;
  const [path,fragment]=u.split('#');const target=path||route(p);
  if(target.startsWith('/assets/cuttack-chronicles/')){assert.ok(existsSync('public'+target),u);continue;}
  if(target===book.route)continue;
  assert.ok(ids.has(target),u);if(fragment)assert.ok(ids.get(target).has(fragment),u);
 }
});
test('native reader emits complete chapter text and notes inside Project Odisha Shell',{skip:!existsSync('dist'+book.route+'index.html')},()=>{
 for(const p of book.pages){const path='dist'+route(p)+'index.html';const html=read(path);
  assert.match(html,/utkal-design-system/);assert.match(html,/href="\/books\/"/);
  assert.equal((html.match(/class="source-note"/g)||[]).length,(p.html.match(/class="source-note"/g)||[]).length);
 }
});

test('every book route has its own rendered search description',{skip:!existsSync('dist'+book.route+'index.html')},()=>{
 const routes=[book.route,...book.pages.map(route)];
 const descriptions=routes.map(path=>{
  const html=read('dist'+path+'index.html');
  const description=html.match(/<meta name="description" content="([^"]+)"/);
  assert.ok(description,path+': missing description');
  assert.ok(description[1].length>=70,path+': uninformative description');
  return description[1];
 });
 assert.equal(new Set(descriptions).size,routes.length,'Each chapter and companion needs a distinct description');
});

test('compressed map provenance downloads restore every original byte',async()=>{
 const {gunzipSync}=await import('node:zlib');
 const names=['osm-bazaars-source.xml','osm-bazaars-source.json','osm-source.json','cuttack-bazaars-data.geojson','cuttack-neighbourhoods-data.geojson'];
 const guide=book.pages.find(p=>p.slug==='map-guide');
 let saved=0;
 for(const name of names){
  const path='/assets/cuttack-chronicles/'+name;
  const source=readFileSync('public'+path),packed=readFileSync('public'+path+'.gz');
  assert.deepEqual(gunzipSync(packed),source,name);
  assert.ok(scope.downloads.includes(path+'.gz'),name);assert.ok(!scope.downloads.includes(path),name);
  assert.ok(guide.html.includes(`href="${path}.gz"`),name);
  saved+=source.length-packed.length;
 }
 assert.ok(saved>8_000_000,'Expected bounded payload saving from five reversible source archives');
 assert.match(guide.html,/gzip download/);
});
