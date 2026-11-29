// Offline measurement of actual captured pairs. No network, source edits or visual approval.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
const tools=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(tools,'../../..'),site=path.join(root,'projects/site');
const sharp=createRequire(path.join(site,'package.json'))('sharp');
const hash=b=>createHash('sha256').update(b).digest('hex');
const check=(ok,label)=>{if(!ok)throw Error(label);};
check(process.argv.length===3,'Usage: node measure-images.mjs /absolute/path/to/captures/RUN/report.json');
const reportPath=fs.realpathSync(process.argv[2]),captures=fs.realpathSync(path.join(tools,'captures'));
check(reportPath.startsWith(captures+path.sep)&&path.basename(reportPath)==='report.json','Use an actual timestamped capture report');
const raw=fs.readFileSync(reportPath),report=JSON.parse(raw),run=path.dirname(reportPath),localBase=fs.realpathSync(path.join(site,'dist-publish'));
const routes=['/destinations/budhakhol/','/destinations/hills/','/destinations/','/explore/','/stories/jhulana-in-odisha/'];
check(['REVIEW_DIFFERENCES','CAPTURE_MATCH'].includes(report.status),'Capture must finish without failed assertions');
check(report.routes?.length===5&&new Set(report.routes.map(x=>x.route)).size===5&&routes.every(r=>report.routes.some(x=>x.route===r&&x.status===200&&!x.truncated)),'Exact five successful routes required');
check(report.images?.length>0&&report.images.length<=20,'Nonempty bounded actual image pairs');
for(const base of ['/images/destinations/budhakhol-habitat.webp','/assets/jhulana-in-odisha/hindola-raga.jpg'])check(report.images.some(x=>x.url===base&&x.status===200),'Required successful base '+base);
check(/^[0-9a-f]{40}$/.test(report.expected_merge)&&report.merge_tree_binding?.commit===report.expected_merge,'Capture is bound to expected commit');
const dir=path.join(run,'measurement-'+new Date().toISOString().replaceAll(':','-'));fs.mkdirSync(dir,{recursive:false});
const result={status:'RUNNING',captured_report_sha256:hash(raw),expected_merge:report.expected_merge,deployment_run:report.deployment_run,runtime:{node:process.version,sharp:sharp.versions.sharp},pairs:[],limits:['Offline measured comparisons of exact captured bytes; no cause is inferred for encoding or pixel differences.','Contact sheets are resized viewing aids; root and independent reviewer must inspect actual differing files and detail when needed.','This report cannot grant visual acceptance or publication completion.']};
try{
 for(const [i,row]of report.images.entries()){
  check(row.status===200&&!row.truncated,'Completed image response');
  const live=fs.realpathSync(path.resolve(root,row.file)),local=fs.realpathSync(path.resolve(root,row.local_file));
  check(live.startsWith(path.join(run,'images')+path.sep)&&local.startsWith(localBase+path.sep),'Pair paths restricted to this capture and publication artifact');
  const lb=fs.readFileSync(live),ob=fs.readFileSync(local);check(hash(lb)===row.sha256&&hash(ob)===row.local_sha256,'Actual bytes remain equal to captured hashes');
  const decoded=[];
  for(const [file,bytes]of [[local,ob],[live,lb]]){
   const m=await sharp(bytes).metadata(),d=await sharp(bytes).removeAlpha().raw().toBuffer({resolveWithObject:true});
   decoded.push({file:path.relative(root,file),bytes:bytes.length,sha256:hash(bytes),geometry:{width:d.info.width,height:d.info.height,channels:d.info.channels,orientation:m.orientation??1},decoded_sha256:hash(d.data),metadata:{format:m.format,space:m.space,hasAlpha:m.hasAlpha,density:m.density??null,embedded:Object.fromEntries(['exif','icc','iptc','xmp'].map(k=>[k,m[k]?{bytes:m[k].length,sha256:hash(m[k])}:null]))},data:d.data});
  }
  const [a,b]=decoded;let comparison=null;
  if(JSON.stringify(a.geometry)===JSON.stringify(b.geometry)){
   let sum=0,sq=0,max=0,changed=0;for(let j=0;j<a.data.length;j++){const d=Math.abs(a.data[j]-b.data[j]);sum+=d;sq+=d*d;max=Math.max(max,d);if(d)changed++;}
   comparison={samples:a.data.length,changed_channel_values:changed,mean_absolute_difference:sum/a.data.length,root_mean_square_difference:Math.sqrt(sq/a.data.length),maximum_channel_difference:max,decoded_exact:a.data.equals(b.data)};
  }
  delete a.data;delete b.data;
  const left=await sharp(ob).resize({width:480,withoutEnlargement:true}).png().toBuffer(),right=await sharp(lb).resize({width:480,withoutEnlargement:true}).png().toBuffer(),lm=await sharp(left).metadata(),rm=await sharp(right).metadata();
  const contact=path.join(dir,`${i}-local-left-live-right.webp`);
  await sharp({create:{width:lm.width+rm.width,height:Math.max(lm.height,rm.height),channels:3,background:'#fff'}}).composite([{input:left,left:0,top:0},{input:right,left:lm.width,top:0}]).webp({quality:95}).toFile(contact);
  result.pairs.push({url:row.url,local_url:row.local_url,byte_exact:lb.equals(ob),local:a,live:b,pixel_comparison:comparison,contact_sheet:path.relative(root,contact),review_required:!lb.equals(ob)||!comparison?.decoded_exact});
 }
 check(hash(fs.readFileSync(reportPath))===result.captured_report_sha256,'Raw capture report stable');
 result.status='MEASURED_REVIEW_REQUIRED';
}catch(error){result.status='FAIL';result.error=String(error);throw error;}
finally{fs.writeFileSync(path.join(dir,'measurement.json'),JSON.stringify(result,null,2)+'\n');}
console.log(JSON.stringify({status:result.status,report:path.join(dir,'measurement.json'),pairs:result.pairs.length}));
