import assert from 'node:assert/strict';
import {createReadStream} from 'node:fs';
import {lstat,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {descriptor,isAutomaticPath,maxBytes} from './policy.mjs';
import priorMedia from './pages-media.json' with {type:'json'};
export {isAutomaticPath};

// Bind the backfill to the actual GitHub release, including all legacy aliases.
// Local builds can have different generated image names. Publication runs this
// guard on the hosted build, before a single permanent write.
export function priorRelease(files) {
  const paths=[...priorMedia].sort();
  const hash=createHash('sha256');
  let bytes=0, present=0;
  for(const path of paths) {
    if(!Object.hasOwn(files,path)) continue;
    hash.update(path+'\t'+files[path].sha256+'\n');
    bytes+=files[path].bytes;
    present++;
  }
  const digest=hash.digest('hex');
  return {present,bytes,digest,exact:present===2098 && bytes===357795501 &&
    digest==='549c4b908bb07846b2ceb03b3128683603ab34da5bd3296feb16cc7083e15d15'};
}

// Check common signatures before any URL can become immutable.
export function checkHeader(type,head,path){
  const text=head.toString('latin1'), hex=head.toString('hex');
  const rules={
    'application/pdf':()=>text.startsWith('%PDF-'),
    'image/png':()=>hex.startsWith('89504e470d0a1a0a'),
    'image/apng':()=>hex.startsWith('89504e470d0a1a0a'),
    'image/jpeg':()=>hex.startsWith('ffd8ff'),
    'image/webp':()=>text.startsWith('RIFF') && text.slice(8,12)==='WEBP',
    'image/gif':()=>/^GIF8[79]a/.test(text),
    'image/svg+xml':()=>/<svg[\s>]/i.test(text),
    'image/avif':()=>text.slice(4,8)==='ftyp',
    'audio/mpeg':()=>text.startsWith('ID3') || (head[0]===255 && (head[1]&224)===224),
    'audio/wav':()=>text.startsWith('RIFF') && text.slice(8,12)==='WAVE',
    'audio/ogg':()=>text.startsWith('OggS'),
    'audio/flac':()=>text.startsWith('fLaC'),
    'audio/mp4':()=>text.slice(4,8)==='ftyp',
    'video/mp4':()=>text.slice(4,8)==='ftyp',
    'video/webm':()=>hex.startsWith('1a45dfa3')
  };
  if (Object.hasOwn(rules,type)) assert(rules[type](),'Unexpected '+type+' signature: '+path);
  if (['application/epub+zip','application/zip','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.oasis.opendocument.text'].includes(type)) assert(hex.startsWith('504b'),'Invalid archive: '+path);
}

export async function automaticPlan(root) {
  const result = {};
  async function walk(dir,prefix) {
    assert((await lstat(dir)).isDirectory(),'Not a regular directory: '+dir);
    for (const entry of await readdir(dir,{withFileTypes:true})) {
      const path = prefix+'/'+entry.name, input = join(dir,entry.name);
      if (entry.isDirectory()) { await walk(input,path); continue; }
      assert(entry.isFile(),'Unexpected publication entry: '+path);
      if (!isAutomaticPath(path)) continue;
      const desc = descriptor(path);
      assert(desc,'Use a supported public media folder such as /media/ and a safe filename: '+path);
      const stat = await lstat(input);
      assert(stat.isFile() && stat.nlink===1 && stat.size>0 && stat.size<=maxBytes,
        'Expected an independent, nonempty public media file up to '+maxBytes+' bytes: '+path);
      let bytes=0;
      const hash=createHash('sha256');
      for await (const chunk of createReadStream(input)) {
        if (!bytes) checkHeader(desc.type,chunk.subarray(0,4096),path);
        hash.update(chunk); bytes+=chunk.length;
      }
      assert.equal(bytes,stat.size,path);
      result[path]={...desc,bytes,sha256:hash.digest('hex')};
    }
  }
  await walk(root instanceof URL ? fileURLToPath(root) : root,'');
  return Object.fromEntries(Object.keys(result).sort().map(path=>[path,result[path]]));
}
