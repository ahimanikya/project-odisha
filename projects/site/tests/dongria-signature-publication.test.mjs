import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {letterpress} from '../tools/letterpress.mjs';

test('coastal publication permits every Dongria Letterform jacket asset',async()=>{
 const edition=JSON.parse(await readFile(new URL('../editions/coast.json',import.meta.url),'utf8'));
 const cover=JSON.parse(await readFile(new URL('../src/data/dongria-signature-cover.json',import.meta.url),'utf8'));
 const finalizer=await readFile(new URL('../tools/finalize-edition.py',import.meta.url),'utf8');
 const rule=finalizer.match(/unique_strings\('downloads', r'([^']+)'\)/)[1];
 for(const face of ['front','spine','back']){
  assert.ok(edition.downloads.includes(cover[face].src),face);
  assert.match(cover[face].src,new RegExp('^(?:'+rule+')$'),face+' accepted by edition guard');
 }
});

test('publication retains the approved Dongria Letterform jacket, historical photo credits, reader and private invitations alongside the other jackets',async()=>{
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
 for(const suffix of ['', '-spine', '-back']) {
  assert.ok(card(pages[0].html).includes('/assets/lp2-dongria-kondh'+suffix+'.webp'));
  assert.ok(assets.has('assets/lp2-dongria-kondh'+suffix+'.webp'));
 }
 assert.match(card(pages[0].html), /Original edition cover photograph/);
 assert.match(card(pages[0].html),/Amitt M Patell/);
 assert.match(card(pages[0].html),/data-dongria-invitation="memory"/);
 assert.match(card(pages[0].html),/data-dongria-invitation="copy"/);
 assert.doesNotMatch(card(pages[0].html),/href="\/(?:archive|downloads)\/[^" ]*\.pdf/);
 assert.doesNotMatch(pages[1].html,/href="\/(?:archive|downloads)\/[^" ]*\.pdf/);
});

test('continuous reading keeps a working static anchor before enhancement', async()=>{
 const landing=await readFile(new URL('../src/pages/stories/dongria/book.astro',import.meta.url),'utf8');
 const reader=await readFile(new URL('../src/scripts/dongria-reader.js',import.meta.url),'utf8');
 assert.match(landing,/href="#author-note" data-dongria-continuous/);
 assert.match(landing,/<section id="author-note">/);
 assert.match(reader,/event\.preventDefault\(\); scrolling = true; navigate\(keys\.indexOf\('author-note'\)\)/);
});

test('catalogue-only publication retains Dongria without its landing in the batch',async()=>{
 const original=await readFile('dist/books/index.html','utf8');
 const pages=[{path:'books/index.html',html:original}];
 const card=html=>html.match(/<article\b[^>]*data-book="dongria"[^>]*>[\s\S]*?<\/article>/)[0];
 const {assets}=await letterpress(pages);
 assert.equal(card(pages[0].html),card(original));
 for(const suffix of ['', '-spine', '-back'])assert.ok(assets.has('assets/lp2-dongria-kondh'+suffix+'.webp'));
});
