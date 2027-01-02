import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';

const read = file => readFileSync(file, 'utf8');
const books = [
  ['odisha-culture-memory-and-living-traditions', 'the-craft-of-the-poem', 'odisha-reader'],
  ['cuttack-chronicles', 'balijatra-and-boita-bandana', 'chronicles-reader']
];

for (const [slug, chapter, host] of books) {
  const root = 'dist/books/' + slug + '/';
  test(slug + ' pairs Cuttack’s English stack with the licensed Odia face in both views',
    {skip: !existsSync(root + 'index.html')}, () => {
      for (const file of ['index.html', chapter + '/index.html']) {
        const html = read(root + file);
        const sheets = [...html.matchAll(/href="(\/_astro\/[^"]+\.css)"/g)];
        const css = [html, ...sheets.map(m => read('dist' + m[1]))].join('\n');
        const asset = css.match(/\/_astro\/Chapakala20-Regular\.[\w-]+\.otf/);
        assert.ok(asset, file);
        assert.deepEqual(readFileSync('dist' + asset[0]), readFileSync('../odia-dhaga/assets/Chapakala20-Regular.otf'));
        assert.ok(css.includes('#' + host));
        assert.match(css, /unicode-range:\s*U\+0?B00-0?B7F/i);
        assert.match(css, /--book-face:[^;]+Baskerville[^;]+Palatino[^;]+Georgia/);
        assert.match(css, /--book-face:\s*["']?Chapakala 20/);
        for (const key of ['--press-body', '--press-display', '--press-odia']) {
          assert.ok(css.replaceAll(/\s/g, '').includes(key + ':var(--book-face)'), key);
        }
        assert.doesNotMatch(html, /<a\b[^>]*\bhref="[^"]*\/(?:odisha-culture-memory-and-living-traditions|cuttack-chronicles)\.pdf/i);
      }
    });
}
