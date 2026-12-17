import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {shareReadingStyles} from '../tools/shared-reading-styles.mjs';

const css = '.reading[data-astro-cid-test]{color:navy;padding:1rem}/*ଓଡ଼ିଆ*/'.repeat(90);
const page = (name, styles = `<style>${css}</style>`) => ({
 path: `reading-room/${name}/index.html`,
 html: `<!doctype html><html><head><style>.before{color:red}</style>${styles}<style>.after{color:blue}</style></head><body><main data-astro-cid-test>Content and sources remain.</main></body></html>`
});

test('shares exact CSS bytes once, preserving style order, scopes, HTML and input', () => {
 const input = [page('one'), page('two')], original = structuredClone(input);
 const result = shareReadingStyles(input);
 assert.deepEqual(input, original);
 assert.deepEqual(result, shareReadingStyles(input));
 assert.equal(result.assets.size, 1);
 const [path, body] = [...result.assets][0];
 assert.equal(body, css);
 assert.equal(path, `assets/reading-style-${createHash('sha256').update(css).digest('hex')}.css`);
 for (let i = 0; i < input.length; i++) {
  assert.equal(result.pages[i].html, input[i].html.replace(`<style>${css}</style>`, `<link rel="stylesheet" href="/${path}">`));
 }
 assert.equal(result.stats.changedPages, 2);
 assert.equal(result.stats.replacedBlocks, 2);
 assert.equal(result.stats.sharedStyles, 1);
 const before = input.reduce((n, p) => n + Buffer.byteLength(p.html), 0);
 const after = result.pages.reduce((n, p) => n + Buffer.byteLength(p.html), Buffer.byteLength(body));
 assert.equal(result.stats.savedBytes, before - after);
 assert.ok(result.stats.savedBytes > 0);
 const again = shareReadingStyles(result.pages);
 assert.deepEqual(again.pages, result.pages);
 assert.equal(again.assets.size, 0);
});

test('leaves small, unique, attributed, URL-bearing, imported and escaped CSS unchanged', () => {
 const excluded = [
  '<style>.small{color:red}</style>',
  `<style media="print">${css}</style>`, `<style nonce="safe">${css}</style>`,
  `<style >${css}</style>`,
  ...['url(../image.png)', 'URL("/image.png")', 'url(https://example.com/a)', 'url(#filter)', '@import "theme.css";', '@charset "utf-8";', 'u\\72l(relative.png)'].map(token => `<style>${css}/* ${token} */</style>`)
 ];
 for (const style of excluded) {
  const input = [page('one', style), page('two', style)];
  const result = shareReadingStyles(input);
  assert.deepEqual(result.pages, input);
  assert.equal(result.assets.size, 0);
  assert.equal(result.stats.savedBytes, 0);
 }
 assert.equal(shareReadingStyles([page('only')]).assets.size, 0);
});

test('limits sharing to reading-room head styles and preserves unrelated styles', () => {
 const outside = {...page('outside'), path: 'stories/odisha/one/index.html'};
 const bodyOnly = page('body', '');
 bodyOnly.html = bodyOnly.html.replace('</body>', `<style>${css}</style></body>`);
 const inert = page('inert', `<!--<style>${css}</style>--><script>const example='<style>${css}</style>';</script><template><style>${css}</style></template>`);
 const attributed = page('attributes', `<style id="keep">${css}</style>`);
 const traversal = {...page('bad'), path: 'reading-room/../outside/index.html'};
 const preserved = [outside, bodyOnly, inert, attributed, traversal];
 const input = [page('one'), page('two'), ...preserved];
 const result = shareReadingStyles(input);
 assert.deepEqual(result.pages.slice(2), preserved);
 assert.equal(result.stats.changedPages, 2);
 assert.equal(result.assets.size, 1);
 assert.equal(shareReadingStyles([page('one'), outside]).assets.size, 0);
});

test('distinct qualifying styles retain their own exact content and order', () => {
 const other = css.replaceAll('navy', 'green');
 const input = [page('one', `<style>${css}</style><style>${other}</style>`), page('two', `<style>${other}</style><style>${css}</style>`)];
 const result = shareReadingStyles(input);
 assert.equal(result.assets.size, 2);
 const restore = html => html.replace(/<link rel="stylesheet" href="\/([^\"]+)">/g, (_, path) => `<style>${result.assets.get(path)}</style>`);
 result.pages.forEach((p, i) => assert.equal(restore(p.html), input[i].html));
 assert.equal(result.stats.replacedBlocks, 4);
});

