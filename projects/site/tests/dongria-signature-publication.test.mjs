import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {letterpress} from '../tools/letterpress.mjs';

test('publication retains Dongria photography, credits, reader and private invitations alongside the other jackets',async()=>{
 const paths=['books/index.html','stories/dongria/book/index.html'];
 const pages=await Promise.all(paths.map(async path=>({path,html:await readFile('dist/'+path,'utf8')})));
 const original=pages.map(p=>p.html);
 const card=html=>html.match(/<article\b[^>]*data-book="dongria"[^>]*>[\s\S]*?<\/article>/)[0];
 const {assets,retired}=await letterpress(pages);
 assert.equal(card(pages[0].html),card(original[0]));
 assert.equal(pages[1].html,original[1]);
 for(const slug of ['odisha','kotpad','odia-cinema','words-we-carry','cuttack-chronicles']){
  assert.ok(pages[0].html.includes('/assets/lp2-'+slug+'.webp'),slug);
  assert.ok(assets.has('assets/lp2-'+slug+'-back.webp'),slug+' back');
 }
 assert.ok(!retired.includes('assets/dongria-book/cover-960w.webp'));
 assert.ok(!retired.includes('assets/book-covers/dongria-back.png'));
 assert.match(card(pages[0].html),/Amitt M Patell/);
 assert.match(card(pages[0].html),/data-dongria-invitation="memory"/);
 assert.match(card(pages[0].html),/data-dongria-invitation="copy"/);
 assert.doesNotMatch(card(pages[0].html),/href="\/(?:archive|downloads)\/[^" ]*\.pdf/);
 assert.doesNotMatch(pages[1].html,/href="\/(?:archive|downloads)\/[^" ]*\.pdf/);
});
