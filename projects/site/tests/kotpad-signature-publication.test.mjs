import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {letterpress} from '../tools/letterpress.mjs';
test('published Kotpad keeps its reviewed covers, reader and private invitations',async()=>{
 const paths=['books/index.html','stories/kotpad/book/index.html'];
 const pages=await Promise.all(paths.map(async path=>({path,html:await readFile('dist/'+path,'utf8')})));
 const originals=pages.map(p=>p.html);
 const card=html=>html.match(/<article\b[^>]*data-book="kotpad"[^>]*>[\s\S]*?<\/article>/)[0];
 const {assets,retired}=await letterpress(pages);
 assert.equal(card(pages[0].html),card(originals[0]));
 assert.equal(pages[1].html,originals[1]);
 for(const side of ['', '-spine', '-back']){
  const asset='assets/lp2-kotpad'+side+'.webp';
  const chosen=await readFile('tools/lp-kotpad'+side+'.webp');
  assert.deepEqual(await readFile('public/'+asset),chosen,'Source edition uses the selected artwork');
  assert.deepEqual(assets.get(asset),chosen,'Publication retains the exact selected artwork');
  assert.ok(card(pages[0].html).includes('/'+asset));
  assert.ok(pages[1].html.includes('/'+asset));
  assert.ok(!retired.includes(asset));
 }
 assert.doesNotMatch(card(pages[0].html),/images\/mirgan-kotpad\/(?:front|back)-cover/);
 assert.doesNotMatch(pages[1].html,/images\/mirgan-kotpad\/(?:front|back)-cover/);
 for(const slug of ['odisha','dongria-kondh','odia-cinema','words-we-carry','cuttack-chronicles'])assert.ok(pages[0].html.includes('/assets/lp2-'+slug+'.webp'));
 assert.ok(assets.has('assets/printed-pages-v1.css'));
 assert.ok(!retired.includes('images/mirgan-kotpad/front-cover.png'));
 assert.ok(!retired.includes('images/mirgan-kotpad/back-cover.png'));
 assert.match(card(pages[0].html),/data-kotpad-invitation="memory"/);
 assert.match(card(pages[0].html),/data-kotpad-invitation="copy"/);
 assert.doesNotMatch(card(pages[0].html),/href="\/(?:archive|downloads)\/[^" ]*\.pdf/);
});
