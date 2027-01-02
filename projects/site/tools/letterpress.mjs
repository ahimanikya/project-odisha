import {preserveKotpadSignature} from './kotpad-signature-publication.mjs';
import {preserveDongriaSignature} from './dongria-signature-publication.mjs';
import {printedPages} from './printed-pages.mjs';
import {bindJackets} from './bindings.mjs';
// The source editions retain their original covers. Substitute the six web
// jackets at publication, including the catalogue zoom and share cards.
import {readFile} from 'node:fs/promises';
const covers = [
 ['odisha','Odisha: Culture, Memory and Living Traditions','assets/cultural-book/front-cover.png'],
 ['dongria-kondh','Dongria Kondh: Life in Niyamgiri','assets/dongria-book/cover-960w.webp'],
 ['kotpad','Mirgan Households and Kotpad Textiles','images/mirgan-kotpad/front-cover.png'],
 ['odia-cinema','Odia Cinema: A Living Screen','assets/cinema/a-living-screen-cover-20261027.jpg'],
 ['words-we-carry','Words We Carry — ଓଡ଼ିଆ ଢଗଢମାଳି','dhaga/assets/dhaga-cultural-cover-v2.webp'],
 ['cuttack-chronicles','Cuttack Chronicles','assets/cuttack-chronicles/cover.svg']
];
export async function letterpress(pages) {
 const restoreDongria = preserveDongriaSignature(pages);
 const restoreKotpad = preserveKotpadSignature(pages);
 const assets=new Map(), retired=[];
 if (!pages.some(page=>page.path==="books/index.html")) return {assets,retired};
 for (const [slug,title,old] of covers) {
  const file='lp-'+slug+'.webp', path='assets/'+file;
  const body=await readFile(new URL(file,import.meta.url));
  const label=title+' — letterpress cover';
  for (const page of pages) {
   let h=page.html;
   if (!h.includes(old)) continue;
   if (slug==='words-we-carry') h=h.replaceAll('"assets/dhaga-cultural-cover-v2.webp"','"/'+old+'"');
   h=h.replace(/<img\b[^>]*>/g,tag=>{
    if(!tag.includes(old)) return tag;
    return tag.replace(/ (srcset|sizes)="[^"]*"/g,'')
     .replace(/ width="\d+"/,' width="864"').replace(/ height="\d+"/,' height="1232"')
     .replace(/ alt="[^"]+"/,' alt="'+label+'"')
     .replace('<img ','<img style="object-fit:contain" ');
   });
   if (h.includes('og:image" content="https://projectodisha.org/'+old+'"')) {
    h=h.replace(/((?:twitter|og):image:alt" content=")[^"]*/g,'$1'+label)
       .replace(/(og:image:width" content=")\d+/,(_,prefix)=>prefix+'864')
       .replace(/(og:image:height" content=")\d+/,(_,prefix)=>prefix+'1232');
   }
   if(page.path==='books/index.html') h=h.replace(/--cover-ratio: [\d.]+/g,'--cover-ratio: 0.7012987')
    .replace(/<p class="cover-credit"[^>]*>.*?<\/p>/g,'');
   h=h.replace(/(?:Front|Book) cover photograph: Amitt/g,'Original edition cover photograph: Amitt');
   page.html=h.replaceAll('/'+old,'/'+path);
  }
  if (!pages.some(p=>p.path==='books/index.html' && p.html.includes('/'+path))) throw Error('Missing catalogue jacket '+slug);
  assets.set(path,body);
  // Keep the legacy Dhaga asset available to standalone readers.
  if(slug!=='words-we-carry' && !pages.some(p=>p.html.includes(old))) retired.push(old);
 }
 await bindJackets(pages,covers,assets,retired);
 await printedPages(pages,assets);
 restoreDongria(retired);
 restoreKotpad(retired);
 return {assets,retired};
}
