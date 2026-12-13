import {createSiteSearch,loadSiteSearch,safeSearchRoute,SEARCH_PAGE_SIZE} from './site-search.mjs';

// The discovery controller owns URL/history and composition; this view owns async
// loading and bounded, text-only results. No indexed HTML is inserted into the DOM.
export function bindSiteSearch(doc=document,{load=loadSiteSearch,pageSize=SEARCH_PAGE_SIZE}={}){
 const panel=doc.querySelector('#site-search-panel');if(!panel)return null;
 const list=doc.querySelector('#site-search-results'),status=doc.querySelector('#result-count');
 const retry=doc.querySelector('#site-search-retry'),more=doc.querySelector('#site-search-more'),progress=doc.querySelector('#site-search-progress');
 let engine,pending,revision=0,current=null,rows=[],shown=0;
 function pendingEngine(){
  if(engine)return Promise.resolve(engine);
  if(!pending)pending=Promise.resolve().then(load).then(index=>{engine=createSiteSearch(index);return engine;}).finally(()=>{pending=null;});
  return pending;
 }
 function appendPage(){
  const fragment=doc.createDocumentFragment(),end=Math.min(shown+pageSize,rows.length);
  for(const row of rows.slice(shown,end)){
   if(!safeSearchRoute(row.href))continue;
   const item=doc.createElement('li'),heading=doc.createElement('h2'),link=doc.createElement('a');
   link.href=row.href;link.textContent=row.title;heading.append(link);item.append(heading);
   if(row.context){const context=doc.createElement('p');context.className='site-search-context';context.textContent=row.context;item.append(context);}
   if(row.description){const summary=doc.createElement('p');summary.textContent=row.description;item.append(summary);}
   fragment.append(item);
  }
  list.append(fragment);shown=end;more.hidden=shown>=rows.length;
  progress.textContent=rows.length?`Showing ${shown} of ${rows.length} results.`:'';
 }
 async function show(query,sort='collection'){
  current={query,sort};const version=++revision;
  panel.hidden=false;panel.setAttribute('aria-busy','true');retry.hidden=true;more.hidden=true;list.replaceChildren();progress.textContent='';
  status.textContent='Searching all published pages…';
  try{
   const search=await pendingEngine();if(version!==revision)return;
   rows=search(query,{sort});shown=0;
   status.textContent=`${rows.length} ${rows.length===1?'page':'pages'} found · “${query.trim()}”`;
   if(!rows.length)progress.textContent='No matching pages. Try a shorter phrase or another spelling.';
   appendPage();
   if(!rows.length)progress.textContent='No matching pages. Try a shorter phrase or another spelling.';
  }catch(error){
   if(version!==revision)return;
   status.textContent='Full-site search is unavailable right now.';
   progress.textContent='Retry, or clear your search to browse the collection. Books, series and personal writing remain available through the links below.';
   retry.hidden=false;
  }finally{if(version===revision)panel.setAttribute('aria-busy','false');}
 }
 function clear(){revision++;current=null;rows=[];shown=0;panel.hidden=true;panel.setAttribute('aria-busy','false');list.replaceChildren();retry.hidden=true;more.hidden=true;progress.textContent='';}
 retry.addEventListener('click',()=>{if(current)show(current.query,current.sort);});
 more.addEventListener('click',()=>{const firstNew=shown;appendPage();const first=list.children[firstNew]?.querySelector('a');first?.focus();});
 return {show,clear};
}
