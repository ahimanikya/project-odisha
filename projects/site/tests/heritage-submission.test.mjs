import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {submissionData, submissionErrors, sameSubmission, submissionReceipt, createSubmissionAttempts, createSubmissionOperations, HERITAGE_LIMITS} from '../src/lib/heritage-submission.mjs';

const valid = () => submissionData({name:'Synthetic Contributor',email:'synthetic@example.com',kind:'story',title:'A remembered place',description:'A synthetic Odisha story.',text:'  ପ୍ରଥମ ପଙ୍କ୍ତି\n\n  Second line\n',permission:true,reviewConsent:true});
test('normalization preserves manuscript whitespace and Unicode, strips unknown fields', () => {
  const input = {...valid(),name:'  ଓଡ଼ିଶା  ',unexpected:'private'};
  const normalized = submissionData(input);
  assert.equal(normalized.name,'ଓଡ଼ିଶା');
  assert.equal(normalized.text,input.text);
  assert.ok(!('unexpected' in normalized));
  assert.deepEqual(submissionErrors(normalized),{});
});
test('text or a valid HTTPS link is required, with both consent choices', () => {
  assert.ok(submissionErrors({...valid(),text:' \n\t'}).text);
  assert.deepEqual(submissionErrors({...valid(),text:'',link:'https://example.com/review?file=1'}),{});
  assert.ok(submissionErrors({...valid(),permission:false}).permission);
  assert.ok(submissionErrors({...valid(),reviewConsent:'true'}).reviewConsent);
  assert.ok(submissionErrors({...valid(),kind:'upload'}).kind);
});
test('unsafe or malformed links and invalid emails fail', () => {
  for (const link of ['http://example.com','javascript:alert(1)','https://user:pass@example.com','https://','https:\\example.com','https://example.com/a b','https://example.com\\path']) {
    assert.ok(submissionErrors({...valid(),link}).link,link);
  }
  for (const email of ['missing','a@b','a b@example.com','a@example.com\nwrong']) assert.ok(submissionErrors({...valid(),email}).email,email);
});
test('all field length bounds and wrong types are rejected', () => {
  for (const [field,limit] of Object.entries(HERITAGE_LIMITS)) {
    assert.ok(submissionErrors({...valid(),[field]:'a'.repeat(limit+1)})[field],field);
    assert.ok(submissionErrors({...valid(),[field]:42})[field],`${field} type`);
  }
  for (const field of ['name','email','title','description']) assert.ok(submissionErrors({...valid(),[field]:' \n\t'})[field],field);
});
test('unchanged retries retain a reference; edited work gets a separate reference', () => {
  let count=0;
  const attempt=createSubmissionAttempts(()=>`OH-${++count}`);
  const data=valid();
  assert.equal(attempt(data),'OH-1');
  assert.equal(attempt({...data}),'OH-1');
  assert.equal(attempt({...data,title:'Changed'}),'OH-2');
  assert.equal(attempt(data),'OH-1');
});
test('retry comparison checks every submitted field and ignores only server timestamp', () => {
  const data={...valid(),reference:'OH-reference',schemaVersion:1};
  assert.equal(sameSubmission({...data,createdAt:new Date()},data),true);
  for (const key of Object.keys(data)) assert.equal(sameSubmission({...data,[key]:null},data),false,key);
});
test('downloadable receipt contains a reference, no manuscript or contact details', () => {
  const receipt=submissionReceipt('OH-reference',new Date('2026-12-16T12:00:00Z'));
  assert.match(receipt,/OH-reference/);
  assert.match(receipt,/not acceptance for publication/);
  assert.doesNotMatch(receipt,/synthetic@example|Second line/);
});
test('a delayed original send is shared by retries and finishes before withdrawal', async () => {
  const operations=createSubmissionOperations(),events=[];
  let acknowledge;
  const delayed=new Promise(resolve=>{acknowledge=resolve});
  const original=operations.send('OH-one',valid(),async()=>{events.push('send');await delayed;events.push('saved')});
  await Promise.resolve();
  const retry=operations.send('OH-one',valid(),()=>{events.push('duplicate')});
  assert.equal(retry,original);
  const withdrawal=operations.withdraw('OH-one',()=>{events.push('deleted')});
  assert.deepEqual(events,['send']);
  acknowledge();await original;await retry;await withdrawal;
  assert.deepEqual(events,['send','saved','deleted']);
  await assert.rejects(operations.send('OH-one',valid(),()=>{}),/withdrawn/);
});
test('failed operations can retry and conflicting in-flight payloads cannot reuse a reference', async () => {
  const operations=createSubmissionOperations();
  const first=operations.send('OH-two',valid(),()=>{throw new Error('offline')});
  await assert.rejects(operations.send('OH-two',{...valid(),title:'Changed'},()=>{}),/conflict/);
  await assert.rejects(first,/offline/);
  await operations.send('OH-two',valid(),()=>{});
  await assert.rejects(operations.withdraw('OH-two',()=>{throw new Error('offline')}),/offline/);
  await operations.withdraw('OH-two',()=>{});
});
test('the private Firestore client silences SDK request-payload logging before initialization', () => {
  const source=readFileSync(new URL('../src/scripts/heritage-submission-firebase.ts',import.meta.url),'utf8');
  assert.ok(source.includes("setLogLevel('silent')"));
  assert.ok(source.indexOf("setLogLevel('silent')") < source.indexOf('const app ='));
});
