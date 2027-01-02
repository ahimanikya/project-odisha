import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

// Exercise the actual callback with URL changes queued before hashchange.
const source=readFileSync(new URL('../src/scripts/dongria-reader.js',import.meta.url),'utf8');
const callback=source.slice(source.indexOf('  function reflow() {'),source.indexOf('  function open() {'));
function run(hash,busy=false){
 const calls=[];
 const context={flow:{},busy,position:{anchor:'paragraph',offset:15},current:0,location:{hash},entryHash:()=> '#read-niyamgiri/at/paragraph/15',cancelAnimation:()=>calls.push('cancel'),measure:()=>calls.push('measure'),revealPosition:()=>{calls.push('reveal');return true},paginate:()=>calls.push('paginate'),remember:()=>calls.push('remember')};
 vm.runInNewContext(callback+'\nreflow();',context);
 return calls;
}
test('reflow preserves queued chapter, legacy page and semantic-passage navigation',()=>{
 for(const hash of ['#read-author-note','#read-niyamgiri/end','#read-niyamgiri/at/heading/0','#contents'])assert.deepEqual(run(hash),[],hash);
});
test('reflow still restores the saved passage after a settled resize',()=>{
 assert.deepEqual(run('#read-niyamgiri/at/paragraph/15'),['cancel','measure','reveal']);
 assert.deepEqual(run('#read-niyamgiri/at/paragraph/15',true),[]);
});
