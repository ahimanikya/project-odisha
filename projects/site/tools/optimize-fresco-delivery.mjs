// Bounded publication-only JPEG delivery. Repository/coastal originals remain unchanged.
import sharp from 'sharp';
import {readFileSync} from 'node:fs';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
const catalog=JSON.parse(readFileSync(new URL('../../../kb/collections/bhubaneswar-fresco/catalog.json',import.meta.url),'utf8'));
if(catalog.length!==166||new Set(catalog.map(r=>r.file)).size!==166||catalog.some(r=>!/^IMG_(?:\d{4}|1377\(1\))\.JPG$/.test(r.file)||!['included','alternate'].includes(r.status)||!/^[a-f0-9]{64}$/.test(r.sha256)))throw Error('Fresco delivery requires the reviewed 166-image catalogue');
const prefix='stories/bhubaneswar-fresco/photos/';
export const frescoDeliveryFiles=catalog.map(row=>prefix+row.file);
const eligible=new Set(frescoDeliveryFiles);
export const eligibleFrescoDelivery=path=>eligible.has(path);
export const frescoDeliverySettings={quality:85,chromaSubsampling:'4:2:0',mozjpeg:true};
const sourceCredit='All 172 original files, including six unrelated event photographs, are preserved in the source archive; this site presents the 166 art images.';
const deliveryCredit=sourceCredit+' The full-size photographs on this site are compressed for web delivery without resizing or cropping; their camera metadata is retained.';
function jpegHeader(bytes){
 if(bytes[0]!==255||bytes[1]!==216)throw Error('Expected JPEG signature');
 const parts=[];let offset=2;
 while(offset<bytes.length){
  const start=offset;if(bytes[offset++]!==255)throw Error('Invalid JPEG marker');
  while(bytes[offset]===255)offset++;
  const marker=bytes[offset++];
  if(marker===0xda)return {parts,tail:bytes.subarray(start)};
  if(marker===0xd9||marker===0||marker===0xd8)throw Error('Unexpected JPEG header marker');
  if(offset+2>bytes.length)throw Error('Truncated JPEG marker');
  const size=bytes.readUInt16BE(offset);if(size<2||offset+size>bytes.length)throw Error('Truncated JPEG segment');
  offset+=size;parts.push({marker,metadata:(marker>=0xe0&&marker<=0xef)||marker===0xfe,bytes:bytes.subarray(start,offset)});
 }
 throw Error('JPEG scan not found');
}
export function restoreJPEGMetadata(source,encoded){
 const original=jpegHeader(source),output=jpegHeader(encoded);
 const originalAdobe=original.parts.filter(p=>p.marker===0xee).map(p=>p.bytes);
 const encodedAdobe=output.parts.filter(p=>p.marker===0xee).map(p=>p.bytes);
 if(originalAdobe.length!==encodedAdobe.length||originalAdobe.some((b,i)=>!b.equals(encodedAdobe[i])))throw Error('JPEG Adobe colour transform changed');
 const metadata=original.parts.filter(p=>p.metadata).map(p=>p.bytes);
 const bytes=Buffer.concat([Buffer.from([255,216]),...metadata,...output.parts.filter(p=>!p.metadata).map(p=>p.bytes),output.tail]);
 const restored=jpegHeader(bytes).parts.filter(p=>p.metadata).map(p=>p.bytes);
 if(restored.length!==metadata.length||restored.some((b,i)=>!b.equals(metadata[i])))throw Error('JPEG source metadata changed');
 return bytes;
}
export async function frescoDeliveryJPEG(source){
 const before=await sharp(source).metadata();if(before.format!=='jpeg')throw Error('Fresco source must be JPEG');
 const encoded=await sharp(source).keepMetadata().jpeg(frescoDeliverySettings).toBuffer();
 const output=restoreJPEGMetadata(source,encoded),after=await sharp(output).metadata();
 if(before.space!==after.space||before.channels!==after.channels||before.width!==after.width||before.height!==after.height||(before.orientation??1)!==(after.orientation??1)||before.density!==after.density)throw Error('Fresco image geometry/orientation changed');
 for(const field of ['icc','iptc','xmp','exif'])if(!Buffer.from(before[field]||[]).equals(Buffer.from(after[field]||[])))throw Error('Fresco source metadata changed: '+field);
 return {bytes:output.length<source.length?output:source,dimensions:[before.width,before.height],orientation:before.orientation??1};
}
export function frescoDeliveryHTML(html){
 const expected=[sourceCredit,">Open original</a>",">Save original</a>","'Open photograph':'Open original'","'Save photograph':'Save original'"];
 for(const text of expected)if(html.split(text).length!==2)throw Error('Expected unique Fresco delivery caption/control: '+text);
 return html.replace(sourceCredit,deliveryCredit).replace('>Open original</a>','>Open photograph</a>').replace('>Save original</a>','>Save photograph</a>').replace("'Open photograph':'Open original'","'Open photograph':'Open photograph'").replace("'Save photograph':'Save original'","'Save photograph':'Save photograph'");
}
export async function optimizeFrescoDelivery(output,{selected=true}={}){
 if(!selected)return {status:'not-selected',files:[],saved_bytes:0};
 const pageURL=new URL('stories/bhubaneswar-fresco/index.html',output),html=await readFile(pageURL,'utf8');
 const transformed=frescoDeliveryHTML(html),files=[];
 // Validate the complete cohort before changing any delivery file.
 for(const row of catalog){const source=await readFile(new URL(prefix+row.file,output));if(hash(source)!==row.sha256)throw Error('Fresco original hash mismatch: '+row.file);}
 for(const row of catalog){
  const path=prefix+row.file,url=new URL(path,output),source=await readFile(url);
  const result=await frescoDeliveryJPEG(source);if(result.dimensions[0]!==row.width||result.dimensions[1]!==row.height)throw Error('Fresco catalogue geometry mismatch: '+row.file);
  await writeFile(url,result.bytes);
  files.push({path,status:result.bytes.length<source.length?'compressed':'not-smaller',source_sha256:row.sha256,output_sha256:hash(result.bytes),source_bytes:source.length,output_bytes:result.bytes.length,saved_bytes:source.length-result.bytes.length,dimensions:result.dimensions,orientation:result.orientation,metadata:'all original JPEG APP/COM segments retained byte-for-byte'});
 }
 await writeFile(pageURL,transformed);
 return {method:'Same-size, full-frame JPEG delivery compression; source archive and coastal originals unchanged',settings:frescoDeliverySettings,files,saved_bytes:files.reduce((n,f)=>n+f.saved_bytes,0)};
}
