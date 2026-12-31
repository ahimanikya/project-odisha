import {createHash} from 'node:crypto';

// Two reviewed, unchanged stylesheets shared by the standalone saying pages.
const reviewed = new Map([
 ['3b7c7a4f0ce230a140231e533308b70ca8f89a8d607c83310395ecb648aeb12e', 6342],
 ['9c029de77eae1ca5cf1b44137a405ce437a9cffbe778c852658b0c565f0c3d6a', 1429]
]);
const origin = 'https://projectodisha.org/';
const nodes = /<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>|<template\b[^>]*>[\s\S]*?<\/template>|<style\b([^>]*)>([\s\S]*?)<\/style>/gi;
function transform(page, replace) {
 if (!/^dhaga\/sayings\/pod-dhaga-\d{3}\.html$/.test(page.path)) return page.html;
 // A base element changes the inline stylesheet base. Hold such pages unchanged.
 if (/<base\b/i.test(page.html)) return page.html;
 const documentURL = new URL(page.path, origin);
 return page.html.replace(/(<head\b[^>]*>)([\s\S]*?)(<\/head>)/i, (_, open, head, close) =>
  open + head.replace(nodes, (whole, attributes, css) => {
   if (attributes !== '' || css === undefined) return whole;
   const digest = createHash('sha256').update(css).digest('hex');
   if (reviewed.get(digest) !== Buffer.byteLength(css)) return whole;
   const assetPath = `dhaga/sayings/shared-style-${digest}.css`, stylesheetURL = new URL(assetPath, origin);
   if (new URL('.', documentURL).href !== new URL('.', stylesheetURL).href) throw Error('Dhaga CSS base mismatch');
   for (const [, resource] of css.matchAll(/url\(['"]?([^'"\)]+)['"]?\)/g)) {
    if (new URL(resource, documentURL).href !== new URL(resource, stylesheetURL).href) throw Error('Dhaga CSS resource base mismatch');
   }
   return replace(whole, css, assetPath);
  }) + close);
}

export function shareDhagaStyles(pages) {
 const candidates = new Map(), assets = new Map();
 for (const page of pages) transform(page, (whole, css, path) => {
  const candidate = candidates.get(path) || {css, count: 0};
  candidate.count++;
  candidates.set(path, candidate);
  return whole;
 });
 for (const [path, {css, count}] of candidates) if (count >= 2) assets.set(path, css);
 let changedPages = 0, replacedBlocks = 0;
 let savedBytes = -[...assets.values()].reduce((total, css) => total + Buffer.byteLength(css), 0);
 const output = pages.map(page => {
  const html = transform(page, (whole, _css, path) => {
   if (!assets.has(path)) return whole;
   replacedBlocks++;
   return `<link rel="stylesheet" href="/${path}">`;
  });
  if (html !== page.html) changedPages++;
  savedBytes += Buffer.byteLength(page.html) - Buffer.byteLength(html);
  return {...page, html};
 });
 return {pages: output, assets, stats: {changedPages, replacedBlocks, savedBytes}};
}
