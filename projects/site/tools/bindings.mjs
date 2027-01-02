import {readFile} from 'node:fs/promises';
const previous=['assets/cultural-book/back-cover.png','assets/book-covers/culture-spine.png','assets/book-covers/dongria-back.png','images/mirgan-kotpad/back-cover.png','assets/book-covers/cinema-back.png'];
export async function bindJackets(pages,covers,assets,retired){
 const catalogue=pages.find(p=>p.path==='books/index.html');
 const sections=catalogue.html.split('<div class="book-cover" ');
 if(sections.length!==covers.length+1)throw Error('Unexpected book count');
 for(let i=1;i<sections.length;i++){
  let html=sections[i];
  const [slug,title]=covers.find(([key])=>html.includes('data-front-src="/assets/lp-'+key+'.webp"'));
  const attr=html.match(/data-cover-face="back"[^>]* (data-astro-cid-[\w-]+)/)?.[1]||'';
  for(const side of ['spine','back']){
   const file='lp-'+slug+'-'+side+'.webp';
   const path='assets/'+file;
   assets.set(path,await readFile(new URL(file,import.meta.url)));
   const pattern=side==='back'?/(data-cover-face="back"[^>]*>)[\s\S]*?(<\/div><div class="book-spine")/:/(data-cover-face="spine"[^>]*>)[\s\S]*?(<\/div><div class="book-pages")/;
   if(!pattern.test(html))throw Error('Missing '+side+' of '+title);
   const dims=side==='back'?'width="864" height="1232"':'width="154" height="1540"';
   html=html.replace(pattern,'$1<img src="/'+path+'" '+dims+' alt="'+title+' — '+side+'" loading="lazy" decoding="async" draggable="false" '+attr+'>$2')
    .replace(new RegExp(' data-'+side+'-src="[^"]*"'),'')
    .replace('data-cover-larger ','data-cover-larger data-'+side+'-src="/'+path+'" ');
  }
  sections[i]=html;
 }
 // Offset the existing front view toward the binding. The drag and swipe
 // controller still owns the live angle while a gesture is underway.
 const style=`<style>
 [data-book-cover] .book-volume{--book-angle:-8deg}
 @media screen and (forced-colors:none){
 [data-book-cover][data-view="front"] .book-volume{transform:rotateY(calc(var(--book-angle) + 27deg))}
 [data-book-cover] .book-volume{--book-depth:clamp(1.95rem,3.2vw,2.45rem)}
 [data-book-cover] .book-spine:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#0005,transparent 22%,#fff1 57%,#0004);pointer-events:none}
 }
 </style>`;
 catalogue.html=sections.join('<div class="book-cover" ').replace('</head>',style+'</head>');
 // Preserve historical Odisha jacket addresses after its reader adopts the letterpress panels.
 const retainedOdisha=['assets/cultural-book/back-cover.png','assets/book-covers/culture-spine.png'];
 for(const path of previous)if(!retainedOdisha.includes(path)&&!pages.some(p=>p.html.includes(path)))retired.push(path);
}
