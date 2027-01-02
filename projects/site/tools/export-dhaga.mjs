// Deterministic public adapter: never export the research directory wholesale.
import {readFile,writeFile,mkdir,rm,stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createReadStream} from 'node:fs';
import {copyPublicationFile} from './storage-copy.mjs';
import {resolve,basename} from 'node:path';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {dhagaSignatureManifest,signatureAssets,publicDhagaText} from './dhaga-signature.mjs';
const site=fileURLToPath(new URL('../',import.meta.url)),book=resolve(site,'../odia-dhaga');
const deliveryPath=resolve(book,'pdf-delivery.json');
export async function validatePdfDelivery(){
 const d=JSON.parse(await readFile(deliveryPath,'utf8'));
 const report=JSON.parse(await readFile(resolve(book,'packing-report.json'),'utf8')),packing=report.pdf;
 const collection=JSON.parse(await readFile(resolve(book,'collection.json'),'utf8'));
 const name=`odia-dhaga-${d.entries}-${d.sha256}.pdf`,tag=`dhaga-${d.entries}-${d.target_commit}`;
 if(d.schema!=='project-odisha-pdf-release-v1'||d.repository!=='ahimanikya/project-odisha'||d.release_immutable!==false||!d.mutability_limit||!Number.isSafeInteger(d.release_id)||d.release_id<1||!Number.isSafeInteger(d.asset_id)||d.asset_id<1||!(/^[a-f0-9]{40}$/).test(d.target_commit)||!(/^[a-f0-9]{64}$/).test(d.sha256)||!Number.isSafeInteger(d.entries)||d.entries<1||d.entries!==report.entries||d.entries!==collection.entries.length||!Number.isSafeInteger(d.pages)||d.pages<1||d.tag!==tag||d.asset_name!==name||d.browser_download_url!==`https://github.com/${d.repository}/releases/download/${tag}/${name}`)throw Error('Invalid or pending Dhaga release descriptor');
 if(['pages','bytes','sha256'].some(k=>d[k]!==packing[k]))throw Error('Dhaga release descriptor does not match packing metadata');
 const bytes=await readFile(resolve(book,'odia-dhaga-book.pdf'));
 if(bytes.length!==d.bytes||createHash('sha256').update(bytes).digest('hex')!==d.sha256)throw Error('Dhaga local PDF differs from verified release descriptor');
 return {delivery:d,pdf:packing,pdfURL:'/archive/'+name,pdfBytes:bytes};
}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function publicSourceCredit(source){
 if(source.kind==='document')return '<cite>'+esc(source.title)+'</cite><p>User-supplied document; not publicly hosted</p><p>'+esc(source.rights)+'</p>';
 const url=new URL(source.url),revision=url.searchParams.get('oldid');
 const title='<a href="'+esc(source.url)+'">'+esc(source.title)+'</a>';
 if(url.hostname.endsWith('wiktionary.org')||url.hostname==='incubator.wikimedia.org'){
  const contributors=url.hostname.endsWith('wiktionary.org')?'Odia Wiktionary contributors':'Wikimedia Incubator contributors';
  return title+'<p>'+contributors+(revision?' · Revision '+esc(revision):'')+' · <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA4.0</a>.</p>';
 }
 if(url.hostname.endsWith('wikisource.org'))return title+'<p>'+esc(source.creator||'Odia Wikisource contributors')+(revision?' · Revision '+esc(revision):'')+' · <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</p><p>'+esc(source.rights)+'</p>';
 if(source.id.includes('scert'))return title+'<p>SCERT Odisha, 2024, p.139. Three brief quotations retain separate source rights; this source is not openly licensed. Dhaga pages identify each quotation and its locator.</p>';
 if(source.id.includes('1893'))return title+'<p>'+esc(source.citation||'Gobinda Rath, publisher; Victoria Press, Cuttack, 1893.')+'</p><p>Historical witness, not a certified first origin. Transcription and reuse remain qualified; individual Dhaga give the passage locators.</p>';
 return title+(source.citation?'<p>'+esc(source.citation)+'</p>':'')+'<p>'+esc(source.rights)+'</p>';
}
export function graphicPath(entry){
 if(entry.graphic==null)return null;
 if(typeof entry.graphic!=='object'||!/^assets\/[a-zA-Z0-9_-]+\.(png|webp|svg)$/.test(entry.graphic.src))throw Error('Unsafe Dhaga art path');
 return entry.graphic.src;
}
export function validateCardImages(entries,indexHTML){
 const paths=[...indexHTML.matchAll(/<img class="card-art" src="([^"]+)"/g)].map(m=>m[1]);
 const expected=entries.filter(e=>graphicPath(e)!==null).map(e=>'assets/cards/'+e.id.toLowerCase()+'.webp');
 if(paths.length!==expected.length||new Set(paths).size!==paths.length||expected.some(p=>!paths.includes(p)))throw Error('Dhaga cards require one optimized thumbnail per illustrated reading; no original-image fallback');
 return expected;
}
export async function exportDhaga(destination){
 const {delivery,pdf,pdfURL}=await validatePdfDelivery();
 // Stage only the bytes that passed descriptor/packing validation; never commit the large PDF.
 await mkdir(resolve(destination,'archive'),{recursive:true});
 const stagedPDF=resolve(destination,'archive',delivery.asset_name);
 await copyPublicationFile(resolve(book,'odia-dhaga-book.pdf'),stagedPDF,{allowNonMacFullCopy:process.platform==='linux'});
 // Recheck the staged bytes against the approved descriptor, including source-change races.
 const stagedHash=createHash('sha256');let stagedBytes=0;
 for await(const chunk of createReadStream(stagedPDF)){stagedHash.update(chunk);stagedBytes+=chunk.length;}
 if(stagedBytes!==delivery.bytes||stagedHash.digest('hex')!==delivery.sha256)throw Error('Staged Dhaga PDF differs from verified release descriptor');
 // Preserve the original immutable R2 address alongside the new edition.
 const {delivery:prior}=JSON.parse(await readFile(resolve(book,'pinned-edition.json'),'utf8'));
 const priorName='odia-dhaga-'+prior.entries+'-'+prior.sha256+'.pdf';
 if(!/^odia-dhaga-550-[a-f0-9]{64}\.pdf$/.test(priorName)||priorName!==prior.asset_name||priorName===delivery.asset_name)throw Error('Invalid archived edition');
 const priorFile=resolve(destination,'archive',priorName);
 await copyPublicationFile(resolve(book,'odia-dhaga-pinned.pdf'),priorFile,{allowNonMacFullCopy:process.platform==='linux'});
 const priorHash=createHash('sha256');
 for await(const chunk of createReadStream(priorFile))priorHash.update(chunk);
 if((await stat(priorFile)).size!==prior.bytes||priorHash.digest('hex')!==prior.sha256)throw Error('Archived Dhaga PDF mismatch');
 const data=JSON.parse(await readFile(resolve(book,'collection.json'),'utf8')),out=resolve(destination,'dhaga');
 if(data.entries.length!==delivery.entries)throw Error('Dhaga entry count differs from PDF delivery');
 const indexHTML=await readFile(resolve(book,'index.html'),'utf8');
 const authorBio=JSON.parse(await readFile(resolve(site,'src/data/cultural-book.json'),'utf8')).authorBio;
 const signature=dhagaSignatureManifest(data,authorBio,publicSourceCredit);
 validateCardImages(data.entries,indexHTML);
 const chromePath=resolve(destination,'internal/dhaga-chrome/index.html');
 const chrome=await readFile(chromePath,'utf8');
 const header=chrome.match(/(<div data-dhaga-header[^>]*>[\s\S]*?)<div data-dhaga-footer/)?.[1];
 const footer=chrome.match(/(<div data-dhaga-footer[^>]*>[\s\S]*?)<\/body>/)?.[1]?.replace(/<span\b[^>]*>Preview edition · articles await editorial review<\/span>/g,'');
 if(!header||!footer)throw Error('Shared Dhaga chrome build contract missing');
 const chromeHead=[...(chrome.match(/<link[^>]+rel="stylesheet"[^>]*>/g)||[]),'<link rel="stylesheet" href="/dhaga/assets/site-chrome.css">',...(chrome.match(/<script[^>]*type="module"[^>]*>[\s\S]*?<\/script>/g)||[])].join('');

 await rm(out,{recursive:true,force:true});await mkdir(resolve(out,'sayings'),{recursive:true});await mkdir(resolve(out,'assets'),{recursive:true});
 await copyPublicationFile(resolve(site,'tools/lp-words-we-carry.webp'),resolve(out,'assets/signature-cover.webp'),{allowNonMacFullCopy:process.platform==='linux'});
 for(const panel of ['back','spine'])await copyPublicationFile(resolve(site,'tools/lp-words-we-carry-'+panel+'.webp'),resolve(out,'assets/signature-'+panel+'.webp'),{allowNonMacFullCopy:process.platform==='linux'});
 for(const name of ['signature-reader.js','signature-reader.css','reading-typography.css'])await copyPublicationFile(resolve(site,'src/scripts/dhaga',name),resolve(out,'assets',name),{allowNonMacFullCopy:process.platform==='linux'});
 await writeFile(resolve(out,'assets/site-chrome.css'),(chrome.match(/<style[^>]*>[\s\S]*?<\/style>/g)||[]).map(s=>s.replace(/^<style[^>]*>|<\/style>$/g,'')).join('\n'));
 const coverSrc=data.cover?.src;
 if(!coverSrc)throw Error('Dhaga cover metadata is required');
 const assets=new Map(),dimensions=new Map();
 for(const e of [...data.entries,{graphic:{src:coverSrc}}]){
  if(graphicPath(e)===null)continue;
  const src=resolve(book,e.graphic.src),name=basename(e.graphic.src).replace(/\.[^.]+$/,'.webp');
  // New densely hatched illustrations use compact web copies; print originals stay intact.
  const compact=/^POD-DHAGA-17[4-9]$/.test(e.id||'');
  if(!assets.has(e.graphic.src)){const info=await sharp(src).resize({width:compact?320:640,withoutEnlargement:true}).webp({quality:compact?40:60,effort:6}).toFile(resolve(out,'assets',name));assets.set(e.graphic.src,'assets/'+name);dimensions.set('assets/'+name,info);}
 }
 // Cards share the exact optimized reading derivatives, avoiding duplicate image payloads.
 for(const e of data.entries)if(graphicPath(e)!==null)assets.set('assets/cards/'+e.id.toLowerCase()+'.webp',assets.get(e.graphic.src));
 const fonts=['Chapakala20-Regular.otf','NotoSerifOriya-Variable.woff2','SourceSerif4-Variable.woff2'];
 const licences=['Chapakala20-OFL.txt','NotoSerifOriya-OFL.txt','SourceSerif4-OFL.txt'];
 for(const name of [...fonts,...licences])await copyPublicationFile(resolve(book,'assets',name),resolve(out,'assets',name),{allowNonMacFullCopy:process.platform==='linux'});
 function adapt(html,route){
  html=html.replace(/<meta name="robots"[^>]*>/g,'');
  html=html.replace(/<meta (?:name|property)="(?:description|og:[^"]+|twitter:[^"]+|referrer)"[^>]*>/g,'');
  const title=html.match(/<title>([\s\S]*?)<\/title>/)?.[1]||'Odia Dhaga';
  const description='Read Odia Dhaga with English and Odia meanings, usage and illustrations.';
  const social='<meta name="description" content="'+description+'"><meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+description+'"><meta property="og:url" content="https://projectodisha.org'+route+'"><meta property="og:image" content="https://projectodisha.org/dhaga/assets/'+basename(assets.get(coverSrc))+'"><meta property="og:image:alt" content="'+esc(data.cover.alt)+'"><meta property="og:image:width" content="'+dimensions.get(assets.get(coverSrc)).width+'"><meta property="og:image:height" content="'+dimensions.get(assets.get(coverSrc)).height+'"><meta name="twitter:card" content="summary_large_image"><meta name="referrer" content="strict-origin-when-cross-origin">';
  const meta=social+'<meta name="robots" content="noindex, nofollow"><link rel="canonical" href="https://projectodisha.org'+route+'">'+fonts.map(f=>'<link rel="preload" href="/dhaga/assets/'+f+'" as="font" type="font/'+(f.endsWith('.otf')?'otf':'woff2')+'" crossorigin>').join('');
  if(!html.includes('<head>'))html=html.replace('<html lang="en">','<html lang="en"><head>').replace('<body>','</head><body>');
  html=html.replace(/<main\b([^>]*)>/,(_,attrs)=>'<main'+attrs.replace(/\s(?:id|tabindex)="[^"]*"/g,'')+' id="main" tabindex="-1">');
  if(!html.includes('href="#main"'))html=html.replace(/<body>/,'<body><a class="skip" href="#main">Skip to main content</a>');
  html=html.replace(/(?:\.\.\/)?index\.html/g,'/dhaga/').replace(/(?:\.\.\/)?reader\.html/g,'/dhaga/reader.html');
  html=html.replace(/(?:sayings\/)?POD-DHAGA-(\d+)\.html/g,(_,n)=>'/dhaga/sayings/pod-dhaga-'+n+'.html');
  // Keep one complete native browse list; bottom navigation links back to it.
  html=html.replace(/<details class="browse" id="browse-bottom-(POD-DHAGA-\d+)">[\s\S]*?<\/details>/g,(_,id)=>'<a href="#browse-top-'+id+'">Browse Dhaga ↑</a>');
  // The reader redirect builds its URL dynamically from stable uppercase IDs.
  html=html.replace(/["']sayings\/["']\s*\+\s*id\s*\+\s*["']\.html["']/g,"'/dhaga/sayings/'+id.toLowerCase()+'.html'");
  html=html.replace(/<a href="(?:\.\.\/)?(?:README\.md|source127\.html)"[^>]*>[\s\S]*?<\/a>/g,'');
  // The website offers online reading; the separately validated offline edition stays intact.
  html=html.replace(/<a\b[^>]*href="(?:\.\.\/)?odia-dhaga-book\.pdf"[^>]*>[\s\S]*?<\/a>/g,'').replace('aria-label="Read or download"','aria-label="Read the collection"');
  for(const [src,dst] of assets)html=html.replaceAll(src,dst);
  html=html.replace(/<img ([^>]*?)src="((?:\.\.\/)?assets\/[^"]+)"([^>]*)>/g,(match,before,path,after)=>{const info=dimensions.get(path.replace(/^\.\.\//,''));return info?'<img '+before.replace(/\s*(?:width|height)="[^"]*"/g,'')+'src="'+path+'" width="'+info.width+'" height="'+info.height+'"'+after.replace(/\s*(?:width|height)="[^"]*"/g,'')+'>':match;});
  html=html.replace('Read locally, share carefully.','Read and share with care.');
  html=html.replace('Offline typefaces: Noto Serif Oriya and Source Serif 4, SIL Open Font License. Licences are included in assets/.','');
  html=html.replace('</head>','<link rel="stylesheet" href="/dhaga/assets/reading-typography.css"></head>');
  if(route==='/dhaga/'){
   html=html.replace('</head>',signatureAssets(signature)+'</head>');
   html=html.replace('<header class="library-hero">','<header class="library-hero" id="book-cover">').replace('<div class="browse-controls"', '<span id="book-contents"></span><div class="browse-controls"');
   html=html.replace('<!-- dhaga-reading-links -->','<nav class="dhaga-signature-opening" aria-label="Book edition"><a href="#book-cover">Read the book →</a><a href="#book-contents">Contents &amp; search</a><a href="/books/#dhaga-memory">Share your memories</a><a href="/books/#dhaga-copy">Request a printed copy</a></nav><!-- dhaga-reading-links -->');
   const readingLinksMarker='<!-- dhaga-reading-links -->';
   if(html.split(readingLinksMarker).length!==2)throw Error('Dhaga reading-links slot missing or duplicated');
   html=html.replace(readingLinksMarker,'<nav class="web-reading-links" aria-label="More about Odia Dhaga"><a href="/stories/odia-dhaga/">Read the introduction: The Poetry We Speak →</a><a href="/stories/essential-odia-dhaga/">Essential Odia Dhaga: 25 Sayings to Carry With You →</a></nav>');
  }
  const links='<nav aria-label="Project Odisha and book navigation"><a href="/books/">All books</a> · <a href="/explore/">Explore Project Odisha</a> · <a href="/about/editorial-process/">Our editorial process</a></nav>';
  html=html.replace(/<footer>/,'<footer>'+links);
  if(!html.includes('<footer>'))html=html.replace('</body>','<footer>'+links+'</footer></body>');
  html=html.replace('</footer>','<p class="dhaga-type-credit">Odia: Chapakala 20 by Nasim Ali. English: Baskerville and system serif fallbacks. Additional character fallbacks: Noto Serif Oriya and Source Serif 4. Typeface licences: <a href="/dhaga/assets/Chapakala20-OFL.txt">Chapakala</a> · <a href="/dhaga/assets/NotoSerifOriya-OFL.txt">Noto Serif Oriya</a> · <a href="/dhaga/assets/SourceSerif4-OFL.txt">Source Serif 4</a>.</p></footer>');
  html=html.replace(/ ·\s* ·/g,' ·').replace(/ ·\s*<\/nav>/g,'</nav>');
  html=html.replace(/<body([^>]*)>/,(_,attrs)=>'<body id="page-top" data-dhaga-reading'+attrs+'>'+header);
  html=html.replace('</body>',footer.replaceAll('page=__DHAGA_PATH__','page='+encodeURIComponent(route)).replaceAll('__DHAGA_PATH__',esc(route))+'</body>');
  html=html.replace(/<title>/,chromeHead+meta+'<title>');
  return publicDhagaText(html);
 }
 const routes=['/dhaga/','/dhaga/reader.html'];
 for(const file of ['index.html','reader.html'])await writeFile(resolve(out,file),adapt(await readFile(resolve(book,file),'utf8'),file==='index.html'?'/dhaga/':'/dhaga/reader.html'));
 for(const e of data.entries){const name=e.id.toLowerCase()+'.html',route='/dhaga/sayings/'+name;routes.push(route);await writeFile(resolve(out,'sayings',name),adapt(await readFile(resolve(book,'sayings',e.id+'.html'),'utf8'),route));}
 await rm(resolve(out,'sources.html'),{force:true});
 const files=await import('node:fs/promises').then(async fs=>{const all=[];async function walk(dir){for(const n of await fs.readdir(dir,{withFileTypes:true})){const p=resolve(dir,n.name);if(n.isDirectory())await walk(p);else all.push(p);}}await walk(out);return all;});
 await rm(resolve(destination,'internal/dhaga-chrome'),{recursive:true,force:true});
 const bytes=(await Promise.all(files.map(async p=>(await stat(p)).size))).reduce((a,b)=>a+b,0);
 //550 readings measured92,475,687bytes before new art;249 new640px/q60 images add10,919,326bytes.
 //110MB bounds all550 illustrated readings; the complete publication retains its separate1GB gate.
 if(bytes>110_000_000)throw Error('Dhaga web export exceeds110MB budget: '+bytes);
 const report={entries:data.entries.length,routes,downloads:licences.map(n=>'/dhaga/assets/'+n),standalone_routes:routes,pdf_url:pdfURL,pdf_release_url:delivery.browser_download_url,documents:[pdfURL,'/archive/'+priorName],pdf_pages:pdf.pages,pdf_bytes:pdf.bytes,pdf_sha256:createHash('sha256').update(await readFile(resolve(book,'odia-dhaga-book.pdf'))).digest('hex'),bytes,files:files.length};
 await mkdir(resolve(site,'.astro'),{recursive:true});await writeFile(resolve(site,'.astro/dhaga-export.json'),JSON.stringify(report,null,2)+'\n');return report;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){const out=process.env.PUBLIC_UTKAL_EDITION==='coast'?'.coast-staging':'dist';console.log(await exportDhaga(resolve(site,out)));}
