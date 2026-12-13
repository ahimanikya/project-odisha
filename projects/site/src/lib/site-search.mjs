import {normaliseSearch} from './discovery.mjs';
import {boundedQuery} from './search.mjs';

export const SITE_SEARCH_URL='/assets/site-search.json.gz';
export const SEARCH_PAGE_SIZE=30;
export const safeSearchRoute=route=>typeof route==='string'&&/^\/(?:[a-z0-9-]+\/)*(?:[a-z0-9-]+\.html)?$/.test(route);
const MAX_PACKED=3_000_000,MAX_DECODED=20_000_000;

export function validateSiteSearch(index){
 if(index?.version!==1||!Array.isArray(index.documents)||!index.documents.length||index.documents.length>10_000||!index.terms||typeof index.terms!=='object'||Array.isArray(index.terms))throw Error('Invalid search index');
 const routes=new Set();
 for(const row of index.documents){
  if(!Array.isArray(row)||row.length!==5||!safeSearchRoute(row[0])||routes.has(row[0])||row.slice(1).some(value=>typeof value!=='string')||!row[1]||row[1].length>10_000||row.slice(2).some(value=>value.length>500_000))throw Error('Invalid search document');
  routes.add(row[0]);
 }
 const terms=Object.entries(index.terms);if(terms.length>250_000)throw Error('Too many search terms');
 for(const [term,ids] of terms){
  if(!term||term.length>50_000||!Array.isArray(ids)||!ids.length||ids.length>index.documents.length)throw Error('Invalid search term');
  let previous=-1;for(const id of ids){if(!Number.isInteger(id)||id<=previous||id>=index.documents.length)throw Error('Invalid search posting');previous=id;}
 }
 return index;
}

async function limitedBytes(stream,limit){
 const reader=stream.getReader(),chunks=[];let bytes=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>limit)throw Error('Search index exceeds its size limit');chunks.push(value);}}
 catch(error){await reader.cancel().catch(()=>{});throw error;}
 finally{reader.releaseLock();}
 const result=new Uint8Array(bytes);let offset=0;for(const chunk of chunks){result.set(chunk,offset);offset+=chunk.byteLength;}return result;
}

export async function loadSiteSearch({fetcher=globalThis.fetch,Decompress=globalThis.DecompressionStream,timeoutMs=20_000}={}){
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),timeoutMs);
 try{
  const response=await fetcher(SITE_SEARCH_URL,{signal:abort.signal,credentials:'same-origin'});
  if(!response.ok)throw Error('Search index could not be loaded');
  // Servers may deliver the .gz bytes or transparently decode Content-Encoding.
  // The magic bytes distinguish them without depending on hosting headers.
  const declared=Number(response.headers?.get('content-length')||0);
  if(declared>MAX_DECODED)throw Error('Search index exceeds its size limit');
  const bytes=response.body?await limitedBytes(response.body,MAX_DECODED):new Uint8Array(await response.arrayBuffer());
  if(bytes.length>MAX_DECODED)throw Error('Search index exceeds its size limit');
  let decoded=bytes;
  if(bytes[0]===0x1f&&bytes[1]===0x8b){
   if(bytes.length>MAX_PACKED)throw Error('Compressed search index exceeds its size limit');
   if(typeof Decompress!=='function')throw Error('This browser cannot open the search index');
   decoded=await limitedBytes(new Blob([bytes]).stream().pipeThrough(new Decompress('gzip')),MAX_DECODED);
  }
  return validateSiteSearch(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decoded)));
 }finally{clearTimeout(timer);}
}

export function createSiteSearch(index){
 validateSiteSearch(index);
 const documents=index.documents.map(([href,title,description,headings,context])=>({href,title,description,context,titleSearch:normaliseSearch(title),headingSearch:normaliseSearch(headings),contextSearch:normaliseSearch(context),descriptionSearch:normaliseSearch(description)}));
 const vocabulary=Object.entries(index.terms),cache=new Map();
 function matches(term){
  if(cache.has(term))return cache.get(term);
  const ids=new Set();for(const [word,posting] of vocabulary)if(word.includes(term))for(const id of posting)ids.add(id);
  if(cache.size>=80)cache.delete(cache.keys().next().value);cache.set(term,ids);return ids;
 }
 return (value,{sort='collection'}={})=>{
  const query=normaliseSearch(boundedQuery(value));if(!query)return [];
  const words=[...new Set(query.split(' '))];
  const sets=words.map(matches).sort((a,b)=>a.size-b.size);
  const rows=[...sets[0]].filter(id=>sets.every(set=>set.has(id))).map(id=>{
   const doc=documents[id];
   const score=(doc.titleSearch===query?2000:doc.titleSearch.includes(query)?1000:0)+words.reduce((sum,word)=>sum+(doc.titleSearch.includes(word)?100:0)+(doc.headingSearch.includes(word)?20:0)+(doc.contextSearch.includes(word)?15:0)+(doc.descriptionSearch.includes(word)?5:0),0);
   return {href:doc.href,title:doc.title,description:doc.description,context:doc.context,score};
  });
  return rows.sort((a,b)=>(sort==='title'?0:b.score-a.score)||a.title.localeCompare(b.title,'en')||a.href.localeCompare(b.href));
 };
}
