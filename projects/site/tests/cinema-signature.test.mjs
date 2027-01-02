import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {cinemaSignature as book} from '../src/lib/cinema-signature.mjs';
import {cinemaNarrative,cinemaReadingRoute} from '../src/lib/cinema-article.mjs';
test('signature reader follows all 49 canonical book chapters and seven parts',()=>{
 assert.equal(book.chapters.length,49);assert.equal(book.parts.length,7);
 assert.deepEqual(book.chapters.map(c=>c.slug),cinemaNarrative.book_order);
 for(const c of book.chapters){assert.equal(c.route,cinemaReadingRoute(c.slug));assert.ok(existsSync('dist'+c.route+'index.html'),c.route);}
 assert.ok(book.chapters.some(c=>c.slug==='solila-parida'));
 assert.ok(!book.chapters.some(c=>c.slug==='daman-team'));
});
test('reviewed integrated profiles and their credits stay in the cinema manifest',()=>{
 const patches=book.chapters.flatMap(c=>c.additions);
 assert.equal(patches.length,4);
 for(const p of patches){assert.ok(p.anchor.length>20);assert.ok(p.html.includes('data-footnote-ref'));assert.ok(p.html.includes('data-footnote-backref'));assert.ok(!/BOOKIMAGE:|BOOKPROFILE:/.test(p.html));}
 const daman=book.chapters.find(c=>c.slug==='daman').additions.map(a=>a.html).join('');
 for(const name of ['Debi Prasad Lenka','Vishal Mourya','Deependra Samal'])assert.ok(daman.includes(name),name);
});
test('reader is published with canonical scrolling alternatives and no download links',()=>{
 const html=readFileSync('dist'+book.route+'index.html','utf8');
 for(const c of book.chapters)assert.ok(html.includes('href="'+c.route+'"'),c.route);
 assert.ok(html.includes('cinema-manifest'));
 const ids=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
 for(const [,fragment] of html.matchAll(/href="#([^"]+)"/g))assert.ok(ids.has(fragment),'Static fallback target '+fragment);
 const manifest=JSON.parse(html.match(/<script[^>]+id="cinema-manifest"[^>]*>([\s\S]*?)<\/script>/)[1]);
 assert.ok(html.includes('src="'+manifest.backCover.src+'"'),'Back artwork must be retained by the publication resource scanner');
 assert.ok(html.includes('/cinema/watch/'));
 assert.doesNotMatch(html,/<a[^>]+href="[^"]+\.pdf(?:[?#][^"]*)?"/i);
 const scope=JSON.parse(readFileSync('editions/coast.json','utf8'));assert.ok(scope.routes.includes(book.route));
 const listing=readFileSync('dist/books/index.html','utf8');
 const card=listing.match(/<article[^>]+data-book="cinema"[^>]*>([\s\S]*?)<\/article>/)[1];
 assert.equal((card.match(/data-cinema="true"/g)||[]).length,2);
 for(const label of ['Read the book','About the book','Share your memories','Request a printed copy'])assert.ok(card.includes(label));
});
