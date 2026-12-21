import { readFile } from 'node:fs/promises';

const editions = [
 ['books/odisha-culture-memory-and-living-traditions/', 'odisha'],
 ['stories/dongria/', 'dongria'],
 ['stories/kotpad/', 'kotpad'],
 ['cinema/', 'cinema'],
 ['dhaga/', 'dhaga'],
 ['books/cuttack-chronicles/', 'cuttack'],
 ['books/index.html', 'catalogue']
];

export async function printedPages(pages,assets) {
 let css = await readFile(new URL('printed-pages.css',import.meta.url),'utf8');
 const display=pages.flatMap(p=>p.html.match(/\/_astro\/CormorantGaramond-Variable\.[\w-]+\.woff2/g)||[])[0];
 if(display)css=css.replace("/_astro/CormorantGaramond-Variable.JW5oDlxn.woff2",display);
 const file='assets/printed-pages-v1.css';
 assets.set(file,css);
 for(const name of ['odisha','odisha-cut','dhaga','cuttack']){
  const mark='mark-'+name+'.webp';
  assets.set('assets/'+mark,await readFile(new URL(mark,import.meta.url)));
 }
 for(const page of pages){
  const edition=editions.find(([prefix])=>page.path.startsWith(prefix));
  if(!edition)continue;
  if(/^cinema\/(watch|odia-cinema-posters)\//.test(page.path))continue;
  // Keep the actual title available to search, selection and assistive technology.
  if(page.path==='books/odisha-culture-memory-and-living-traditions/index.html'){
   page.html=page.html.replace('<h1>Odisha: Culture, Memory and Living Traditions</h1>',
    '<h1><span class="wood-odisha">Odisha:</span> Culture, Memory and Living Traditions</h1>');
  }
  if(page.path==='books/cuttack-chronicles/index.html'){
   page.html=page.html.replace('<h1>Cuttack Chronicles</h1>','<h1><span class="wood-cuttack">Cuttack</span> Chronicles</h1>');
  }
  page.html=page.html.replace('<body ','<body data-press="'+edition[1]+'" ')
    .replace('</head>','<link rel="stylesheet" href="/'+file+'"></head>');
 }
 // New URLs keep front, back, spine and share previews on the same edition.
 for(const [path,bytes] of [...assets]){
  if(!path.startsWith('assets/lp-') || !path.endsWith('.webp'))continue;
  const updated=path.replace('lp-','lp2-');
  assets.set(updated,bytes);
  assets.delete(path);
  for(const page of pages)if(page.html.includes(path))page.html=page.html.replaceAll(path,updated);
 }
}
