import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import nimuhiFootnoteHeading from './tools/nimuhi-footnote-heading.mjs';
const edition=process.env.PUBLIC_UTKAL_EDITION||'full';
if(!['full','coast'].includes(edition))throw Error('Unknown Utkal edition: '+edition);
// Keep one local copy of the common consent module in the public edition.
// Page-specific configuration and all other asset inlining use their existing defaults.
const assetsInlineLimit = (file) =>
  edition === 'coast' && /(?:^|\/)Analytics\.astro_astro_type_script_[^/]+\.js$/.test(file)
    ? false : undefined;
export default defineConfig({ vite:{build:{assetsInlineLimit}}, site:'https://projectodisha.org', output:'static',outDir:edition==='coast'?'./.coast-staging':'./dist',devToolbar:{enabled:false}, markdown:{processor:satteri({hastPlugins:[nimuhiFootnoteHeading]})}, server:{host:'127.0.0.1',port:4322} });
