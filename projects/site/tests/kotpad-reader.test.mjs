import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const book=JSON.parse(read('src/data/mirgan-kotpad-book.json'));
const html=read('dist/stories/kotpad/book/index.html');
const manifest=JSON.parse(html.match(/<script[^>]*id="kotpad-manifest"[^>]*>([\s\S]*?)<\/script>/)[1]);
test('Kotpad reader covers every chapter, bookend and the complete bibliography',()=>{
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(ids.length,new Set(ids).size,'Static and dormant reader IDs stay unique');
 assert.ok(html.includes('id="cover"'));
 assert.equal(manifest.chapters.length,16);
 assert.equal(new Set(manifest.chapters.map(c=>c.slug)).size,16);
 assert.deepEqual(manifest.chapters.filter(c=>c.number).map(c=>[c.number,c.title,c.url]),book.chapters.map(c=>[c.number,c.title,`/stories/kotpad/${c.slug}/`]));
 for(const s of book.bookends){const entry=manifest.chapters.find(c=>c.slug==='reading-'+s.id);assert.equal(entry.title,s.title);assert.equal(entry.url,'#'+s.id);assert.ok(html.includes(`id="${entry.source}"`));assert.ok(html.includes(`id="${s.id}"`));}
 assert.equal(manifest.chapters.at(-1).source,'references');
 assert.equal((html.match(/id="book-note-/g)||[]).length,36);
 for(const c of book.chapters)assert.ok(html.includes(`id="reader-${c.slug}"`));
 assert.deepEqual(manifest.cover,book.cover);assert.deepEqual(manifest.backCover,book.backCover);assert.deepEqual(manifest.spine,book.spine);
 assert.ok(manifest.authorBio&&manifest.portrait.src);
 assert.ok(!html.includes('href="'+book.download.file+'"'));
});
test('Kotpad invitations retain their own identity and the existing private service',()=>{
 const cards=read('dist/books/index.html');
 assert.equal((cards.match(/data-kotpad-invitation="(?:memory|copy)"/g)||[]).length,2);
 assert.ok(cards.includes('id="kotpad-memory"'));assert.ok(cards.includes('id="kotpad-copy"'));
 const script=read('src/scripts/kotpad-invitations.ts');
 assert.ok(script.includes("const bookTitle = 'Mirgan Households and Kotpad Textiles'"));
 assert.ok(script.includes('form[data-kotpad-invitation]'));
 assert.ok(script.includes('sendHeritageSubmission(reference, data)'));
 assert.ok(!script.includes('Cuttack Chronicles'));
});

test('reader keeps the scrolling chapters’ companion reading and correction notices',()=>{
 for(const c of book.chapters){
  const template=html.match(new RegExp(`<template[^>]*id="reader-${c.slug}"[^>]*>([\\s\\S]*?)</template>`))?.[1];
  assert.ok(template,c.slug);
  const scrolling=read(`dist/stories/kotpad/${c.slug}/index.html`);
  for(const text of ['Further reading','Dongria Kondh: Life in Niyamgiri','A separate companion book about people, food, cloth, learning and songs in Niyamgiri.','Share a correction or source for this chapter','GitHub submissions are public. Please omit private contact details and consent documents.']){
   assert.ok(scrolling.includes(text));assert.ok(template.includes(text),`${c.slug}: ${text}`);
  }
 }
});
