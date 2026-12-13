import test from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {normaliseSearch} from '../src/lib/discovery.mjs';
import {createSiteSearch,validateSiteSearch,loadSiteSearch,safeSearchRoute} from '../src/lib/site-search.mjs';
const sample=()=>({version:1,documents:[
 ['/books/memory/','Odisha Memory','Read this book','Memory','Books'],
 ['/stories/odia-cultural-identity/','Odia Cultural Identity','Names and traditions','Identity language',''],
 ['/stories/personal/','A personal story','An account','School days','Personal writing'],
 ['/books/memory/language/','Language','A chapter','Odia language','Odisha Memory'],
],terms:{odia:[0,1,3],memory:[0,3],identity:[1],raretailword:[3],personal:[2],story:[2],school:[2],days:[2],'ଓଡ଼ିଆ':[1,3],'ସାହିତ୍ୟ':[3],patta:[3]}});
test('title and headings rank above body/context, with AND and substring terms across the full index',()=>{
 const search=createSiteSearch(sample());
 assert.equal(search('Odia Cultural Identity')[0]?.href,undefined); // all terms must be indexed
 const index=sample();index.terms.cultural=[1];const complete=createSiteSearch(index);
 assert.equal(complete('Odia Cultural Identity')[0].href,'/stories/odia-cultural-identity/');
 assert.equal(complete('raretailword')[0].href,'/books/memory/language/');
 assert.equal(complete('memory raretail')[0].href,'/books/memory/language/');
 assert.deepEqual(complete('ଓଡ଼ିଆ ସାହିତ୍ୟ').map(row=>row.href),['/books/memory/language/']);
 assert.equal(complete('paṭṭa')[0].href,'/books/memory/language/');
 assert.equal(complete('personal')[0].href,'/stories/personal/');
 assert.deepEqual(complete('missing'),[]);assert.deepEqual(complete('!!!'),[]);
 assert.equal(complete('odia')[0].href,'/stories/odia-cultural-identity/');
});
test('Python index and browser normalization agree for Latin accents and Odia combining marks',()=>{
 const values=['Paṭṭa, Śrī!','ଓଡ଼ିଆ ସାହିତ୍ୟ','Café cafe\u0301','ବୃକ୍ଷ ଓ ଜୀବନ','ＡＢＣ foo—bar','Łódź'];
 const py="import importlib.util,json,sys; s=importlib.util.spec_from_file_location('search','tools/build-site-search.py');m=importlib.util.module_from_spec(s);s.loader.exec_module(m);print(json.dumps([m.normalise_search(v) for v in json.load(sys.stdin)]))";
 const actual=JSON.parse(execFileSync('python3',['-c',py],{input:JSON.stringify(values),encoding:'utf8'}));
 assert.deepEqual(actual,values.map(normaliseSearch));
});
test('index validation rejects external or traversing routes, duplicates and invalid postings',()=>{
 for(const route of ['https://evil.test/','//evil.test/','/../private/','/books/%2e%2e/','javascript:alert(1)'])assert.equal(safeSearchRoute(route),false);
 for(const mutate of [x=>x.documents[0][0]='//evil.test/',x=>x.documents[1][0]=x.documents[0][0],x=>x.terms.odia=[-1],x=>x.terms.odia=[999],x=>x.terms.odia=[1,0]]){const index=sample();mutate(index);assert.throws(()=>validateSiteSearch(index));}
});
test('loader accepts gzip and hosting-decoded JSON and reports transport, decode and compatibility failures',async()=>{
 const bytes=Buffer.from(JSON.stringify(sample()));
 for(const payload of [bytes,gzipSync(bytes)])assert.deepEqual(await loadSiteSearch({fetcher:async()=>new Response(payload)}),sample());
 await assert.rejects(loadSiteSearch({fetcher:async()=>new Response('missing',{status:404})}));
 await assert.rejects(loadSiteSearch({fetcher:async()=>new Response('broken')}));
 await assert.rejects(loadSiteSearch({fetcher:async()=>new Response(Uint8Array.from([31,139,0]))}));
 await assert.rejects(loadSiteSearch({fetcher:async()=>new Response(gzipSync(bytes)),Decompress:null}));
 await assert.rejects(loadSiteSearch({fetcher:async()=>new Response(bytes,{headers:{'content-length':'20000001'}})}));
});
