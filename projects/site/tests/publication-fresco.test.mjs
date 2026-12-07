import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {frescoDeliveryFiles,eligibleFrescoDelivery,frescoDeliveryJPEG,frescoDeliveryHTML,restoreJPEGMetadata,optimizeFrescoDelivery} from '../tools/optimize-fresco-delivery.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
test('Fresco delivery is confined to the existing 166 catalogued originals',()=>{
 assert.equal(frescoDeliveryFiles.length,166);assert.equal(new Set(frescoDeliveryFiles).size,166);
 for(const p of frescoDeliveryFiles)assert.ok(eligibleFrescoDelivery(p));
 for(const p of ['stories/bhubaneswar-fresco/photos/IMG_9999.JPG','stories/bhubaneswar-fresco/photos/../IMG_1208.JPG','stories/bhubaneswar-fresco/thumbnails/IMG_1208.webp','/stories/bhubaneswar-fresco/photos/IMG_1208.JPG','stories/bhubaneswar-fresco/photos/IMG_1208.JPG?x=1'])assert.equal(eligibleFrescoDelivery(p),false);
});
test('representative Fresco images preserve geometry, complete metadata, source bytes and visual similarity',async()=>{
 for(const name of ['IMG_1208.JPG','IMG_1262.JPG','IMG_1285.JPG']){
  const sourceURL=new URL('../public/stories/bhubaneswar-fresco/photos/'+name,import.meta.url),source=await readFile(sourceURL),originalHash=hash(source);
  const before=await sharp(source).metadata(),result=await frescoDeliveryJPEG(source),after=await sharp(result.bytes).metadata();
  for(const field of ['width','height','orientation','density','space','channels'])assert.equal(after[field],before[field],name+': '+field);
  for(const field of ['exif','icc','iptc','xmp'])assert.deepEqual(after[field],before[field],name+': '+field);
  assert.ok(result.bytes.length<source.length,name);assert.equal(hash(await readFile(sourceURL)),originalHash);
  const a=await sharp(source).raw().toBuffer(),b=await sharp(result.bytes).raw().toBuffer();assert.equal(a.length,b.length);
  let sum=0;for(let i=0;i<a.length;i++)sum+=(a[i]-b[i])**2;const psnr=10*Math.log10(255**2/(sum/a.length));assert.ok(psnr>30,name+': PSNR '+psnr);
  console.log(name+' PSNR '+psnr.toFixed(2)+' dB; saved '+(source.length-result.bytes.length)+' bytes');
 }
});
test('publication caption preserves the archive statement and truthfully labels web photographs',async()=>{
 const source=await readFile(new URL('../src/gallery/fresco-template.html',import.meta.url),'utf8');const out=frescoDeliveryHTML(source);
 assert.match(out,/All 172 original files/);assert.match(out,/compressed for web delivery without resizing or cropping/);
 assert.doesNotMatch(out,/>Open original<|>Save original<|:'Open original'|:'Save original'/);
 assert.throws(()=>frescoDeliveryHTML(out),/unique/);
 assert.throws(()=>frescoDeliveryHTML(source.replace('All 172 original files','All original files')),/unique/);
 assert.throws(()=>restoreJPEGMetadata(Buffer.from('invalid'),Buffer.from('invalid')),/JPEG/);
});

test('absent gallery scope skips delivery, but selected missing gallery fails closed',async()=>{
 const missing=new URL('file:///nonexistent-cuttack-publication-fixture/');
 assert.deepEqual(await optimizeFrescoDelivery(missing,{selected:false}),{status:'not-selected',files:[],saved_bytes:0});
 await assert.rejects(optimizeFrescoDelivery(missing,{selected:true}),{code:'ENOENT'});
});
