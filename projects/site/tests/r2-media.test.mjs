import test from 'node:test';
import assert from 'node:assert/strict';
import {rename,mkdtemp, mkdir, writeFile, rm, symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {plan,checkedBytes} from '../tools/r2/media.mjs';

test('R2 plan pins exact approved paths, distinguishes editions and excludes private or mislabeled files',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'odisha-media-test-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const base=pathToFileURL(dir+'/');
 for(const folder of ['archive','characters/downloads','images/weekly','other'])await mkdir(join(dir,folder),{recursive:true});
 const book='%PDF-1.5\nA',print='%PDF-1.5\nB';
 const png=await sharp({create:{width:8,height:8,channels:4,background:'#221144'}}).png().toBuffer();
 for(const [name,data] of Object.entries({
  'archive/one.pdf':book,'archive/print.pdf':print,'characters/downloads/one.pdf':book,
  'characters/picture.png':png,'images/weekly/one.png':png,
  'characters/alias.png':'legacy','characters/downloads/index.html':'index',
  'other/unrelated.pdf':book,'archive/secret.txt':'unrelated'
 }))await writeFile(join(dir,name),data);
 const result=await plan(base);
 assert.deepEqual(Object.keys(result),['/archive/one.pdf','/archive/print.pdf','/characters/downloads/one.pdf','/characters/picture.png','/images/weekly/one.png']);
 const first=result['/archive/one.pdf'];
 assert.equal(first.sha256,createHash('sha256').update(book).digest('hex'));
 assert.equal(first.key,'v1/sha256/'+first.sha256);
 assert.notEqual(first.key,result['/archive/print.pdf'].key);
 assert.deepEqual(first,result['/characters/downloads/one.pdf']);
 assert.equal(result['/characters/picture.png'].type,'image/png');
 assert.equal((await checkedBytes('/archive/one.pdf',first,base)).toString(),book);
 await writeFile(join(dir,'archive/one.pdf'),print);
 await assert.rejects(checkedBytes('/archive/one.pdf',first,base),/Content changed/);
 await rename(join(dir,'archive'),join(dir,'original'));
 await symlink(join(dir,'original'),join(dir,'archive'));
 await assert.rejects(plan(base),/real directory/);
 await assert.rejects(checkedBytes('/archive/one.pdf',first,base),/real directory/);
 await rm(join(dir,'archive'));
 await rename(join(dir,'original'),join(dir,'archive'));
 await writeFile(join(dir,'archive/print.pdf'),'login page');
 await assert.rejects(plan(base),/print.pdf/);
 await writeFile(join(dir,'archive/print.pdf'),print);
 await symlink(join(dir,'other/unrelated.pdf'),join(dir,'archive/alias.pdf'));
 await assert.rejects(plan(base),/symlink/);
});
