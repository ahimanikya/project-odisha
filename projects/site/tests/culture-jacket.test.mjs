import test from 'node:test';
import {letterpress} from '../tools/letterpress.mjs';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
const read=path=>readFileSync(path,'utf8');

test('Odisha reader bundles the matching letterpress jacket without changing chapter destinations',()=>{
 const html=read('dist/books/odisha-culture-memory-and-living-traditions/index.html');
 const manifest=JSON.parse(html.match(/<script[^>]*id="culture-manifest"[^>]*>([\s\S]*?)<\/script>/)[1]);
 const source=JSON.parse(read('src/data/cultural-book.json'));
 assert.deepEqual(manifest.chapters,source.chapters.map(({slug,title,number,part})=>({slug,title,number,part})));
 for(const [field,suffix] of [['cover',''],['backCover','-back']]){
  const face=manifest[field];assert.equal(face.width,864);assert.equal(face.height,1232);
  assert.ok(html.includes('src="'+face.src+'"'),'jacket panel is also a retained HTML resource for scrolling readers');
  assert.deepEqual(readFileSync('dist'+face.src),readFileSync('tools/lp-odisha'+suffix+'.webp'));
 }
 const spines=readdirSync('dist/_astro').filter(p=>/^lp-odisha-spine\..*\.webp$/.test(p));assert.equal(spines.length,1);
 assert.deepEqual(readFileSync('dist/_astro/'+spines[0]),readFileSync('tools/lp-odisha-spine.webp'));
 assert.doesNotMatch(html,/<a\b[^>]*href="[^"]*\.pdf(?:[?#][^"]*)?"/i);
});

test('publication keeps historical Odisha jacket addresses after replacing the reader panels',async()=>{
 const pages=[{path:'books/index.html',html:read('dist/books/index.html')},{path:'books/odisha-culture-memory-and-living-traditions/index.html',html:read('dist/books/odisha-culture-memory-and-living-traditions/index.html')}];
 const {retired,assets}=await letterpress(pages);
 for(const path of ['assets/cultural-book/back-cover.png','assets/book-covers/culture-spine.png'])assert.ok(!retired.includes(path),path);
 for(const side of ['','-spine','-back'])assert.deepEqual(assets.get('assets/lp2-odisha'+side+'.webp'),readFileSync('tools/lp-odisha'+side+'.webp'));
});
