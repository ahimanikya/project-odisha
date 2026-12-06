import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const site=fileURLToPath(new URL('../',import.meta.url));
const book='https://pradeepbiswal.in/assets/books/upcoming/two-books-3d.webp';
const portrait='https://kabitalive.com/assets/writers/ahimanikya-satapathy-earth-voice-v1.webp';

test('discovery audit accepts only reviewed remote tuples and still requires local image files',()=>{
 const output=mkdtempSync(join(tmpdir(),'pod-social-image-'));
 try{
  mkdirSync(join(output,'images'));writeFileSync(join(output,'images/local.jpg'),'fixture');
  const cases=[
   ['/stories/how-a-website-became-two-books/',book,'1536','1024',true],
   ['/founder/',portrait,'600','600',true],
   ['/personal-writing/',portrait,'600','600',true],
   ['/stories/paying-contributors-kabita-live-toshali/',portrait,'600','600',true],
   ['/stories/paying-contributors-kabita-live-toshali/',book,'1536','1024',false],
   ['/',book,'1536','1024',false],
   ['/founder/',book,'1536','1024',false],
   ['/stories/how-a-website-became-two-books/',portrait,'600','600',false],
   ['/founder/',portrait,'1','600',false],
   ['/founder/',portrait,'600','1',false],
   ['/founder/',portrait,'0600','600',false],
   ['/founder/',portrait.replace('https:','http:'),'600','600',false],
   ['/founder/',portrait+'?copy=1','600','600',false],
   ['/founder/',portrait+'#copy','600','600',false],
   ['/founder/',portrait.replace('.webp','-other.webp'),'600','600',false],
   ['/founder/','https://other.test/asset.webp','600','600',false],
   ['/','https://projectodisha.org/images/local.jpg','800','600',true],
   ['/','https://projectodisha.org/images/missing.jpg','800','600',false],
   ['/','http://projectodisha.org/images/local.jpg','800','600',false],
   ['/','https://other.test/images/local.jpg','800','600',false],
  ];
  const result=spawnSync('python3',['-c',
   "import json,sys;sys.path.insert(0,'tools');from social_images import valid_social_image;d=json.load(sys.stdin);print(json.dumps([valid_social_image(*c[:4],d['output']) for c in d['cases']]))"
  ],{cwd:site,input:JSON.stringify({output,cases}),encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
  assert.deepEqual(JSON.parse(result.stdout),cases.map(c=>c[4]));
 }finally{rmSync(output,{recursive:true,force:true});}
});
