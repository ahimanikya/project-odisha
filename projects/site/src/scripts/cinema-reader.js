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
function layout(n=page){
 if(!flow)return;
 flow.style.setProperty('--reader-page-height',flow.clientHeight+'px');
 const style=getComputedStyle(flow);
 pitch=parseFloat(style.width)+parseFloat(style.columnGap);
 const last=flow.lastElementChild;
 const rects=last.getClientRects();
 const end=rects[rects.length-1];
 const extent=end?end.left-flow.getBoundingClientRect().left+1:0;total=1+Math.floor(extent/pitch);
 page=n==='end'?total-1:Math.max(0,Math.min(total-1,Number(n)||0));
 flow.style.transform='translateX('+(-page*pitch)+'px)';
 const bars=main.querySelectorAll(':scope > .trim'),c=chapters[idx-3];
 bars[0].textContent=small()&&c?'Chapter '+c.number:'Odia Cinema';
 bars[1].textContent=c?.title||['','Title','Contents'][idx]||'About the author';
 const first=page*(small()?1:2)+1;
 bars[2].textContent=first;
 bars[3].textContent=extent>=page*pitch+pitch*.5?first+1:'';bars[3].style.visibility=bars[3].textContent?'visible':'hidden';
 $('#count').textContent=(c?'Ch. '+c.number+' · ':'')+(page+1)+' / '+total;
}
function go(i,n=0){
 if(i<0||i>=keys.length)return;
 location.hash=keys[i]+(n?'/'+n:'')
}
async function render(){
 const token=++seq;
 const [hashKey,n]=location.hash.slice(1).split('/');
 const [key,fragment]=hashKey.split('@');
 const next=key?keys.indexOf(key):0;
 const wasHidden=host.hidden;
 host.hidden=next<0;
 document.documentElement.style.overflow=host.hidden?'':'clip';
 for(const el of document.body.children)if(el!==host&&!['SCRIPT','STYLE'].includes(el.tagName))el.inert=!host.hidden;
 if(host.hidden){settle();flow=null;busy=false;const fallback=document.getElementById(key);fallback?.scrollIntoView();fallback?.focus({preventScroll:true});return}
 const c=chapters[next-3],back=next===keys.length-1,cover=!next||back;
 let html='';
 busy=true;$('#count').textContent='Opening…';
 if(cover){
 const face=back?book.backCover:book.cover;
 html='<a class="cover" href="'+(back?'#cover':'#title')+'"><span class="book-object"><span class="board"></span><span class="paper"></span><span class="binding"></span><span class="book-front"><img width="864" height="1232" alt="'+face.alt+'" src="'+face.src+'"></span></span><span class="cover-label">'+(back?'Return to cover':'Open the book →')+'</span></a>'
 }else if(next===1)html='<small>Project Odisha</small><h1>'+escape(book.title)+'</h1><p>By '+escape(book.author)+'</p>'+book.description.map(p=>'<p>'+escape(p)+'</p>').join('')+'<p><a href="#home">Contents →</a></p>';
 else if(next===2)html=contents();
 else if(c){
 try{html=await chapter(c)}catch{html='<h2>Unable to open this chapter</h2><button id="retry">Try again</button> · <a href="'+c.route+'">Read the scrolling chapter</a>'}
 }else html='<h1>About the author</h1><img class="portrait" src="'+book.portrait.src+'" alt="'+book.author+'"><p>'+escape(book.authorBio)+'</p>';
 if(token!==seq)return;
 const old=capture(),dir=next-idx;
 const focusWasInMain=main.contains(root.activeElement);
 
 idx=next;busy=false;page=0;
 main.className=cover?'':'open';
 main.innerHTML=cover?html:trim+'<div class="sheet"><article lang="en" id="flow">'+html+'</article></div>';
 flow=$('#flow');
 $('#plain').hidden=false;
 $('#plain').href=c?c.route:'#contents';
 $('#prev').disabled=!idx;$('#forward').disabled=back;
 $('#count').textContent=back?'Back cover':'';
 if($('#retry'))$('#retry').onclick=render;
 if(wasHidden)$('header a').focus();
 if(flow){
 for(const img of flow.querySelectorAll('img')){img.loading='eager';img.onload=()=>{if(token===seq)layout()}}
 await document.fonts.ready;
 if(token!==seq)return;
 await Promise.all([...flow.querySelectorAll('img')].map(img=>img.decode().catch(()=>{})));
 if(token!==seq)return;
 layout(n);
 if(fragment){const target=root.getElementById(decodeURIComponent(fragment));if(target)reveal(target)}
 flip(old,dir);
 if(focusWasInMain&&!fragment){const destination=!n||n==='0'?flow.querySelector('h1'):main;destination.tabIndex=-1;destination.focus({preventScroll:true})}
 }
}
function turn(d){
 if(host.hidden||busy)return;
 if(!flow||page+d<0||page+d>=total){go(idx+d,d<0?'end':0);return}
 const old=capture();layout(page+d);flip(old,d);
 history.replaceState(null,'','#'+keys[idx]+'/'+page)
}
$('#prev').onclick=()=>turn(-1);$('#forward').onclick=()=>turn(1);
function reveal(el){
 const x=el.getBoundingClientRect().left-flow.getBoundingClientRect().left;
 layout(Math.floor((x+1)/pitch));
}
root.addEventListener('click',e=>{
 const a=e.target.closest('a'),href=a?.getAttribute('href');
 if(!href?.startsWith('#')||!flow)return;
 const target=root.getElementById(href.slice(1));
 if(!target||!flow.contains(target))return;
 e.preventDefault();reveal(target);target.tabIndex=-1;target.focus({preventScroll:true})
});
root.addEventListener('focusin',e=>{if(flow?.contains(e.target))reveal(e.target)});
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
window.addEventListener('resize',()=>{settle();const fraction=page/Math.max(1,total-1);layout();layout(Math.round(fraction*(total-1)))});
render();

})();