test('festival stories share exact head CSS and preserve the reading-room threshold', () => {
 const css = '.story{margin:1em;padding:2em}'.repeat(45);
 const header = '<article class="article-reading"><header><a href="/stories/the-year-that-feeds-us/">Series</a></header></article>';
 const html = '<head><style>'+css+'</style></head><body>'+header+'</body>';
 const stories = ['ratha-yatra', 'snana-purnima'].map(slug => ({path:'stories/'+slug+'/index.html',html}));
 const outside = [{path:'stories/other/index.html',html:html.replace(header,'')}, {path:'reading-room/one/index.html',html}];
 const result = shareReadingStyles([...stories,...outside]);
 assert.equal(result.assets.size, 1);
 const [[path, body]] = result.assets;
 assert.equal(body, css);
 for (const story of result.pages.slice(0,2)) assert.equal(story.html.replace('<link rel="stylesheet" href="/'+path+'">','<style>'+body+'</style>'), html);
 assert.deepEqual(result.pages.slice(2), outside);
});


const restaurant = (slug, styles = `<style>${css}</style>`) => ({
 ...page(slug, styles), path: `food/restaurants/${slug}/index.html`
});

test('restaurant detail pages share exact CSS in place and account for the shared asset', () => {
 const other = css.replaceAll('navy', 'green');
 const input = [restaurant('bhubaneswar-nimantran', `<style>${css}</style><style>${other}</style>`),
  restaurant('chilika-orana', `<style>${other}</style><style>${css}</style>`)];
 const original = structuredClone(input);
 const result = shareReadingStyles(input);
 assert.deepEqual(input, original);
 assert.deepEqual([...result.assets.values()].sort(), [css, other].sort());
 const restore = html => html.replace(/<link rel="stylesheet" href="\/([^\"]+)">/g, (_, path) => `<style>${result.assets.get(path)}</style>`);
 result.pages.forEach((p, i) => assert.equal(restore(p.html), input[i].html));
 assert.equal(result.stats.changedPages, 2);
 assert.equal(result.stats.replacedBlocks, 4);
 const before = input.reduce((n, p) => n + Buffer.byteLength(p.html), 0);
 const after = result.pages.reduce((n, p) => n + Buffer.byteLength(p.html),
  [...result.assets.values()].reduce((n, body) => n + Buffer.byteLength(body), 0));
 assert.equal(result.stats.savedBytes, before - after);
 assert.ok(result.stats.savedBytes > 0);
 assert.deepEqual(shareReadingStyles(result.pages).pages, result.pages);
});

test('restaurant eligibility is bounded to one unencoded slug and never affects neighbouring routes', () => {
 const excluded = [
  'food/restaurants/index.html', 'food/restaurants/one.html',
  'food/restaurant/one/index.html', 'food/restaurants-other/one/index.html',
  'food/restaurants/one/menu/index.html', 'food/restaurants//index.html',
  'food/restaurants/../index.html', 'food/restaurants/./index.html',
  'food/restaurants/one/../index.html', 'food/restaurants/%2e%2e/index.html',
  'food/restaurants/one%2ftwo/index.html', '/food/restaurants/one/index.html',
  'food/restaurants/one/index.html?version=1', 'food/restaurants/one/index.html#menu',
  'food/restaurants/one/index.html\n', 'food/restaurants/ONE/index.html',
  'food/restaurants/one\\two/index.html', 'stories/one/index.html', 'founder/index.html'
 ].map(path => ({...restaurant('outside'), path}));
 const result = shareReadingStyles([restaurant('one'), restaurant('two'), ...excluded]);
 assert.deepEqual(result.pages.slice(2), excluded);
 assert.equal(result.stats.changedPages, 2);
 assert.equal(result.stats.replacedBlocks, 2);
 assert.equal(result.assets.size, 1);
 // An unrelated page must not make a unique restaurant style count as shared.
 assert.equal(shareReadingStyles([restaurant('only'), ...excluded]).assets.size, 0);
});

test('restaurant sharing preserves the 4096-byte threshold and all unsafe CSS and attribute exclusions', () => {
 const exact = '/*' + 'x'.repeat(4092) + '*/';
 assert.equal(Buffer.byteLength(exact), 4096);
 assert.equal(shareReadingStyles([restaurant('one', `<style>${exact}</style>`), restaurant('two', `<style>${exact}</style>`)]).assets.size, 1);
 const small = exact.slice(0, -3) + '*/';
 assert.equal(Buffer.byteLength(small), 4095);
 const excluded = [
  `<style>${small}</style>`, `<style media="screen">${css}</style>`,
  `<style nonce="value">${css}</style>`, `<style id="preserve">${css}</style>`,
  `<style type="text/css">${css}</style>`, `<style >${css}</style>`,
  ...['url(../image.png)', 'URL("/image.png")', 'url(https://example.com/image.png)', 'url(#filter)',
   '@import "theme.css";', '@IMPORT url("theme.css");', '@charset "utf-8";', 'u\\72l(relative.png)']
   .map(token => `<style>${css}/* ${token} */</style>`)
 ];
 for (const style of excluded) {
  const input = [restaurant('one', style), restaurant('two', style)];
  const result = shareReadingStyles(input);
  assert.deepEqual(result.pages, input);
  assert.equal(result.assets.size, 0);
  assert.equal(result.stats.savedBytes, 0);
 }
 assert.equal(shareReadingStyles([restaurant('unique')]).assets.size, 0);
});

