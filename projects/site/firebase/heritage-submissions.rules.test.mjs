import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
const require=createRequire(process.env.FIREBASE_TEST_PACKAGE || import.meta.url);
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,setDoc,getDoc,deleteDoc,collection,getDocs,serverTimestamp,Timestamp,runTransaction}=require('firebase/firestore');
let env;
before(async()=>{env=await initializeTestEnvironment({projectId:'demo-heritage-submissions',firestore:{rules:readFileSync(new URL('firestore.rules',import.meta.url),'utf8')}})});
after(async()=>{await env?.cleanup()});
const db=uid=>env.authenticatedContext(uid).firestore();
const id=()=>`OH-${randomUUID()}`;
const ref=(database,reference,uid='alice')=>doc(database,'heritageSubmissions',uid,'entries',reference);
const payload=reference=>({schemaVersion:1,reference,createdAt:serverTimestamp(),name:'Synthetic Contributor',email:'test@example.com',kind:'story',title:'Synthetic Odisha story',language:'ଓଡ଼ିଆ',description:'Synthetic editorial submission.',text:'  A first line\n\n  Another line\n',link:'',credit:'',permission:true,reviewConsent:true});
async function rejected(changes) {
  const reference=id();
  await assertFails(setDoc(ref(db('alice'),reference),{...payload(reference),...changes}));
}
test('owner can create, retrieve, and withdraw an immutable private submission',async()=>{
  const reference=id(),r=ref(db('alice'),reference);
  await assertSucceeds(getDoc(r)); // Missing-doc get is needed for first transaction.
  await assertSucceeds(setDoc(r,payload(reference)));
  const saved=await assertSucceeds(getDoc(r));
  assert.equal(saved.data().reference,reference);
  assert.equal(saved.data().text,payload(reference).text);
  await assertFails(setDoc(r,{...payload(reference),title:'Changed'}));
  await assertSucceeds(deleteDoc(r));
  assert.equal((await getDoc(r)).exists(),false);
});
test('transaction retry reads existing work without a second create',async()=>{
  const database=db('retry'),reference=id(),r=ref(database,reference,'retry');
  let creates=0;
  const send=()=>runTransaction(database,async transaction=>{
    const saved=await transaction.get(r);
    if (saved.exists()) return;
    creates++;
    transaction.set(r,payload(reference));
  });
  await assertSucceeds(send());await assertSucceeds(send());
  assert.equal(creates,1);
});
test('other visitors and unauthenticated callers cannot read, create, or delete',async()=>{
  const reference=id();await setDoc(ref(db('alice'),reference),payload(reference));
  for(const database of [db('bob'),env.unauthenticatedContext().firestore()]) {
    await assertFails(getDoc(ref(database,reference)));
    await assertFails(getDoc(ref(database,id())));
    const fresh=id();await assertFails(setDoc(ref(database,fresh),payload(fresh)));
    await assertFails(deleteDoc(ref(database,reference)));
  }
});
test('no visitor can list even their own submissions',async()=>{
  await assertFails(getDocs(collection(db('alice'),'heritageSubmissions','alice','entries')));
  await assertFails(getDocs(collection(db('alice'),'heritageSubmissions')));
});
test('required fields, consent, schema, timestamps, references, and excess fields are enforced',async()=>{
  for(const key of ['name','email','title','description']) for(const value of ['', ' \t\r\n', 123]) await rejected({[key]:value});
  for(const key of ['permission','reviewConsent']) for(const value of [false,'true',1]) await rejected({[key]:value});
  await rejected({schemaVersion:2});await rejected({reference:'OH-spoofed'});
  await rejected({createdAt:Timestamp.fromMillis(0)});await rejected({extra:'no'});
  await rejected({kind:'file'});await rejected({email:'test@example.com\nother'});
  for(const key of Object.keys(payload('example'))) {
    const reference=id(),data=payload(reference);delete data[key];
    await assertFails(setDoc(ref(db('alice'),reference),data));
  }
});
test('every field length and string type is bounded',async()=>{
  for(const [field,limit] of Object.entries({name:120,email:254,title:180,language:80,description:3000,text:100000,link:2048,credit:180})) {
    await rejected({[field]:'x'.repeat(limit+1)});
    await rejected({[field]:[]});
  }
});
test('HTTPS links are accepted, unsafe URLs and empty manuscripts are rejected',async()=>{
  await rejected({text:' \n\t',link:''});
  for(const link of ['http://example.com','javascript:alert(1)','https://user:pass@example.com/a','https://user@example.com','https://example.com/a b','https://','https://example.com\\path']) await rejected({text:'',link});
  for(const link of ['https://example.com/document','https://example.com:443/document?view=1#page']) {
    const reference=id();await assertSucceeds(setDoc(ref(db('alice'),reference),{...payload(reference),text:'',link}));
  }
  const reference=id();await assertSucceeds(setDoc(ref(db('alice'),reference),{...payload(reference),text:'ପ୍ରଥମ ପଙ୍କ୍ତି\nଦ୍ୱିତୀୟ ପଙ୍କ୍ତି'}));
});
