const pagePath = document.querySelector(".cc-book")?.dataset.page || "";
const notes = [...document.querySelectorAll('.source-note')];
const allButton = document.getElementById('toggle-notes');
function syncNotes(){if(!allButton)return;const all=notes.length>0&&notes.every(n=>n.open);allButton.setAttribute('aria-expanded',String(all));allButton.textContent=all?'Collapse all notes':'Expand all notes';}
allButton?.addEventListener('click',()=>{const open=allButton.getAttribute('aria-expanded')!=='true';notes.forEach(n=>n.open=open);syncNotes();});
notes.forEach(n=>n.addEventListener('toggle',syncNotes));
function revealNote(){let id;try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}const target=document.getElementById(id);if(target?.classList.contains('source-note')){target.open=true;requestAnimationFrame(()=>{target.scrollIntoView();target.querySelector('summary').focus({preventScroll:true});});}}
document.querySelectorAll('.citation').forEach(a=>a.addEventListener('click',()=>{const n=document.querySelector(a.getAttribute('href'));if(n){n.open=true;n.querySelector('.return-note').href='#'+a.id;}}));
addEventListener('hashchange',revealNote);revealNote();
try{if(localStorage.getItem('pod-cc-large')==='true')document.documentElement.classList.add('large-text');}catch{}
const sizeButton=document.getElementById('text-size');
function syncSize(){if(sizeButton){const large=document.documentElement.classList.contains('large-text');sizeButton.setAttribute('aria-pressed',String(large));sizeButton.textContent=large?'Standard text':'Larger text';}}
sizeButton?.addEventListener('click',()=>{document.documentElement.classList.toggle('large-text');syncSize();try{localStorage.setItem('pod-cc-large',document.documentElement.classList.contains('large-text'));}catch{}});syncSize();
// A local bookmark only: no manuscript or reading history leaves the browser.
if(document.querySelector('#chapter-text')){
 const headings=[...document.querySelectorAll('#chapter-text h2')];
 function savePlace(){const h=headings.filter(h=>h.getBoundingClientRect().top<innerHeight*.35).at(-1);try{localStorage.setItem('pod-cc-place',JSON.stringify({url:pagePath+(h?'#'+h.id:''),title:document.querySelector('h1').textContent,section:h?.textContent||''}));}catch{}}
 let timer;addEventListener('scroll',()=>{clearTimeout(timer);timer=setTimeout(savePlace,250);},{passive:true});addEventListener('pagehide',savePlace);savePlace();
}
const resume=document.getElementById('resume');
if(resume){try{const saved=JSON.parse(localStorage.getItem('pod-cc-place'));if(saved&&/^\/books\/cuttack-chronicles\/[a-z0-9-]+\/(?:#[a-z0-9-]+)?$/.test(saved.url)){const a=document.createElement('a');a.href=saved.url;a.textContent='Resume '+saved.title+(saved.section?' · '+saved.section:'');resume.append(a);resume.hidden=false;}}catch{}}
document.getElementById('search-form')?.addEventListener('submit',async ev=>{
 ev.preventDefault();const query=document.getElementById('query').value.trim();const results=document.getElementById('search-results');const status=document.getElementById('search-status');results.replaceChildren();if(!query)return;status.textContent='Searching…';
 try{const response=await fetch('/assets/cuttack-chronicles/search.json');if(!response.ok)throw Error();const data=await response.json();const tokens=query.toLocaleLowerCase().split(/\s+/);const found=data.filter(p=>tokens.every(t=>p.text.toLocaleLowerCase().includes(t)));status.textContent=found.length?`${found.length} matching passages${found.length>30?' · showing the first 30':''}`:'No matching passages. Try another person, place or phrase.';found.slice(0,30).forEach(p=>{const li=document.createElement('li');const a=document.createElement('a');a.href=p.url;a.textContent=p.title;const paragraph=document.createElement('p');const start=Math.max(0,p.text.toLocaleLowerCase().indexOf(tokens[0])-75);paragraph.textContent=(start?'…':'')+p.text.slice(start,start+280)+(p.text.length>start+280?'…':'');li.append(a,paragraph);results.append(li);});}catch{status.textContent='Search could not load. You can still use the chapter contents and your browser’s Find command.';}
});
