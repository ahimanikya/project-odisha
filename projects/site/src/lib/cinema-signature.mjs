import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {markdownToHtml} from 'satteri';
import {cinema,cinemaCompanions,cinemaNarrative,cinemaReadingRoute} from './cinema-article.mjs';
import {renderReviewedCultureArticle} from './reviewed-culture-article.mjs';
const root=[process.cwd(),path.resolve(process.cwd(),'../..')].find(p=>fs.existsSync(path.join(p,'kb/research/culture/cinema-series/manifest.json')));
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const entries=[...cinema.articles,...cinemaCompanions,...(cinema.book_source_profiles||[])];
// Book source records retain originals; the existing voices catalogue names their released delivery assets.
const voiceImages=Object.values(JSON.parse(fs.readFileSync(path.join(root,'kb/research/voices/collection.json'),'utf8')).assets);
const parts=cinemaNarrative.book_parts.map((p,i)=>({...p,number:i+1}));
const plain=html=>html.replace(/<[^>]*>/g,'').replaceAll('&amp;','&').replaceAll('&#39;',"'").replaceAll('&quot;','"').replace(/\s+/g,' ').trim();
function additions(entry){
 const adaptation=cinemaNarrative.book_overrides?.[entry.slug];if(!adaptation)return [];
 const source=fs.readFileSync(path.join(root,entry.source),'utf8');
 if(createHash('sha256').update(source).digest('hex')!==adaptation.source_sha256)throw Error('Stale cinema adaptation: '+entry.slug);
 const sourceNotes=[...source.matchAll(/^\[\^([^\]]+)\]:\s*(.*)$/gm)].map(m=>m[0]);
 return adaptation.patches.map(patch=>{
  if(source.split(patch.anchor).length!==2)throw Error('Cinema patch must match once: '+patch.id);
  const noteDefinitions=[...sourceNotes,...adaptation.notes].join('\n');
  let markdown=patch.markdown.replace(/^BOOKPROFILE:(.+)$/gm,'<span id="book-profile-$1"></span>');
  let html=renderReviewedCultureArticle('# Book addition\nBy Ahimanikya Satapathy\n\n'+markdown+'\n\n## Footnotes & Sources\n\n'+noteDefinitions,{sourcePath:entry.source,route:entry.route}).html;
  html=html.replace(/<p>BOOKIMAGE:([^<]+)<\/p>/g,(_,id)=>{
   const image=cinemaNarrative.book_images[id];if(!image)throw Error('Missing cinema book image '+id);
   const mapped=entries.flatMap(e=>e.images||[]).find(i=>i.source===image.source);
   const original=image.source.startsWith('projects/site/public/')?image.source.slice('projects/site/public'.length):null;
   const delivered=original&&voiceImages.find(asset=>(asset.original_src||asset.src)===original);
   const src=delivered?.src||mapped?.file||original;
   if(!src)throw Error('Missing public cinema image '+id);
   const credit=markdownToHtml(image.credit).html;
   return '<figure><img src="'+escape(src)+'" alt="'+escape(image.caption)+'" loading="lazy"><figcaption>'+escape(image.caption)+' '+credit+'</figcaption></figure>';
  });
  const prefix='book-'+patch.id+'-';
  html=html.replace(/\bid="([^"]+)"/g,(_,id)=>'id="'+prefix+id+'"').replace(/href="#([^"]+)"/g,(_,id)=>'href="#'+prefix+id+'"').replace(/aria-describedby="([^"]+)"/g,(_,ids)=>'aria-describedby="'+ids.split(' ').map(id=>prefix+id).join(' ')+'"');
  const anchors=patch.anchor.split('\n\n').map(p=>plain(markdownToHtml(p.replace(/\[\^[^\]]+\]/g,'')).html));
  const anchor=patch.operation==='insert_before'?anchors[0]:anchors.at(-1);
  return {id:patch.id,anchor,position:patch.operation==='insert_before'?'before':'after',html};
 });
}
export const cinemaSignature={
 title:'Odia Cinema: A Living Screen',author:'Ahimanikya Satapathy',route:'/books/odia-cinema-a-living-screen/',
 cover:{src:'/assets/cinema/a-living-screen-cover-20261027.jpg',width:800,height:1199,alt:'Odia Cinema: A Living Screen, with a woman beside a lantern-lit window and a vermilion film strip'},
 backCover:{src:'/assets/book-covers/cinema-back.png',width:801,height:1200,alt:'Back cover of Odia Cinema: A Living Screen'},
 portrait:{src:'/assets/cultural-book/author.png',width:600,height:600,alt:'Ahimanikya Satapathy'},
 authorBio:'Ahimanikya Satapathy, founder and editor-in-chief of Project Odisha, connects research, local knowledge and storytelling. His interest in Odisha’s people, language, arts and culture shapes this book: an invitation to discover the people behind cinema and imagine its possibilities.',
 description:['A connected journey through Odia cinema, literature, songs, radio and television. The readings follow storytellers, audiences and the work that helps creative lives continue.','Documentary images retain their credits and reuse terms; imagined illustrations are labelled. The book offers a sourced reading of this history, not a definitive account of every Odia film.'],parts,
 chapters:cinemaNarrative.book_order.map((slug,i)=>{const entry=entries.find(e=>e.slug===slug);if(!entry)throw Error('Missing cinema chapter '+slug);const part=parts.find(p=>p.chapters.includes(slug));return {slug,title:entry.title,number:i+1,part:part.number,partTitle:part.title,route:cinemaReadingRoute(slug)||entry.route,additions:additions(entry)}})
};
