import spine from '../../tools/lp-odisha-spine.webp?url';
(()=>{
const book=JSON.parse(document.getElementById('culture-manifest').textContent);
const host=document.createElement('div');
host.id='odisha-reader';
host.style.setProperty('--culture-spine', 'url("'+spine+'")');
host.hidden=true;
document.body.append(host);
const root=host.attachShadow({mode:'open'});
root.innerHTML="<style>\n*{box-sizing:border-box}.volume{margin:auto;width:min(92vw,1420px);height:100dvh;display:grid;grid-template-rows:8% 82% 10%;background:repeating-linear-gradient(90deg,#fff1 0,transparent 1px,transparent 4px),radial-gradient(ellipse at top,#14294b,#03132e);color:#fff2d8;font:18px Georgia,serif}header,footer,.tools{display:flex;align-items:center;justify-content:space-between;gap:1em}a,button{color:inherit;font:inherit;text-decoration:none;background:none;border:0;padding:0;cursor:pointer}button:disabled{opacity:.35;cursor:default}a:hover,button:hover{text-decoration:underline}button{min-height:36px}header a:first-child{font-weight:bold}footer>*{flex:1}footer div{text-align:center}footer button:first-child{text-align:left}footer button:last-child{text-align:right}#count{font-size:.86em;margin-left:1em;opacity:.82}\nmain{position:relative;min-height:0;--pad:clamp(24px,3.7vw,62px);--ink:#142b50;color:#202938;--paper:#faf5e8}main.open{background:linear-gradient(90deg,#b29772,#f2eada 2%,var(--paper) 40%,#eee3ce 47%,#ba9e7c 49.4%,#70543d 50%,#d1bfa1 50.7%,#f6efde 53%,var(--paper) 60%,#f2eada 98%,#b29772);box-shadow:0 2px #947e5a,0 4px #e7d7b9,0 14px 24px #16090977}\n.sheet{position:absolute;inset:6.5% var(--pad);overflow:clip;scrollbar-width:thin;scrollbar-color:#9c644555 transparent;font:clamp(17px,1.46vw,22px)/1.54 Georgia,serif;overflow-wrap:anywhere}\n.trim{position:absolute;width:42%;left:4%;display:flex;align-items:center;justify-content:center;gap:10px;color:#142b50;font-size:16px;height:6%}.trim:nth-child(even){left:54%}.trim:nth-child(n+3){bottom:0}\n#flow{height:100%;column-count:2;column-fill:auto;column-gap:calc(2 * var(--pad));overflow:clip;outline:none}\n#flow.odd:after{content:\" \";display:block;break-before:column;height:1px}h1,h2,h3,p{margin:0 0 .65em}h1,h2,h3{color:var(--ink);line-height:1.1;break-after:avoid}h1{font-size:1.85em;letter-spacing:-.03em}h2{font-size:1.22em;margin-top:.65em}h3{font-size:1.08em}p{orphans:2;widows:2}sup{line-height:0;font-size:.68em;margin-left:.15em}sup a,.sheet p a,dialog a{color:var(--ink);text-decoration:underline}small{display:block;color:#142b50;letter-spacing:.17em;font:600 11px/1.6 system-ui;text-transform:uppercase;margin-bottom:1em}\n.spread{display:grid;grid-template-columns:1fr 1fr;gap:calc(2 * var(--pad));height:100%}.plate{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:1em;color:var(--ink);min-height:0}.plate img{width:32%;max-height:47%;object-fit:contain}.plate .author{padding:5px;border:4px double #b08739;width:auto;max-width:65%;object-fit:cover}.plate h1{font-size:clamp(28px,3.5vw,58px)}.plate b{font-size:1.3em}.plate i{font-size:1.65em}.inside{overflow:clip;scrollbar-width:thin}.toc{display:flex;flex-direction:column;font-size:clamp(15px,1.28vw,21px)}.toc a{display:flex;align-items:center;gap:.7em;flex:1;border-bottom:1px solid #b59d7b88;padding:.18em 0;line-height:1.2}.toc a:after{content:'›';margin-left:auto}.toc span{font:italic .9em Georgia;color:#142b50}.toc h1{margin:0 0 .25em}\n.cover{display:flex;height:100%;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:#fff2d8}.cover img{max-height:91%;max-width:96%;object-fit:contain;box-shadow:0 12px 22px #14070466}\ndialog{width:min(650px,92vw);max-height:85dvh;background:#fcf6e9;color:#202938;--ink:#142b50;border:1px solid #b69870;box-shadow:0 10px 60px #0006;line-height:1.5;padding:26px;overflow-wrap:anywhere}dialog::backdrop{background:#160a0abf}dialog button{float:right;color:#142b50}dialog.big{width:95vw}dialog.big img{width:1500px;max-width:none}table{border-collapse:collapse;font-size:.86em}td,th{padding:.4em;border:1px solid #ceb994}.table-scroll{overflow:clip;margin-bottom:1em}.sheet p img{width:100%;height:auto;cursor:zoom-in}.archive-reference{color:#725e51;text-decoration:underline dotted}summary{cursor:pointer;padding:.5em 0}summary strong{margin-right:.6em}details{border-bottom:1px solid #ccbba5}summary span{font-size:.9em}\n@media(max-width:800px){.volume{width:96vw;font-size:15px}header,footer{padding:0 6px}.tools{gap:10px}.spread{display:block}.plate{display:none}.inside{height:100%}#flow{column-count:1}.trim:nth-child(even){display:none}.trim{width:84%;left:8%}main.open{background:linear-gradient(90deg,#d6c3a2,var(--paper) 5%,#f5eddb)}footer div{flex:1.35}#count{display:block;margin:0}.toc{font-size:16px}.toc a{min-height:34px}.sheet{font-size:17px}.single .sheet,.scroll .sheet{padding:0}header a:first-child{font-size:14px}.plate{display:none}.spread:has(.author) .plate{display:flex;gap:8px;margin-bottom:1em}.spread:has(.author) .plate img{width:100px}.spread:has(.author) .plate i{display:none}.spread:has(.author) .inside{height:auto;overflow:visible}}\n@media(max-height:540px){.volume{grid-template-rows:40px 1fr 44px}.trim{display:none}.plate img{max-height:32%}.plate{gap:.3em}}\n.volume,main,.sheet,.inside{overflow:clip;overscroll-behavior:none}\n.volume{touch-action:pan-y pinch-zoom}\nbutton[hidden]{display:none}\n#flow{overflow:visible;position:relative;column-fill:auto;height:100%;transition:none}\n.plate{height:100%;break-after:column;break-inside:avoid}\n.plate img.author{width:min(78%,39dvh);height:auto;max-height:68%;object-fit:contain;border:0;padding:0;mix-blend-mode:multiply}\n.plate b{font-size:clamp(18px,2vw,29px);font-weight:normal}\n.plate i{font-size:20px}.toc{display:block;height:auto;overflow:visible}\n.toc a{break-inside:avoid;padding:.3em 0;min-height:0}.toc h1{margin-bottom:.4em}\n.sheet p img{display:block;max-height:54dvh;object-fit:contain;break-inside:avoid}\n.entry{border-top:1px solid #ae8d644f;padding-top:.6em;font-size:.92em}.entry strong{color:var(--ink);font-size:.9em}\n#flow a{color:var(--ink);text-decoration:underline;text-underline-offset:2px}#flow .toc a{text-decoration:none}\n#flow .toc a:hover{text-decoration:underline}\n#flow .source{padding-top:.5em;border-top:1px solid #b08739}\n#flow .source a{text-decoration:none}\n#flow li{margin-bottom:.4em}\n#flow p{line-height:1.5}\n#flow .table-scroll{overflow:visible}\n#flow .map-view{display:grid;height:100%;place-items:center;overflow:clip}\n.map-view img{width:100%;height:100%;object-fit:contain}\n#zoom{position:fixed;inset:0;background:#03132ef7;z-index:5;display:grid;grid-template-rows:1fr 56px;place-items:center}\n#zoom div{width:96vw;height:calc(100dvh - 65px);overflow:clip;position:relative}\n#zoom img{width:100%;height:100%;object-fit:contain;transform-origin:0 0}\n#zoom nav{display:flex;gap:1.5em;align-items:center}\n@media(max-width:800px){.plate{display:flex}.plate img.author{width:min(92%,44dvh)}.plate b{font-size:22px}.toc a{min-height:0;padding:.48em 0}.sheet{inset-inline:21px}main{--pad:21px}header .tools{font-size:13px}#count{font-size:12px}}\n@media(max-height:540px){.plate img.author{width:31dvh;max-height:50%}.plate i{display:none}.sheet{inset-block:3%}.toc a{padding:.2em 0}.sheet{font-size:16px}}\n@media(prefers-reduced-motion:reduce){#flow{transition:none}}\n.toc.inside{overflow:visible;height:auto}#flow .plate{break-inside:avoid;break-after:column}#flow .plate img.author{aspect-ratio:1/1}\n\n:host{all:initial;position:fixed;inset:0;display:block;background:#03132e;z-index:2147483600;color-scheme:light}\n.volume{background:none}\n:host{background:radial-gradient(ellipse at top,#14294b,#03132e)}\n.sheet{overflow:clip}\n@media(max-width:800px){.tools{gap:9px}header a:first-child{font-size:14px}header svg{display:none}footer button{font-size:14px}}\n@media(max-width:360px){header .tools{gap:6px;font-size:12px}header a:first-child{font-size:13px}}\n@media(max-height:480px){.cover img{max-height:80%}}\n#flow .toc a{color:#202938}\n#flow img{max-width:100%}\n#flow .plate img.author{width:min(76%,39dvh)}\n#flow .plate{height:99.7%}\n#flow .plate b{line-height:1.2}\n#flow .toc{break-inside:auto}\n#flow .toc a{break-inside:avoid}\n#flow .plate h1{font-size:clamp(24px,3.5vw,44px)}\n#flow a:focus-visible{outline:2px solid #142b50}\n\n.cover{perspective:1800px;gap:0;justify-content:space-evenly;text-decoration:none}\n.cover:hover{text-decoration:none}\n.book-object{position:relative;display:block;height:min(69dvh,107vw,900px);aspect-ratio:864/1232;transform-style:preserve-3d;transform:rotateX(-5deg) rotateY(21deg);--depth:min(6.9dvh,10.7vw,90px);transition:transform .85s cubic-bezier(.22,.61,.36,1)}\n.cover .book-object img{display:block;width:100%;height:100%;max-width:none;max-height:none;object-fit:fill;box-shadow:none;border-radius:1px 4px 4px 1px}\n.book-front,.binding,.paper,.board{display:block;position:absolute;inset:0}\n.book-front{background:#142b50;border-radius:1px 4px 4px 1px;box-shadow:1px 2px 2px #180e0b88}\n.book-front:after{content:'';position:absolute;inset:0;box-shadow:inset 0 1px 1px #fff6,inset 1px 0 #fff5; background:linear-gradient(90deg,#27090045,transparent 2%,#2b080321 3%,#ffffff0e 4%,transparent 5%)}\n.binding{width:calc(var(--depth) + .4px);transform-origin:left center;transform:rotateY(-90deg) translateX(-100%);background:#142b50 var(--culture-spine) center/100% 100%;box-shadow:inset 0 0 7px #16060299}\n.binding:after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,#1c09055e,#f9ce8c14 30%,#21090133 83%,#15060688)}\n.paper{height:var(--depth);inset:2px 1.5% auto 1.1%;transform-origin:center top;transform:rotateX(90deg) translateY(-100%);background:repeating-linear-gradient(0deg,#d9c4a1 0 1px,#f4e5c7 1px 3px);box-shadow:inset 0 1px 4px #30110199}\n.board{background:#142b50;transform:translateZ(calc(-1 * var(--depth)));box-shadow:-12px 18px 26px #1406048c,0 4px 7px #13050280}\n.cover-label{display:block;padding-top:6px;font-size:1.04em}\n@media(max-height:540px){.book-object{height:55dvh;--depth:5.5dvh}}\n@media(prefers-reduced-motion:no-preference){\n.book-object{animation:openShelf 1.35s ease-out both}\n@keyframes openShelf{from{transform:translateY(5px) rotateX(-7deg) rotateY(29deg)}to{transform:rotateX(-5deg) rotateY(21deg)}}\n}\n@media(hover:hover) and (prefers-reduced-motion:no-preference){.cover:hover .book-object{animation-fill-mode:backwards;transform:rotateX(-3deg) rotateY(15deg)}}\n\nmain.open{--ink:#142b50;--paper:#f6ecd5;color:#202938;--type:Baskerville,\"Palatino Linotype\",\"Book Antiqua\",Palatino,Georgia,serif}\nmain.open:after{content:'';pointer-events:none;position:absolute;inset:0;background:repeating-linear-gradient(24deg,#8d662407 0,transparent 1px,transparent 4px)}\n.open .sheet{font-family:var(--type);font-kerning:normal;text-shadow:0 .55px .25px #fff9,0 0 .32px #3d1d0c66}\n.open .trim{color:#142b50;gap:.9em;font:normal 13px var(--type);letter-spacing:.09em}\n.open .trim:nth-child(-n+2){text-transform:uppercase;font-size:clamp(10px,1vw,13px);letter-spacing:.15em;white-space:nowrap}\n\n.open .trim:nth-child(n+3){font-size:15px;font-variant-numeric:oldstyle-nums}\n\n#flow h1,#flow .plate b{text-align:center;text-wrap:balance;letter-spacing:-.023em;text-shadow:0 .8px .3px #fff9,.25px .2px .42px #4e190d80}\n#flow h1:after{content:'';display:block;width:3.9em;height:.86em;margin:.32em auto 0;background:url(\"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20144%2032%22%20fill%3D%22%23996e23%22%3E%3Cg%20transform%3D%22translate%2872%2016%29%22%3E%3Ccircle%20r%3D%2213%22%20fill%3D%22none%22%20stroke%3D%22%2393691e%22%20stroke-width%3D%221.5%22%2F%3E%3Ccircle%20r%3D%2210.7%22%20fill%3D%22none%22%20stroke%3D%22%2393691e%22%20stroke-width%3D%22.65%22%2F%3E%3Ccircle%20r%3D%223.1%22%20fill%3D%22%23142b50%22%2F%3E%3Cpath%20transform%3D%22rotate%280%29%22%20d%3D%22M0%202L1.4%206%200%2011-1.4%206Z%22%2F%3E%3Cpath%20transform%3D%22rotate%2845%29%22%20d%3D%22M0%202L1.4%206%200%2011-1.4%206Z%22%2F%3E%3Cpath%20transform%3D%22rotate%2890%29%22%20d%3D%22M0%202L1.4%206%200%2011-1.4%206Z%22%2F%3E%3Cpath%20transform%3D%22rotate%28135%29%22%20d%3D%22M0%202L1.4%206%200%2011-1.4%206Z%22%2F%3E%3Cpath%20transform%3D%22rotate%28180%29%22%20d%3D%22M0%202L1.4%206%200%2011-1.4%206Z%22%2F%3E%3Cpath%20transform%3D%22rotate%28225%29%22%20d%3D%22M0%202L1.4%206%200%2011-1.4%206Z%22%2F%3E%3Cpath%20transform%3D%22rotate%28270%29%22%20d%3D%22M0%202L1.4%206%200%2011-1.4%206Z%22%2F%3E%3Cpath%20transform%3D%22rotate%28315%29%22%20d%3D%22M0%202L1.4%206%200%2011-1.4%206Z%22%2F%3E%3C%2Fg%3E%3Cg%20transform%3D%22%22%3E%3Cpath%20d%3D%22M1%2016l3-2%203%202-3%202zM9%2016l22-1v2zM33%2016l6-6%206%206-6%206zM47%2016l4-4%204%204-4%204z%22%2F%3E%3Cpath%20fill%3D%22%23fbf4df%22%20d%3D%22M36%2016l3-3%203%203-3%203z%22%2F%3E%3Cpath%20fill%3D%22%23142b50%22%20d%3D%22M20%2012q6-6%2013%201-8%201-13-1m0%208q6%206%2013-1-8-1-13%201%22%2F%3E%3C%2Fg%3E%3Cg%20transform%3D%22translate%28144%200%29%20scale%28-1%201%29%22%3E%3Cpath%20d%3D%22M1%2016l3-2%203%202-3%202zM9%2016l22-1v2zM33%2016l6-6%206%206-6%206zM47%2016l4-4%204%204-4%204z%22%2F%3E%3Cpath%20fill%3D%22%23fbf4df%22%20d%3D%22M36%2016l3-3%203%203-3%203z%22%2F%3E%3Cpath%20fill%3D%22%23142b50%22%20d%3D%22M20%2012q6-6%2013%201-8%201-13-1m0%208q6%206%2013-1-8-1-13%201%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E\") center/contain no-repeat}\n#flow .plate h1:after,#flow .toc h1:after{display:none}\n#flow small{font:normal .74em/1.25 var(--type);letter-spacing:.2em;text-align:center;margin:.8em 0;color:var(--ink)}\n#flow.story>h2{font-style:italic;font-weight:normal;text-align:center;text-wrap:balance}\n#flow.story>p{margin:0;text-align:justify;hyphens:auto;orphans:2;widows:2}\n#flow.story>p+p{text-indent:1.35em}\n#flow.story>p:first-of-type:first-letter{float:left;font:700 3.45em/.84 var(--type);padding:.065em .065em 0 0;color:var(--ink)}\n#flow.story sup a{text-decoration:none;color:#142b50}\n#flow .plate img.author{mix-blend-mode:multiply}\n#flow .toc a:after{content:none}\n#flow .toc a{border-bottom:1px dotted #b0873979}\n@media(max-width:800px){#flow.story>p{text-align:start}.open .trim:nth-child(-n+2){font-size:10px;letter-spacing:.08em}}\n@media(max-height:540px){#flow small{margin:0 0 .35em}#flow h1:after{display:none}}\n.article-credit{margin:1.05em 0 1.9em;padding:.65em 0 0;border-top:1px solid #b08739;color:#604938;font:normal .86em/1.39 Georgia,serif;text-align:left;overflow-wrap:anywhere}.article-credit strong{font-weight:normal;letter-spacing:.05em;font-variant:small-caps;color:#142b50}.article-credit>div{break-inside:avoid;margin:0 0 .36em;padding-left:1em;text-indent:-1em}.article-credit>div:first-child{break-before:avoid}#flow p:has(+.article-credit){break-after:avoid}#flow .cc-memory{font-size:.94em;line-height:1.42}#flow .cc-memory h2{margin:.45em 0 1em;text-align:center}#flow .cc-memory small{display:block;text-align:center}#flow .cc-memory p{margin:.7em 0}#flow .cc-memory p:has(em){text-align:center}\n:host([hidden]){display:none}\n#flow figure{margin:1em 0;break-inside:avoid}\n#flow figure img{display:block;width:100%;height:auto;max-height:31dvh;object-fit:contain}\n#flow figcaption,#flow li{font: .85em/1.4 Georgia,serif;margin-bottom:.6em}\n#flow a{text-decoration:underline;color:#142b50}\n#flow .toc a{display:flex;gap:1em;break-inside:avoid;text-decoration:none;padding:.38em 0}\n#flow .toc h2{break-after:avoid}\n#flow .toc span{min-width:2em}\n#flow h1{overflow-wrap:anywhere}\n#flow li{break-inside:avoid}\n#flow .portrait{display:block;width:7em;height:auto;border-radius:50%;margin:1em auto}\n@media(max-height:520px){#flow figure{break-inside:auto}}\n@media(max-width:500px){header,.tools{gap:.65em;font-size:15px}footer{font-size:14px;gap:.25em}#count{display:block;margin:0}}\n\nheader>a,.cover-label,footer a{color:#ffda84}\n\n\n#flow h1:after,.trim,#flow small{color:#765515}\n#flow a:focus-visible,button:focus-visible,a:focus-visible{outline:2px solid currentColor;outline-offset:3px}\n.open .trim:nth-child(-n+2){white-space:normal;text-align:center;text-wrap:balance;line-height:1.1}\n.open .trim:nth-child(n+3):before,.open .trim:nth-child(n+3):after{content:\"\";width:5px;height:5px;transform:rotate(45deg);background:#a57827;box-shadow:1px 1px #fff9}\n#flow .toc a{border:0}\n#flow .toc span{color:#795618;font-variant-numeric:oldstyle-nums}\n#flow .culture-section h2{color:#142b50;font-variant:small-caps;letter-spacing:.025em}\n</style><div class=\"volume\"><header><a href=\"#cover\"><svg width=\"27\" height=\"18\" viewBox=\"0 0 32 22\" style=\"vertical-align:middle;margin-right:8px\"><path d=\"M1 2Q8 0 16 5Q24 0 31 2V19Q24 17 16 21Q8 17 1 19ZM16 5V21M4 7L12 9M20 9L28 7M4 11L12 13M20 13L28 11\" fill=\"none\" stroke=\"currentColor\"/></svg>Odisha</a><div class=tools><a href=\"#contents\">Index</a><a id=plain hidden>Scroll</a><a href=\"/books/#odisha-culture\" >Books ↗</a></div></header>\n<main></main><footer><button id=prev>← Previous</button><div><a href=\"#home\">Contents</a><span id=count aria-live=\"polite\"></span></div><button id=forward>Next →</button></footer>\n</div>";
const companionStyle=document.createElement('style');
companionStyle.textContent=`
#flow .companion img{max-height:20dvh;width:auto;max-width:100%;height:auto;cursor:inherit;margin:.5em 0}
#flow .companion p{break-inside:avoid}
#flow .culture-rights{font-size:.9em;line-height:1.45}
#flow .portrait{aspect-ratio:1;object-fit:contain}
`;
root.append(companionStyle);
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
 const r=await fetch(book.route+c.slug+'/');
 if(!r.ok)throw Error();
 const t=document.createElement('template');t.innerHTML=await r.text();
 const prose=t.content.querySelector('.culture-prose'),refs=t.content.querySelector('#references');
 if(!prose||!refs)throw Error();
 // Include the same companion passages and citation anchors as the scrolling edition.
 const companions=[...t.content.querySelectorAll('.culture-reading > section.culture-section')];
 for(const section of companions){
  for(const el of section.querySelectorAll('style,script'))el.remove();
  section.classList.add('companion');
 }
 const html='<small>Chapter '+c.number+' · Part '+c.part+'</small><h1 id="chapter-title">'+escape(c.title)+'</h1><p><em>'+t.content.querySelector('.culture-subtitle').innerHTML+'</em></p>'+prose.innerHTML+companions.map(s=>s.outerHTML).join('')+refs.outerHTML;
 cache.set(c.slug,html);return html
}
// Bookmarks refer to a character in the chapter, independent of the column layout.
let position='start',lines=[],extent=0;
function pageAt(left){return Math.max(0,Math.floor((left+1)/pitch))}
function measure(){
 const style=getComputedStyle(flow);
 pitch=parseFloat(style.width)+parseFloat(style.columnGap);
 const origin=flow.getBoundingClientRect().left;
 const walker=document.createTreeWalker(flow,NodeFilter.SHOW_TEXT);
 const range=document.createRange();
 lines=[];extent=0;
 let offset=0,node;
 while((node=walker.nextNode())){
  if(node.data.trim()){
   range.selectNodeContents(node);
   for(const rect of range.getClientRects()){
    if(!rect.width)continue;
    const x=rect.left-origin;
    extent=Math.max(extent,x);
    const spread=pageAt(x);
    if(!lines[spread])lines[spread]={node,offset};
   }
  }
  offset+=node.length;
 }
 for(const img of flow.querySelectorAll('img'))extent=Math.max(extent,img.getBoundingClientRect().left-origin);
 total=pageAt(extent)+1;
}
function characterPage(node,i){
 const r=document.createRange();
 r.setStart(node,i);r.setEnd(node,i+1);
 return pageAt(r.getBoundingClientRect().left-flow.getBoundingClientRect().left)
}
function bookmark(){
 const line=lines[page];
 if(!line)return String(page);
 let lo=0,hi=line.node.length-1;
 while(lo<hi){
  const mid=Math.floor((lo+hi)/2);
  if(characterPage(line.node,mid)<page)lo=mid+1;else hi=mid;
 }
 return 't'+(line.offset+lo);
}
function resolve(value){
 if(value==='end')return total-1;
 if(/^t[0-9]+$/.test(value)){
  let n=Number(value.slice(1));
  const it=document.createTreeWalker(flow,NodeFilter.SHOW_TEXT);
  let node;
  while((node=it.nextNode())){
   if(n<node.length)return characterPage(node,n);
   n-=node.length;
  }
  return 0
 }
 return Math.max(0,Math.min(total-1,Math.floor(Number(value))||0));
}
function save(){
 position=bookmark();
 history.replaceState(history.state,'','#'+keys[idx]+'/'+position);
}
function reflow(){
 if(!flow||busy||host.hidden)return;
 measure();layout(position);
}
function layout(n=page){
 if(!flow)return;
 page=resolve(n);
 flow.style.transform='translateX('+(-page*pitch)+'px)';
 const bars=main.querySelectorAll(':scope > .trim'),c=chapters[idx-3];
 bars[0].textContent=small()&&c?'Chapter '+c.number:'Odisha';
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
 const [key,n]=location.hash.slice(1).split('/');
 const next=key?keys.indexOf(key):0;
 host.hidden=next<0;
 document.documentElement.style.overflow=host.hidden?'':'clip';
 for(const el of document.body.children)if(el!==host&&!['SCRIPT','STYLE'].includes(el.tagName))el.inert=!host.hidden;
 if(host.hidden){settle();flow=null;busy=false;document.getElementById(key)?.scrollIntoView();return}
 const c=chapters[next-3],back=next===keys.length-1,cover=!next||back;
 let html='';
 busy=true;$('#count').textContent='Opening…';
 if(cover){
 const face=back?book.backCover:book.cover;
 html='<a class="cover" href="'+(back?'#cover':'#title')+'"><span class="book-object"><span class="board"></span><span class="paper"></span><span class="binding"></span><span class="book-front"><img width="'+face.width+'" height="'+face.height+'" alt="'+face.alt+'" src="'+face.src+'"></span></span><span class="cover-label">'+(back?'Return to cover':'Open the book →')+'</span></a>'
 }else if(next===1)html='<small>Project Odisha</small><h1>'+escape(book.title)+'</h1><p>By '+escape(book.author)+'</p>'+book.description.map(p=>'<p>'+escape(p)+'</p>').join('')+'<p><a href="#home">Contents →</a></p>';
 else if(next===2)html=contents();
 else if(c){
 try{html=await chapter(c)}catch{html='<h2>Unable to open this chapter</h2><button id="retry">Try again</button> · <a href="'+book.route+c.slug+'/">Read the scrolling chapter</a>'}
 }else html='<h1>About the author</h1><img class="portrait" src="'+book.portrait.src+'" alt="'+book.author+'"><p>'+escape(book.authorBio)+'</p>';
 if(token!==seq)return;
 const old=capture(),dir=next-idx;
 idx=next;busy=false;page=0;
 main.className=cover?'':'open';
 main.innerHTML=cover?html:trim+'<div class="sheet"><article lang="en" id="flow">'+html+'</article></div>';
 flow=$('#flow');
 $('#plain').hidden=!c;
 if(c)$('#plain').href=book.route+c.slug+'/';
 $('#prev').disabled=!idx;$('#forward').disabled=back;
 $('#count').textContent=back?'Back cover':'';
 if($('#retry'))$('#retry').onclick=render;
 if(flow){
 position=n||'start';
 for(const img of flow.querySelectorAll('img')){
  img.loading='eager';
  img.onload=()=>{if(token===seq)reflow()};
 }
 reflow();
 if(n&&/^\d+$/.test(n))save();
 if(document.fonts)document.fonts.ready.then(()=>{if(token===seq)reflow()});
 flip(old,dir)
 }
}
function turn(d){
 if(host.hidden||busy)return;
 if(!flow||page+d<0||page+d>=total){go(idx+d,d<0?'end':0);return}
 const old=capture();layout(page+d);flip(old,d);
 save()
}
$('#prev').onclick=()=>turn(-1);$('#forward').onclick=()=>turn(1);
function reveal(el){
 const x=el.getBoundingClientRect().left-flow.getBoundingClientRect().left;
 layout(pageAt(x));save();
}
let lastCitation;
root.addEventListener('click',e=>{
 const a=e.target.closest('a'),href=a?.getAttribute('href');
 if(!href?.startsWith('#')||!flow)return;
 let target=root.getElementById(href.slice(1));
 if(a.classList.contains('culture-return')&&lastCitation?.isConnected&&lastCitation.hash==='#'+a.closest('li')?.id)target=lastCitation;
 if(!target||!flow.contains(target)){
  if(a.classList.contains('culture-return')){e.preventDefault();layout(0);save()}
  return;
 }
 if(href.startsWith('#source-'))lastCitation=a;
 e.preventDefault();reveal(target);target.tabIndex=-1;target.focus({preventScroll:true})
});
root.addEventListener('focusin',e=>{if(flow?.contains(e.target))reveal(e.target)});
window.addEventListener('keydown',e=>{
 if(host.hidden||e.altKey||e.metaKey||e.ctrlKey)return;
 if(e.key==='Escape')location.hash='contents';
 if(['ArrowLeft','ArrowRight','PageUp','PageDown'].includes(e.key)){e.preventDefault();turn(['ArrowLeft','PageUp'].includes(e.key)?-1:1)}
});
let touch;
root.addEventListener('touchstart',e=>touch=e.touches.length===1?e.touches[0]:null,{passive:true});
root.addEventListener('touchend',e=>{
 if(!touch||e.touches.length)return;
 const dx=touch.clientX-e.changedTouches[0].clientX,dy=touch.clientY-e.changedTouches[0].clientY;touch=null;
 if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.6)turn(Math.sign(dx))
},{passive:true});
window.addEventListener('hashchange',render);
window.addEventListener('resize',()=>{settle();reflow()});
render();

})();
