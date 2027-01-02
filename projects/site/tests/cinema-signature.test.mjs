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
 const released=new Set(JSON.parse(readFileSync('tools/r2/pages-media.json','utf8')));
 for(const chapter of manifest.chapters)for(const addition of chapter.additions)for(const [,src] of addition.html.matchAll(/<img\b[^>]*src="([^"]+)"/g))assert.ok(released.has(src),'Built manifest references an unpublished portrait: '+src);
 assert.ok(html.includes('/cinema/watch/'));
 assert.doesNotMatch(html,/<a[^>]+href="[^"]+\.pdf(?:[?#][^"]*)?"/i);
 const scope=JSON.parse(readFileSync('editions/coast.json','utf8'));assert.ok(scope.routes.includes(book.route));
 const listing=readFileSync('dist/books/index.html','utf8');
 const card=listing.match(/<article[^>]+data-book="cinema"[^>]*>([\s\S]*?)<\/article>/)[1];
 assert.equal((card.match(/data-cinema="true"/g)||[]).length,2);
 for(const label of ['Read the book','About the book','Share your memories','Request a printed copy'])assert.ok(card.includes(label));
});

test('integrated portraits use released delivery paths while retaining original captions and rights',()=>{
 const released=new Set(JSON.parse(readFileSync('tools/r2/pages-media.json','utf8')));
 const patches=book.chapters.flatMap(c=>c.additions);
 const images=patches.flatMap(p=>[...p.html.matchAll(/<img\b[^>]*src="([^"]+)"/g)].map(m=>m[1]));
 assert.equal(images.length,6);
 for(const src of images)assert.ok(released.has(src),'Integrated portrait is not a released delivery asset: '+src);
 assert.ok(images.includes('/assets/language-literature/fakir-mohan.webp'));
 assert.ok(!images.includes('/assets/language-literature/fakir-mohan.jpg'),'Original retained for research is not a published URL');
 assert.ok(images.includes('/assets/language-literature/pratibha-ray.jpg'),'Do not change unrelated JPEG delivery paths');
 const fakir=patches.find(p=>p.id==='fakir-integrated').html;
 assert.ok(fakir.includes('A commemorative bust of Fakir Mohan Senapati.'));
 assert.ok(fakir.includes('Subhashish Panigrahi.'));
 assert.ok(fakir.includes('https://commons.wikimedia.org/wiki/File:Fakirmohan_Senapati.jpg'));
 assert.ok(fakir.includes('https://creativecommons.org/licenses/by-sa/4.0/'));
 assert.equal(cinemaNarrative.book_images['fakir-integrated'].source,'projects/site/public/assets/language-literature/fakir-mohan.jpg','Historical book source must remain unchanged');
});

test('cinema reader retains the existing letterpress spine artwork in publication',()=>{
 const html=readFileSync('dist'+book.route+'index.html','utf8');
 const manifest=JSON.parse(html.match(/<script[^>]+id="cinema-manifest"[^>]*>([\s\S]*?)<\/script>/)[1]);
 assert.deepEqual([manifest.spine.width,manifest.spine.height],[154,1540]);
 const preload=[...html.matchAll(/<link\b[^>]*>/g)].map(m=>m[0]).find(tag=>tag.includes('href="'+manifest.spine.src+'"'));
 assert.ok(preload,'Spine image must be statically retained by the publication resource scanner');
 assert.match(preload,/rel="preload"/);assert.match(preload,/as="image"/);
 assert.deepEqual(readFileSync('dist'+manifest.spine.src),readFileSync('tools/lp-odia-cinema-spine.webp'),'The original letterpress spine bytes remain unchanged');
});

test('cinema typography keeps the Cuttack English stack and an Odia-only Chapakala face',()=>{
 const css=readFileSync('src/styles/cinema-signature.css','utf8');
 const page=readFileSync('src/pages/books/odia-cinema-a-living-screen/index.astro','utf8');
 const stack="'Cinema Chapakala Odia',Baskerville,'Palatino Linotype','Book Antiqua',Palatino,Georgia,serif";
 for(const source of [css,page])assert.ok(source.includes('--cinema-reader-font:'+stack));
 assert.match(page,/\.cinema-signature-home h2,\.cinema-signature-home h3\{font-family:var\(--cinema-reader-font\)/,'The author heading must override the inherited site theme font');
 const face=page.match(/@font-face\{([^}]+)\}/)?.[1];assert.ok(face,'The font face must register outside the shadow reader');
 const range=face.match(/unicode-range:([^;}]+)/)?.[1];assert.ok(range);
 const ranges=range.split(',').map(part=>part.trim().replace('U+','').split('-').map(n=>parseInt(n,16)));
 const covers=char=>ranges.some(([start,end=start])=>char.codePointAt(0)>=start&&char.codePointAt(0)<=end);
 for(const char of ['ଓ','ଡ','଼','ି','ଆ','।','॥','\u200c','\u200d'])assert.ok(covers(char),'Odia/shaping codepoint excluded: '+char);
 for(const char of ['A','z','é','ā','₹','’','—','?','(',')','↩'])assert.ok(!covers(char),'English text or punctuation must not use Chapakala: '+char);
 for(const [,declaration] of css.matchAll(/(?:[;{])font(?:-family)?:([^;}]+)/g))assert.ok(declaration.includes('var(--cinema-reader-font)')||declaration==='inherit','Reader typography bypasses the shared stack: '+declaration);
 assert.doesNotMatch(css,/UDS Reading|UDS Odia|Noto Serif Oriya|system-ui/);
 const reader=readFileSync('src/scripts/cinema-reader.js','utf8');
 assert.match(reader,/await document\.fonts\.load\('17px "Cinema Chapakala Odia"','ଓଡ଼ିଆ'\)[\s\S]*?if\(!current\(\)\)return;[\s\S]*?await document\.fonts\.ready/,'Font loading must preserve the pending-navigation guard');
});

test('cinema publication retains the unmodified Odia font and its supplied licence',()=>{
 const html=readFileSync('dist'+book.route+'index.html','utf8');
 const preload=[...html.matchAll(/<link\b[^>]*>/g)].map(m=>m[0]).find(tag=>tag.includes('href="/dhaga/assets/Chapakala20-Regular.otf"'));
 assert.ok(preload,'The publication scanner must see the font resource');
 assert.match(preload,/rel="preload"/);assert.match(preload,/as="font"/);assert.match(preload,/crossorigin/);
 for(const filename of ['Chapakala20-Regular.otf','Chapakala20-OFL.txt'])assert.deepEqual(readFileSync('dist/dhaga/assets/'+filename),readFileSync('../odia-dhaga/assets/'+filename),'Keep original font/licence bytes: '+filename);
});