test('restaurant sharing ignores body and inert styles while retaining existing cohorts', () => {
 const header = '<article class="article-reading"><header><a href="/stories/the-year-that-feeds-us/">Series</a></header></article>';
 const festivalCss = '.festival{margin:1em;padding:2em}'.repeat(45);
 const festival = slug => ({path: `stories/${slug}/index.html`,html: `<head><style>${festivalCss}</style></head><body>${header}</body>`});
 const preserved = [restaurant('inert', `<!--<style>${css}</style>--><script>const sample='<style>${css}</style>';</script><template><style>${css}</style></template>`),
  {...restaurant('body', ''), html:`<head></head><body><style>${css}</style></body>`}];
 const existing = [page('one'), page('two'), festival('ratha-yatra'), festival('snana-purnima')];
 const baseline = shareReadingStyles(existing);
 const result = shareReadingStyles([...existing, restaurant('one'), restaurant('two'), ...preserved]);
 assert.deepEqual(result.pages.slice(0, existing.length), baseline.pages);
 assert.deepEqual([...result.assets], [...baseline.assets]);
 assert.deepEqual(result.pages.slice(-preserved.length), preserved);
 assert.equal(result.stats.changedPages, baseline.stats.changedPages + 2);
});

test('shares repeated head CSS on Osha detail articles and preserves the index and other pages', () => {
 const oshaCSS = '.osha{color:navy}'.repeat(236);
 const at = path => ({...page('fixture', '<style>'+oshaCSS+'</style>'), path});
 const input = [
  at('culture/osha/skanda-sasthi-brata/index.html'),
  at('culture/osha/bipattarini-brata/index.html'),
  at('culture/osha/index.html'),
  at('culture/oshani/skanda-sasthi-brata/index.html')
 ];
 const result = shareReadingStyles(input);
 assert.deepEqual([...result.assets.values()], [oshaCSS]);
 assert.equal(result.stats.changedPages, 2);
 assert.deepEqual(result.pages.slice(2), input.slice(2));
});

test('validated publication-wide sharing preserves exact styles and rejects unsafe paths', () => {
 const paths=['index.html','books/one/chapter/index.html','stories/odia-cultural-identity/index.html','people/poet/index.html'];
 const input=paths.map(path=>({...page('one'),path}));
 const original=structuredClone(input);
 const result=shareReadingStyles(input,{allPublishedPages:true});
 assert.deepEqual(input,original);
 assert.equal(result.assets.size,1);
 const [[asset,body]]=result.assets;
 assert.equal(body,css);
 result.pages.forEach((p,i)=>assert.equal(p.html.replace(`<link rel="stylesheet" href="/${asset}">`,`<style>${body}</style>`),input[i].html));
 assert.equal(result.stats.changedPages,4);
 assert.ok(result.stats.savedBytes>0);
 const invalid=['../index.html','/index.html','stories/../index.html','books//index.html','books/%2e%2e/index.html','index.html?x=1','index.html#top','index.html\n','books\\index.html'];
 for(const path of invalid){
  const excluded={...page('invalid'),path};
  assert.deepEqual(shareReadingStyles([...input,excluded],{allPublishedPages:true}).pages.at(-1),excluded);
 }
 const unsafe=[`<style media="print">${css}</style>`,`<style>${css}/*url(../asset.png)*/</style>`,`<style>${css}.photo{background:image-set("../asset.png" 1x)}</style>`,`<style>${css}.photo{background:-webkit-image-set("../asset.png" 1x)}</style>`];
 for(const styles of unsafe){
  const pages=paths.map(path=>({...page('one',styles),path}));
  assert.deepEqual(shareReadingStyles(pages,{allPublishedPages:true}).pages,pages);
 }
});


test('compact duplicate publication styles remain byte-exact while keeping smaller blocks inline', () => {
 const compact = '.brief{color:#123;padding:0}'.repeat(34).padEnd(920, ' ');
 const paths = ['submit/index.html', 'how-to-use/index.html'];
 const input = paths.map(path => ({...page('compact', '<style>'+compact+'</style>'), path}));
 const result = shareReadingStyles(input, {allPublishedPages:true});
 assert.equal(result.assets.size, 1);
 const [[asset, body]] = result.assets;
 assert.equal(body, compact);
 result.pages.forEach((p,i) => assert.equal(p.html.replace(`<link rel="stylesheet" href="/${asset}">`, `<style>${body}</style>`), input[i].html));
 assert.ok(result.stats.savedBytes > 0);
 assert.deepEqual(shareReadingStyles(input).pages, input);
 const smaller = paths.map(path => ({...page('smaller', '<style>'+'.small{margin:0}'.repeat(50)+'</style>'), path}));
 assert.deepEqual(shareReadingStyles(smaller, {allPublishedPages:true}).pages, smaller);
});
