import test from 'node:test';
import assert from 'node:assert/strict';
import {bindSiteSearch} from '../src/lib/site-search-browser.mjs';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function node(tag='div'){
 const events={},attrs=new Map();
 const value={tag,children:[],hidden:false,textContent:'',focused:false,
  addEventListener:(name,fn)=>events[name]=fn,emit:name=>events[name]?.(),
  setAttribute:(key,val)=>attrs.set(key,val),getAttribute:key=>attrs.get(key),
  append(...children){for(const child of children)if(child.tag==='#fragment')this.children.push(...child.children);else this.children.push(child);},
  replaceChildren(...children){this.children=[];this.append(...children);},
  querySelector(selector){for(const child of this.children){if(child.tag===selector)return child;const found=child.querySelector(selector);if(found)return found;}return null;},
  focus(){this.focused=true;}
 };
 Object.defineProperty(value,'innerHTML',{set(){throw Error('Search results must never use innerHTML');}});return value;
}
function fixture(load){
 const nodes=Object.fromEntries(['site-search-panel','site-search-results','result-count','site-search-retry','site-search-more','site-search-progress'].map(id=>['#'+id,node()]));
 const doc={querySelector:selector=>nodes[selector],createElement:node,createDocumentFragment:()=>node('#fragment')};
 return {nodes,view:bindSiteSearch(doc,{load,pageSize:5})};
}
function index(count=12){return {version:1,documents:Array.from({length:count},(_,id)=>[`/page-${id}/`,id===0?'<img src=x onerror=alert(1)>':`Page ${id}`,'A description','Heading','Book']),terms:{alpha:[0],beta:[1],all:Array.from({length:count},(_,i)=>i)}};}
function deferred(){let resolve,reject;const promise=new Promise((ok,no)=>{resolve=ok;reject=no;});return {promise,resolve,reject};}
test('results use text nodes, safe local links and bounded pages with reachable continuation',async()=>{
 const f=fixture(async()=>index());await f.view.show('all');
 const list=f.nodes['#site-search-results'];assert.equal(list.children.length,5);
 const links=list.children.map(item=>item.querySelector('a'));assert.ok(links.some(a=>a.textContent==='<img src=x onerror=alert(1)>'));assert.ok(links.every(a=>a.href.startsWith('/page-')));
 f.nodes['#site-search-more'].emit('click');assert.equal(list.children.length,10);assert.ok(list.children[5].querySelector('a').focused);
 f.nodes['#site-search-more'].emit('click');assert.equal(list.children.length,12);assert.equal(f.nodes['#site-search-more'].hidden,true);
 assert.equal(f.nodes['#result-count'].textContent,'12 pages found · “all”');
});
test('one pending index load serves the newest query without older results overwriting it',async()=>{
 const d=deferred();let calls=0;const f=fixture(()=>{calls++;return d.promise;});
 const first=f.view.show('alpha'),second=f.view.show('beta');await tick();assert.equal(calls,1);
 d.resolve(index());await Promise.all([first,second]);
 assert.equal(f.nodes['#site-search-results'].children[0].querySelector('a').href,'/page-1/');
 assert.equal(f.nodes['#result-count'].textContent,'1 page found · “beta”');
});
test('clearing a pending query prevents delayed results or errors from replacing browsing',async()=>{
 for(const fail of [false,true]){
  const d=deferred(),f=fixture(()=>d.promise),work=f.view.show('alpha');await tick();f.view.clear();f.nodes['#result-count'].textContent='Browsing';
  if(fail)d.reject(Error('offline'));else d.resolve(index());await work;
  assert.equal(f.nodes['#site-search-panel'].hidden,true);assert.equal(f.nodes['#result-count'].textContent,'Browsing');assert.equal(f.nodes['#site-search-results'].children.length,0);
 }
});
test('fetch/schema failure is reported distinctly from no results and retry actually reloads',async()=>{
 let calls=0;const f=fixture(async()=>{calls++;if(calls===1)throw Error('offline');return index();});
 await f.view.show('beta');assert.match(f.nodes['#result-count'].textContent,/unavailable/);assert.equal(f.nodes['#site-search-retry'].hidden,false);
 f.nodes['#site-search-retry'].emit('click');await tick();assert.equal(calls,2);assert.equal(f.nodes['#site-search-results'].children.length,1);assert.equal(f.nodes['#site-search-retry'].hidden,true);
 await f.view.show('absent');assert.equal(calls,2);assert.match(f.nodes['#result-count'].textContent,/0 pages found/);assert.match(f.nodes['#site-search-progress'].textContent,/No matching pages/);
});
