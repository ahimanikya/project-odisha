import readerStyle from '../styles/cinema-signature.css?inline';
(()=>{
const book=JSON.parse(document.getElementById('cinema-manifest').textContent);
const host=document.createElement('div');
host.id='cinema-signature-reader';
host.hidden=true;
host.setAttribute('role','dialog');
host.setAttribute('aria-modal','true');
host.setAttribute('aria-label','Odia Cinema page-turning reader');
document.body.append(host);
const root=host.attachShadow({mode:'open'});
root.innerHTML='<style>'+readerStyle+'</style>'+"<div class=\"volume\"><header><a href=\"#cover\">Odia Cinema</a><nav class=\"tools\" aria-label=\"Reader tools\"><a href=\"#home\">Contents</a><a id=\"plain\" href=\"#contents\">Scroll</a><a href=\"/books/#cinema\">Books \u2197</a></nav></header><main></main><footer><button id=\"prev\">\u2190 Previous</button><span id=\"count\" aria-live=\"polite\"></span><button id=\"forward\">Next \u2192</button></footer></div>";
const $=s=>root.querySelector(s),main=$('main'),small=()=>matchMedia('(max-width:800px)').matches;
let turning;
function settle(){if(turning){turning.remove();turning=null}}
function capture(){
 settle();
 if(!flow||!main.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 return main.cloneNode(true)
}
function flip(old,d){
 if(!old||!d||!flow)return;
 const single=small(),forward=d>0,right=forward&&!single;
 const box=(parent,css)=>{
  const el=document.createElement('div');
  el.style.cssText='position:absolute;inset:0;'+css;
  parent.append(el);return el
 };
 const stage=document.createElement('div');
 stage.inert=true;stage.setAttribute('aria-hidden','true');
 stage.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:4;perspective:'+Math.max(1400,main.clientWidth*4)+'px;perspective-origin:'+(single?'0':'50%')+' 50%';
 const half=r=>single?'':r?'left:50%;':'right:50%;';
 function print(face,copy,r){
  copy.style.cssText='position:absolute;top:0;height:100%;box-shadow:none;width:'+(single?100:200)+'%;left:'+(r?-100:0)+'%';
  face.append(copy)
 }
 if(!single||!forward)print(box(stage,half(!right)+'overflow:hidden;'),single?old:old.cloneNode(true),!single&&!right);
 const timing={duration:single?580:740,easing:'cubic-bezier(.32,.09,.24,1)',fill:'both'};
 const shade=box(stage,'background:linear-gradient(90deg,'+(single?'#40200766,transparent 95%':'transparent 3%,#3d200c70 49%,#3d200c70 51%,transparent 97%')+');');
 const leaf=box(stage,half(right)+'transform-style:preserve-3d;transform-origin:'+(single||right?'left':'right')+' center;');
 const face='overflow:hidden;background:#faf5e8;-webkit-backface-visibility:hidden;backface-visibility:hidden;box-shadow:0 2px 12px #30160844;';
 const front=box(leaf,face+'transform:rotateY(0deg);');
 print(front,forward?old:main.cloneNode(true),right);
 const verso=box(leaf,face+'transform:rotateY(180deg);');
 if(!single)print(verso,main.cloneNode(true),!right);
 const glints=[front,verso].map((side,i)=>box(side,'background:linear-gradient('+(Boolean(i)===right?270:90)+'deg,#58341655,#fff9df33 32%,#88501d22 80%,#48200b33);'));
 main.append(stage);turning=stage;
 for(const el of [shade,...glints])el.animate([{opacity:0},{opacity:1,offset:single?(forward?.72:.28):.5},{opacity:0}],timing);
 const angle=single?-98:forward?-180:180;
 const frames=[0,.5,1].map(t=>({transform:'rotateY('+angle*t+'deg) skewY('+(t===.5?(right?-1.2:1.2):0)+'deg)'}));
 const motion=leaf.animate(single&&!forward?frames.reverse():frames,timing);
 motion.onfinish=()=>{if(turning===stage)settle()}
}

const chapters=book.chapters,keys=['cover','title','home',...chapters.map(c=>c.slug),'author','back'];
const cache=new Map(),trim='<div class="trim" aria-hidden="true"></div>'.repeat(4);
let idx=0,page=0,total=1,flow,seq=0,busy=false,pitch=0;
const escape=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;');
function contents(){
 return '<nav class="toc"><h1>Contents</h1>'+book.parts.map(p=>'<h2>'+p.number+' · '+escape(p.title)+'</h2>'+chapters.filter(c=>c.part===p.number).map(c=>'<a href="#'+c.slug+'"><span>'+c.number+'</span>'+escape(c.title)+'</a>').join('')).join('')+'<a href="#author">About the author</a></nav>'
}
async function chapter(c){
 if(cache.has(c.slug))return cache.get(c.slug);
 const r=await fetch(c.route);
 if(!r.ok)throw Error('Chapter unavailable');
 const t=document.createElement('template');t.innerHTML=await r.text();
 const article=t.content.querySelector('.reviewed-culture');
 const prose=article?.querySelector(':scope > div');
 if(!prose)throw Error('Chapter content unavailable');
 const related=article.querySelector('.cinema-further-reading')?.cloneNode(true);
 if(related){
  // Related-card thumbnails repeat existing artwork; retain every reading link and description.
  related.querySelectorAll('picture,img').forEach(n=>n.remove());
  prose.append(related);
 }
 const update=article.querySelector('.cinema-update');if(update)prose.append(update.cloneNode(true));
 // Keep the complete published reading, including rights notes and source returns.
 // Players remain on their original pages; the book links to the viewing room.
 for(const el of prose.querySelectorAll('script,iframe,video,audio'))el.remove();
 const normalized=el=>{const clone=el.cloneNode(true);clone.querySelectorAll('[data-footnote-ref]').forEach(n=>n.remove());return clone.textContent.replace(/\s+/g,' ').trim()};
 for(const addition of c.additions||[]){
  const matches=[...prose.querySelectorAll('p')].filter(p=>normalized(p)===addition.anchor);
  if(matches.length!==1)throw Error('Book addition anchor unavailable: '+addition.id);
  matches[0].insertAdjacentHTML(addition.position==='before'?'beforebegin':'afterend',addition.html);
 }

 for(const el of prose.querySelectorAll('img')){el.loading='eager';el.removeAttribute('srcset');el.removeAttribute('sizes')}
 for(const a of prose.querySelectorAll('a[href]')){
  const href=a.getAttribute('href');
  if(href.startsWith('#'))continue;
  const url=new URL(href,new URL(c.route,location.origin));
  const target=chapters.find(ch=>new URL(ch.route,location.origin).pathname===url.pathname);
  if(url.origin===location.origin&&target)a.setAttribute('href','#'+target.slug+(url.hash?'@'+encodeURIComponent(url.hash.slice(1)):''));
  else if(!/^(https?:|mailto:|tel:)/.test(href))a.setAttribute('href',url.href);
 }
 const html='<small>Chapter '+c.number+' · '+escape(c.partTitle)+'</small><h1>'+escape(c.title)+'</h1>'+prose.innerHTML+'<span class="reading-end" aria-hidden="true"></span>';
 cache.set(c.slug,html);return html
}
// Saved positions name a deterministic passage and a text offset, never a screen number.
// Example: #literature-and-screen@reader-passage-14~128. Original source IDs also resolve.
let passageNodes=[],textNodes=[],readingPosition=null,restoring=false,resizeFrame=0,stateHash=null;
const noteReturns=new Map();
const restoredTableScroll=new WeakMap();
const localId=value=>{try{return decodeURIComponent(value)}catch{return value}};
function indexPassages(){
 passageNodes=[...flow.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,figcaption,caption,th,td,.toc a')];
 for(let i=0;i<passageNodes.length;i++){
  const el=passageNodes[i];el.dataset.readerAnchor='reader-passage-'+(i+1);
  if(!el.id)el.id=el.dataset.readerAnchor;
 }
 const walker=document.createTreeWalker(flow,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.textContent.trim()&&!n.parentElement.closest('script,style,.reading-end')?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT});
 textNodes=[];while(walker.nextNode())textNodes.push(walker.currentNode);
}
function positionElement(position){return root.getElementById(position?.anchor)||passageNodes.find(el=>el.dataset.readerAnchor===position?.anchor)}
function textPoint(el,offset=0){
 const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let node,last;
 while((node=walker.nextNode())){last=node;if(offset<node.length)return {node,offset};offset-=node.length}
 return last?{node:last,offset:Math.max(0,last.length-1)}:null;
}
function pointRect(position){
 const el=positionElement(position);if(!el)return null;
 const point=textPoint(el,position.offset||0);
 if(point){const range=document.createRange();range.setStart(point.node,point.offset);range.setEnd(point.node,Math.min(point.node.length,point.offset+1));const rect=range.getClientRects()[0];if(rect)return {el,rect}}
 return {el,rect:el.getBoundingClientRect()};
}
function visibleRect(rect,box){return rect.width>0&&rect.height>0&&rect.right>box.left+.5&&rect.left<box.right-.5&&rect.bottom>box.top+.5&&rect.top<box.bottom-.5}
function positionAtStart(scope=null){
 if(!flow)return null;
 const sheet=$('.sheet').getBoundingClientRect();
 // Range geometry distinguishes the first visible line when a paragraph spans pages.
 for(const node of textNodes){
  if(scope&&!scope.contains(node))continue;
  const range=document.createRange();range.selectNodeContents(node);
  const region=node.parentElement.closest('.article-table,.cinema-table-scroll');
  const box=region?region.getBoundingClientRect():sheet;
  if(![...range.getClientRects()].some(r=>visibleRect(r,sheet)&&visibleRect(r,box)))continue;
  for(let offset=0;offset<node.length;offset++){
   range.setStart(node,offset);range.setEnd(node,offset+1);
   const rect=range.getClientRects()[0];
   if(!rect||!visibleRect(rect,sheet)||!visibleRect(rect,box)||!node.data[offset].trim())continue;
   const el=node.parentElement.closest('[data-reader-anchor]')||passageNodes[0];
   const before=document.createRange();before.selectNodeContents(el);before.setEnd(node,offset);
   return {anchor:el.id,offset:before.toString().length};
  }
 }
 return !scope&&passageNodes[0]?{anchor:passageNodes[0].id,offset:0}:null;
}
function savePosition(position=positionAtStart()){
 // A queued resize/scroll from the previous view must not replace a newer navigation.
 if(!position||!flow||location.hash!==stateHash)return;
 readingPosition=position;
 history.replaceState(null,'','#'+keys[idx]+'@'+encodeURIComponent(position.anchor)+'~'+(position.offset||0));
 stateHash=location.hash;
 host.dataset.readerPosition=position.anchor+'~'+(position.offset||0);
}
function layout(n=page){
 if(!flow)return;
 flow.style.setProperty('--reader-page-height',flow.clientHeight+'px');
 const style=getComputedStyle(flow);
 pitch=parseFloat(style.width)+parseFloat(style.columnGap);
 const origin=flow.getBoundingClientRect().left;
 let extent=0;
 // Include the real final text, credits, companion links and art; never stop at the last note.
 for(const node of textNodes){
  if(node.parentElement.closest('.article-table,.cinema-table-scroll'))continue;
  const range=document.createRange();range.selectNodeContents(node);
  for(const rect of range.getClientRects())extent=Math.max(extent,rect.left-origin+1);
 }
 for(const el of flow.querySelectorAll('img,.article-table,.cinema-table-scroll')){
  if(el.closest('.article-table,.cinema-table-scroll')!==el&&el.closest('.article-table,.cinema-table-scroll'))continue;
  for(const rect of el.getClientRects())extent=Math.max(extent,rect.left-origin+1);
 }
 total=Math.max(1,1+Math.floor(extent/pitch));
 page=n==='end'?total-1:Math.max(0,Math.min(total-1,Number(n)||0));
 flow.style.transform='translateX('+(-page*pitch)+'px)';
 const bars=main.querySelectorAll(':scope > .trim'),c=chapters[idx-3];
 bars[0].textContent=small()&&c?'Chapter '+c.number:'Odia Cinema';
 bars[1].textContent=c?.title||['','Title','Contents'][idx]||'About the author';
 const first=page*(small()?1:2)+1;
 bars[2].textContent=first;
 bars[3].textContent=extent>=page*pitch+pitch*.5?first+1:'';bars[3].style.visibility=bars[3].textContent?'visible':'hidden';
 $('#count').textContent=(c?'Ch. '+c.number+' · ':'')+(page+1)+' / '+total;
 host.dataset.readerPage=String(page);host.dataset.readerPages=String(total);
}
function revealPosition(position,{save=true,focus=false}={}){
 if(!flow)return false;
 let point=pointRect(position);if(!point)return false;
 restoring=true;
 const region=point.el.closest('.article-table,.cinema-table-scroll');
 const geometry=region?.getBoundingClientRect()||point.rect;
 layout(Math.floor((geometry.left-flow.getBoundingClientRect().left+1)/pitch));
 if(region){
  point=pointRect(position);const box=region.getBoundingClientRect();
  region.scrollTop+=point.rect.top-box.top;
  region.scrollLeft+=point.rect.left-box.left;
  // Scroll events arrive after restoration ends; preserve the requested semantic target.
  restoredTableScroll.set(region,{top:region.scrollTop,left:region.scrollLeft});
 }
 if(focus){point.el.tabIndex=-1;point.el.focus({preventScroll:true})}
 restoring=false;
 if(save)savePosition(position);
 return true;
}
function go(i,n=0){
 if(i<0||i>=keys.length)return;
 location.hash=keys[i]+(n?'/'+n:'')
}
async function render(){
 const token=++seq,requestedHash=location.hash;
 const current=()=>token===seq&&location.hash===requestedHash;
 const [hashKey,n]=requestedHash.slice(1).split('/');
 const [key,fragment]=hashKey.split('@');
 const next=key?keys.indexOf(key):0;
 const wasHidden=host.hidden;
 host.hidden=next<0;
 document.documentElement.style.overflow=host.hidden?'':'clip';
 for(const el of document.body.children)if(el!==host&&!['SCRIPT','STYLE'].includes(el.tagName))el.inert=!host.hidden;
 if(host.hidden){settle();flow=null;busy=false;const fallback=document.getElementById(key);fallback?.scrollIntoView();fallback?.focus({preventScroll:true});return}
 const c=chapters[next-3],back=next===keys.length-1,cover=!next||back;
 let html='';
 busy=true;host.dataset.readerReady='false';main.setAttribute('aria-busy','true');$('#count').textContent='Opening…';
 if(cover){
 const face=back?book.backCover:book.cover;
 html='<a class="cover" href="'+(back?'#cover':'#title')+'"><span class="book-object"><span class="board"></span><span class="paper"></span><span class="binding" aria-hidden="true"><img src="'+book.spine.src+'" width="154" height="1540" alt="" draggable="false"></span><span class="book-front"><img width="864" height="1232" alt="'+face.alt+'" src="'+face.src+'"></span></span><span class="cover-label">'+(back?'Return to cover':'Open the book →')+'</span></a>'
 }else if(next===1)html='<small>Project Odisha</small><h1>'+escape(book.title)+'</h1><p>By '+escape(book.author)+'</p>'+book.description.map(p=>'<p>'+escape(p)+'</p>').join('')+'<p><a href="#home">Contents →</a></p>';
 else if(next===2)html=contents();
 else if(c){
 try{html=await chapter(c)}catch{html='<h2>Unable to open this chapter</h2><button id="retry">Try again</button> · <a href="'+c.route+'">Read the scrolling chapter</a>'}
 }else html='<h1>About the author</h1><img class="portrait" src="'+book.portrait.src+'" alt="'+book.author+'"><p>'+escape(book.authorBio)+'</p>';
 if(!current())return;
 const old=capture(),dir=next-idx,focusWasInMain=main.contains(root.activeElement);
 stateHash=requestedHash;
 idx=next;page=0;readingPosition=null;
 main.className=cover?'':'open';
 main.innerHTML=cover?html:trim+'<div class="sheet"><article lang="en" id="flow">'+html+'</article></div>';
 flow=$('#flow');
 $('#plain').hidden=false;$('#plain').href=c?c.route:'#contents';
 $('#prev').disabled=!idx;$('#forward').disabled=back;$('#count').textContent=back?'Back cover':'';
 if($('#retry'))$('#retry').onclick=render;
 if(wasHidden)$('header a').focus();
 if(flow){
  for(const img of flow.querySelectorAll('img'))img.loading='eager';
  // Register globally, but wait for the Odia-only face before measuring any pages.
  await document.fonts.load('17px "Cinema Chapakala Odia"','ଓଡ଼ିଆ').catch(()=>[]);
  if(!current())return;
  await document.fonts.ready;
  if(!current())return;
  await Promise.all([...flow.querySelectorAll('img')].map(img=>img.decode().catch(()=>{})));
  if(!current())return;
  indexPassages();layout(n);
  const match=fragment?.match(/^(.*)~(\d+)$/);
  const position=fragment?{anchor:localId(match?match[1]:fragment),offset:match?Number(match[2]):0}:null;
  if(!position||!revealPosition(position))savePosition();
  flip(old,dir);
  if(focusWasInMain&&!fragment){restoring=true;const destination=!n||n==='0'?flow.querySelector('h1,h2'):main;if(destination){destination.tabIndex=-1;destination.focus({preventScroll:true})}restoring=false}
 }
 busy=false;main.removeAttribute('aria-busy');host.dataset.readerReady='true';
}
function turn(d){
 if(host.hidden||busy||location.hash!==stateHash)return;
 if(!flow||page+d<0||page+d>=total){go(idx+d,d<0?'end':0);return}
 const old=capture();layout(page+d);savePosition();flip(old,d);
}
$('#prev').onclick=()=>turn(-1);$('#forward').onclick=()=>turn(1);
function reveal(el,{focus=false,save=true}={}){return revealPosition({anchor:el.id,offset:0},{focus,save})}
root.addEventListener('click',e=>{
 const a=e.target.closest('a'),href=a?.getAttribute('href');
 if(!href?.startsWith('#')||!flow)return;
 const id=localId(href.slice(1)),target=root.getElementById(id);
 const isReturn=a.hasAttribute('data-footnote-backref')||a.classList.contains('data-footnote-backref');
 const note=a.closest('li[id]')?.id||a.closest('[data-footnotes] [id]')?.id;
 if(isReturn){
  e.preventDefault();
  const destination=noteReturns.get(keys[idx]+'@'+note);
  if(destination&&revealPosition(destination,{focus:true}))return;
  if(target&&flow.contains(target)){reveal(target,{focus:true});return}
  // A missing legacy return target cannot close the book.
  if(readingPosition)revealPosition(readingPosition,{focus:true});
  return;
 }
 if(target&&flow.contains(target)){
  e.preventDefault();
  if(a.hasAttribute('data-footnote-ref')){
   if(!a.id)a.id='reader-citation-'+[...flow.querySelectorAll('[data-footnote-ref]')].indexOf(a);
   noteReturns.set(keys[idx]+'@'+target.id,{anchor:a.id,offset:0});
  }
  reveal(target,{focus:true});return;
 }
 // Reader destinations and the explicit scrolling index remain navigable.
 if(keys.includes(id.split('@')[0].split('/')[0])||id==='contents')return;
 e.preventDefault();$('#count').textContent='Reference unavailable here · use Scroll for the original chapter';
});
root.addEventListener('focusin',e=>{
 if(restoring||busy||!flow?.contains(e.target))return;
 const box=$('.sheet').getBoundingClientRect();
 if(![...e.target.getClientRects()].some(rect=>visibleRect(rect,box))&&e.target.id)reveal(e.target);
});
let scrollFrame=0;
root.addEventListener('scroll',e=>{
 if(restoring||busy||!e.target.matches?.('.article-table,.cinema-table-scroll'))return;
 const region=e.target,expected=restoredTableScroll.get(region);
 if(expected&&region.scrollTop===expected.top&&region.scrollLeft===expected.left)return;
 restoredTableScroll.delete(region);
 const token=seq;
 cancelAnimationFrame(scrollFrame);scrollFrame=requestAnimationFrame(()=>{if(token===seq&&!busy)savePosition(positionAtStart(region))});
},true);
window.addEventListener('keydown',e=>{
 const target=e.composedPath()[0];
 if(host.hidden||e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return;
 if(e.key==='Escape'){location.hash='contents';return}
 if(target.closest?.('input,textarea,select,[contenteditable],.article-table,.cinema-table-scroll'))return;
 if(['ArrowLeft','ArrowRight','PageUp','PageDown'].includes(e.key)){e.preventDefault();turn(['ArrowLeft','PageUp'].includes(e.key)?-1:1)}
});
let touch;
root.addEventListener('touchstart',e=>touch=e.touches.length===1&&!e.composedPath()[0].closest?.('.article-table,.cinema-table-scroll,input,textarea,select')?e.touches[0]:null,{passive:true});
root.addEventListener('touchend',e=>{
 if(!touch||e.touches.length)return;
 const dx=touch.clientX-e.changedTouches[0].clientX,dy=touch.clientY-e.changedTouches[0].clientY;touch=null;
 if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.6)turn(Math.sign(dx))
},{passive:true});
window.addEventListener('hashchange',render);
window.addEventListener('resize',()=>{
 cancelAnimationFrame(resizeFrame);
 resizeFrame=requestAnimationFrame(()=>{if(!flow||busy||location.hash!==stateHash)return;settle();const saved=readingPosition;layout();if(saved)revealPosition(saved);else savePosition()});
});
render();

})();
