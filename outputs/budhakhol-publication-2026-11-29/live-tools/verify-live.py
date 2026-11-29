"""Capture five scoped live routes after an explicitly evidenced deployment.

Read-only HTTP; no build, publication or browser automation. Raw HTML, image
bytes, HTTP metadata and differences are retained in a fresh timestamped run.
"""
from pathlib import Path
from html.parser import HTMLParser
from urllib.request import Request,urlopen
from urllib.error import HTTPError
from urllib.parse import urlsplit
from datetime import datetime,timezone
import argparse,hashlib,json,re,subprocess,shutil,difflib

TOOLS=Path(__file__).resolve().parent;OUT=TOOLS.parent;ROOT=OUT.parents[1];SITE=ROOT/'projects/site';LOCAL=SITE/'dist-publish'
ORIGIN='https://projectodisha.org';ROUTE='/destinations/budhakhol/';PAINTING='/stories/jhulana-in-odisha/'
ROUTES=[ROUTE,'/destinations/hills/','/destinations/','/explore/',PAINTING]
STAGES=['full-build','full-disclosures','full-tests','coast-build','coast-disclosures','coast-tests','coast-acceptance','coast-discovery','search-review','launch-readiness','publication-build','publication-disclosures','search-shortlist']
sha=lambda b:hashlib.sha256(b).hexdigest()
read=lambda p:json.loads(p.read_text())
RUN=None
report={'status':'RUNNING','routes':[],'images':[],'differences':[],'checks':[],
 'limits':['HTTP artifacts only; independent visual review and browser checks remain separate.',
 'The coordinator independently authenticates fresh GitHub merge/deployment evidence. This helper validates supplied evidence consistency and local Git objects, not the remote origin or authenticity of JSON files.',
 'Raw equality is recorded without normalization. A separate classification tries only actually observed responsive URLs; unknown changes remain differences. Exact parsed text-node sequences and links are also compared.',
 'Observed responsive URL and analytics differences are retained, not silently accepted. Image pixel/byte differences require review; their cause is not inferred.']}

def check(ok,label):
 if not ok:raise AssertionError(label)
 report['checks'].append(label)

class Page(HTMLParser):
 def __init__(self,s):
  super().__init__();self.ids=[];self.links=[];self.images=[];self.meta={};self.text=[];self.feed(s)
 def handle_starttag(self,t,a):
  a=dict(a)
  if 'id'in a:self.ids.append(a['id'])
  if t=='a':self.links.append(a.get('href',''))
  if t=='img':self.images.append(a)
  if t=='meta':self.meta[a.get('property',a.get('name',''))]=a.get('content')
 def handle_data(self,s):self.text.append(s)

def plain(s):
 # Used only for contract paragraph/label comparisons, never raw-fragment equality.
 return ' '.join(''.join(Page(s).text).split())

def fragment(s):
 found=re.findall(r'<article\b[^>]*class="[^"]*article-reading[^"]*"[^>]*>.*?</article>',s,re.S)
 check(len(found)==1,'One primary article fragment');return found[0]

def safe_path(value):
 p=urlsplit(value)
 check(not p.scheme and not p.netloc and not p.query and not p.fragment and re.fullmatch(r'/[A-Za-z0-9/_.-]*',p.path) is not None and '..'not in p.path.split('/'),'Bounded same-origin path '+value)
 return p.path

def fetch(path,destination,limit):
 url=ORIGIN+safe_path(path)
 req=Request(url,headers={'User-Agent':'Project-Odisha-delivery-verification/1.0','Accept-Encoding':'identity'})
 try:r=urlopen(req,timeout=45)
 except HTTPError as error:r=error
 with r:
  body=r.read(limit+1);status=r.status;final=r.url
  headers={k:v for k,v in r.headers.items()if k.lower()in{'content-type','content-length','etag','last-modified','cache-control','content-encoding'}}
 destination.parent.mkdir(parents=True,exist_ok=True)
 with destination.open('xb')as f:f.write(body)
 evidence={'requested_url':url,'status':status,'final_url':final,'headers':headers,'bytes':len(body),'sha256':sha(body),'truncated':len(body)>limit,'response_limit':limit}
 destination.with_suffix(destination.suffix+'.http.json').write_text(json.dumps(evidence,indent=2)+'\n')
 check(status==200,'HTTP 200 '+path);check(final==url,'No unexpected redirect '+path);check(len(body)<=limit,'Response within bound '+path)
 return body,evidence

def variants(image):
 value=image.get('srcset','')
 if not value:return {}
 result={}
 for item in value.split(','):
  bits=item.strip().split();check(len(bits)==2 and re.fullmatch(r'\d+w',bits[1])is not None,'Valid responsive descriptor')
  width=int(bits[1][:-1]);check(width not in result,'Unique responsive width');result[width]=safe_path(bits[0])
 return result

def difference(kind,label,live,local,extra=None):
 if live==local:return
 row={'kind':kind,'label':label,'live_sha256':sha(live),'local_sha256':sha(local),'live_bytes':len(live),'local_bytes':len(local)}
 if extra:row.update(extra)
 report['differences'].append(row)

def compare_fragment(label,live,local,observed_urls):
 check(Page(live).text==Page(local).text,label+' exact parsed text-node sequence')
 check(Page(live).links==Page(local).links,label+' exact ordered links')
 n=len(report.setdefault('fragments',[]));folder=RUN/'fragments';folder.mkdir(exist_ok=True)
 # These are extracted new evidence artifacts, not copied historical files.
 (folder/f'{n}-live.html').write_text(live);(folder/f'{n}-local.html').write_text(local)
 raw_diff=''.join(difflib.unified_diff(local.splitlines(keepends=True),live.splitlines(keepends=True),fromfile='reviewed-local',tofile='actual-live'))
 (folder/f'{n}.diff').write_text(raw_diff)
 row={'label':label,'raw_exact':live==local,'live_sha256':sha(live.encode()),'local_sha256':sha(local.encode()),'observed_image_url_changes':observed_urls,'raw_diff_file':str((folder/f'{n}.diff').relative_to(ROOT))}
 substituted=local
 for old,new in observed_urls.items():
  check(old in local and new in live,label+' substitution observed in both raw fragments')
  substituted=substituted.replace(old,new)
 row['equal_after_only_observed_image_url_substitutions']=substituted==live
 row['classification']='exact'if live==local else('observed_responsive_urls_only'if substituted==live else'unknown_raw_difference_requires_review')
 report['fragments'].append(row);difference('raw_fragment',label,live.encode(),local.encode(),{'observed_image_url_changes':observed_urls,'classification':row['classification']})

def credit(html,image,label):
 blocks=[x for x in re.findall(r'<details\b[^>]*>.*?</details>',html,re.S)if re.search(r'class="[^"]*(?:destination-credits|explore-credits)',x)]
 items=[x for block in blocks for x in re.findall(r'<li\b[^>]*>.*?</li>',block,re.S)if image['source']in Page(x).links and image['caption']in plain(x)]
 check(len(items)==1,label+' one source-bound credit item');item=items[0];p=Page(item)
 for k in ['caption','creator','license','changes']:check(image[k]in plain(item),label+' visible '+k)
 for k in ['source','license_url']:check(image[k]in p.links,label+' credit link '+k)
 return item

def measure_images():
 node=shutil.which('node');check(bool(node),'Installed Node runtime for Sharp')
 pairs=[[str(ROOT/x['file']),str(ROOT/x['local_file'])]for x in report['images']]
 js="""import sharp from 'sharp';import fs from 'node:fs';const pairs=JSON.parse(fs.readFileSync(0,'utf8')),rows=[];for(const pair of pairs){const decoded=[];for(const path of pair){const{info}=await sharp(path).raw().toBuffer({resolveWithObject:true});decoded.push({width:info.width,height:info.height,channels:info.channels});}rows.push({live:decoded[0],local:decoded[1]});}console.log(JSON.stringify(rows));"""
 measured=json.loads(subprocess.check_output([node,'--input-type=module','-e',js],input=json.dumps(pairs).encode(),cwd=SITE))
 check(len(measured)==len(report['images']),'Every scoped image actually decoded')
 for row,m in zip(report['images'],measured):
  row['decoded_geometry']=m;check(m['live']==m['local'],'Actual decoded local/live geometry '+row['url'])
  if row['expected_dimensions']is not None:check([m['live'][k]for k in ['width','height']]==row['expected_dimensions'],'Decoded expected geometry '+row['url'])
  row['pixel_measurement']='Pending separate measure-images.mjs; no pixel identity inferred from geometry.'
  check(sha((ROOT/row['file']).read_bytes())==row['sha256']and sha((ROOT/row['local_file']).read_bytes())==row['local_sha256'],'Captured and local image stability '+row['url'])

def verify_merge_tree(expected_merge,contract_path,source_hashes):
 """Bind reviewed bytes to the actual commit object before any HTTP request."""
 check(re.fullmatch(r'[0-9a-f]{40}',expected_merge)is not None,'Full commit object identifier for tree binding')
 def git(*args):
  result=subprocess.run(['git','--no-replace-objects',*args],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
  check(result.returncode==0,'Readable expected-merge Git object: '+args[0])
  return result.stdout
 check(git('cat-file','-t',expected_merge).strip()==b'commit','Expected merge is an actual commit object')
 check(git('rev-parse','--verify',expected_merge+'^{commit}').decode().strip()==expected_merge,'Expected commit object resolves exactly')
 contract_path=contract_path.resolve();relative_contract=contract_path.relative_to(ROOT).as_posix()
 def blob(path):
  check(not Path(path).is_absolute()and '..'not in Path(path).parts and ':'not in path and '\x00'not in path,'Canonical repository blob path '+path)
  entries=git('ls-tree','-z',expected_merge,'--',path).split(b'\x00');entries=[x for x in entries if x]
  check(len(entries)==1,'One committed entry '+path)
  header,name=entries[0].split(b'\t',1);mode,kind,oid=header.decode().split()
  check(name.decode()==path and mode in{'100644','100755'}and kind=='blob','Regular committed file '+path)
  return git('cat-file','blob',oid),oid
 committed_contract,contract_oid=blob(relative_contract)
 check(committed_contract==contract_path.read_bytes(),'Expected merge contains exact reviewed contract bytes')
 check(bool(source_hashes),'Nonempty frozen source set for merge binding')
 rows={}
 for path,expected_hash in source_hashes.items():
  check(re.fullmatch(r'[0-9a-f]{64}',expected_hash)is not None,'Valid frozen SHA256 '+path)
  data,oid=blob(path);actual=sha(data)
  check(actual==expected_hash,'Expected merge frozen source blob '+path)
  rows[path]={'git_blob':oid,'sha256':actual,'bytes':len(data)}
 return {'commit':expected_merge,'tree':git('rev-parse',expected_merge+'^{tree}').decode().strip(),'contract_path':relative_contract,'contract_git_blob':contract_oid,'contract_sha256':sha(committed_contract),'sources':rows,'source_count':len(rows),'phase':'Verified before first network request; local Git object proof, not remote evidence authentication.'}

def main(args):
 global RUN
 check(re.fullmatch(r'[0-9a-f]{40}',args.expected_merge)is not None,'Explicit full merge hash')
 check(args.deployment_run>0,'Explicit deployment run')
 dep_path=Path(args.deployment_evidence).resolve();merge_path=Path(args.merge_evidence).resolve();dep=read(dep_path);merge=read(merge_path)
 check(dep.get('status')=='completed' and dep.get('conclusion')=='success','Actual deployment success evidence')
 check(str(dep.get('databaseId',dep.get('id')))==str(args.deployment_run)and dep.get('headSha',dep.get('head_sha'))==args.expected_merge,'Deployment run and head match')
 check(merge.get('state')=='MERGED'and merge.get('mergeCommit',{}).get('oid')==args.expected_merge and bool(merge.get('mergedAt')),'Actual merged publication evidence')
 contract_path=OUT/'reviewed-article-contract.json';local_path=OUT/'local-verification.json';c=read(contract_path);lr=read(local_path)
 check(lr.get('status')=='PASS','Local artifact verification PASS required')
 report['merge_tree_binding']=verify_merge_tree(args.expected_merge,contract_path,c['source_hashes'])
 check(c['route']==ROUTE and c['source_hashes']and all(sha((ROOT/p).read_bytes())==h for p,h in c['source_hashes'].items()),'Actual frozen source set exact')
 stages=read(OUT/'build-results.json');check(len(stages)==13 and len({x['stage']for x in stages})==13 and [x['stage']for x in stages]==[x['stage']for x in read(OUT/'build-plan.json')]==STAGES and all(x['exit_code']==0 and x['source_hashes']==c['source_hashes']for x in stages),'All stages bind the same frozen sources')
 manuscript='kb/research/places/budhakhol-article.md';check(manuscript in c['source_hashes'],'Manuscript explicitly frozen')
 im=c['image'];cap=read(OUT/'capacity/final-proposal.json');candidate=cap['selected']['candidate'];asset='/'+cap['selected']['path']
 check([im['width'],im['height']]==[960,679]and im['creator']=='Pratyush P. Mohapatra, Sumidh Ray, Ashis K. Das, Bharath Bhupathi, Vivek Sarkar, Rakesh K. Mohalik, Manoj V. Nair and Sushil K. Dutta'and im['license']=='CC BY 4.0','Selected photograph identity')
 check(asset=='/assets/jhulana-in-odisha/hindola-raga.jpg','Exact reviewed capacity target')
 check(sha((ROOT/im['original']['path']).read_bytes())==im['original']['sha256'],'Preserved entire original Figure7 exact')
 check(sha((LOCAL/im['src'].lstrip('/')).read_bytes())==im['public']['sha256'],'Local selected photo hash')
 check(sha((LOCAL/asset.lstrip('/')).read_bytes())==candidate['sha256'],'Local reviewed painting hash')
 responsive=read(SITE/'.astro/responsive-image-report.json')['images'];rows=[x for x in responsive if x['src']==im['src']];check(len(rows)==1,'One actual selected responsive record');photo_variants=rows[0]['variants']
 check([(x['width'],x['height'])for x in photo_variants]==[(480,340),(960,679)],'Selected responsive geometry contract')
 for x in photo_variants:check(sha((LOCAL/x['src'].lstrip('/')).read_bytes())==x['sha256'],'Local reviewed variant hash '+str(x['width']))
 RUN=TOOLS/'captures'/datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S.%fZ');RUN.mkdir(parents=True,exist_ok=False)
 report.update(expected_merge=args.expected_merge,deployment_run=args.deployment_run,source_hashes=c['source_hashes'],contract_sha256=sha(contract_path.read_bytes()),build_results_sha256=sha((OUT/'build-results.json').read_bytes()),capacity_proposal_sha256=sha((OUT/'capacity/final-proposal.json').read_bytes()),local_verification_sha256=sha(local_path.read_bytes()),deployment_evidence_sha256=sha(dep_path.read_bytes()),merge_evidence_sha256=sha(merge_path.read_bytes()),raw_directory=str(RUN.relative_to(ROOT)))
 images={};local_pages={};additional_painting=[]
 def pair(a,b,label,base_dimensions):
  check(a.get('src')==b.get('src'),label+' same base image URL')
  check({k:v for k,v in a.items()if k!='srcset'}=={k:v for k,v in b.items()if k!='srcset'},label+' exact non-srcset image attributes')
  source=safe_path(a['src']);images[source]={'local_url':source,'expected_dimensions':base_dimensions};av,bv=variants(a),variants(b)
  check(set(av)==set(bv),label+' same responsive widths');changes={}
  for width,url in av.items():
   local=bv[width];check(re.fullmatch(r'/images/responsive/[0-9a-f]{16}-'+str(width)+r'\.webp',url)is not None and re.fullmatch(r'/images/responsive/[0-9a-f]{16}-'+str(width)+r'\.webp',local)is not None,label+' observed content-addressed variant')
   if source==im['src']:dimensions=next([v['width'],v['height']]for v in photo_variants if v['width']==width)
   else:
    # Other emitted variants are checked against their actual local decoded geometry.
    dimensions=None
   record={'local_url':local,'expected_dimensions':dimensions}
   if url in images:check(images[url]==record,label+' consistent variant pairing')
   images[url]=record
   if url!=local:changes[local]=url
  return changes
 for route in ROUTES:
  dest=RUN/'pages'/route.strip('/')/'index.html';raw,http=fetch(route,dest,20_000_000);html=raw.decode('utf-8');p=Page(html)
  lp=LOCAL/route.strip('/')/'index.html';local_raw=lp.read_bytes();local=local_raw.decode('utf-8');q=Page(local);local_pages[str(lp)]=sha(local_raw)
  report['routes'].append({'route':route,'file':str(dest.relative_to(ROOT)),'local_sha256':sha(local_raw),**http});difference('full_page',route,raw,local_raw)
  analytics=lambda x:[v for v in re.findall(r'<script\b[^>]*>.*?</script>',x,re.S)if re.search('analytics|googletagmanager|google-analytics|gtag',v,re.I)]
  report.setdefault('analytics',[]).append({'route':route,'live_scripts':analytics(html),'local_scripts':analytics(local),'raw_equal':analytics(html)==analytics(local),'limit':'Retained in raw page comparison; not removed or accepted automatically.'})
  check(len(p.ids)==len(set(p.ids)),route+' unique IDs');check(p.meta.get('robots')==q.meta.get('robots'),route+' reviewed crawler policy')
  check(not any(x in html for x in ['kaincha-and-golden-grass','golden-grass-square-box.jpg','Kaincha: Making with Golden Grass','Golden grass takes its name from the lustre of the dried material.','Puchi: A Game of Movement and Song','puchi-classroom-','In Puchi, the song belongs to the play.']),route+' private Puchi and Kaincha absent')
  check(not any(x.startswith(('/kb/','/outputs/'))for x in p.links+[i.get('src','')for i in p.images]),route+' no internal resource URLs')
  if route in[ROUTE,PAINTING]:
   actual,expected=fragment(html),fragment(local);ap,ep=Page(actual),Page(expected);subs={};check(len(ap.images)==len(ep.images),route+' same article image count')
   if route==ROUTE:
    check(sha(expected.encode())==lr['editions']['dist-publish']['article_sha256'],'Local primary article unchanged since verification')
    check([plain(x)for x in re.findall(r'<h1\b[^>]*>(.*?)</h1>',actual,re.S)]==['Budhakhol: Five Shrines on a Wooded Hill'],'Actual exact article title')
    paragraphs=[plain(re.sub(r'<sup\b[^>]*>.*?</sup>','',x,flags=re.S))for x in re.findall(r'<p\b[^>]*>(.*?)</p>',actual,re.S)]
    for para in c['paragraphs']:check(para in paragraphs,'Contract visible paragraph '+para[:35])
    refs=[x for x in ap.links if x.startswith('#user-content-fn-')];backs=[x for x in ap.links if x.startswith('#user-content-fnref-')]
    check(len(refs)==c['markers']==4 and len(set(refs))==c['notes']==2 and len(backs)==len(set(backs))==4 and all(x[1:]in p.ids for x in refs+backs),'Four source markers two notes and four distinct valid returns')
    for url in c['source_urls']+['/destinations/kalinga-ghati/','/destinations/taptapani/','/destinations/hills/']+['/contribute/?page=%2Fdestinations%2Fbudhakhol%2F']:check(url in ap.links,'Actual source or reading link '+url)
    for value in ['By Ahimanikya Satapathy','Footnotes & Sources','Continue reading','Further reading','Suggest an update']:check(value in plain(actual),'Actual visible '+value)
    figures=[x for x in re.findall(r'<figure\b[^>]*>.*?</figure>',actual,re.S)if im['src']in[i.get('src')for i in Page(x).images]];check(len(figures)==1,'One selected photo figure');fp=Page(figures[0])
    for key in ['caption','creator','license','changes']:check(im[key]in plain(figures[0]),'Actual scoped photo '+key)
    for key in ['source','license_url']:check(im[key]in fp.links,'Actual photo rights '+key)
    check('©'in plain(figures[0])and 'Photograph by'not in plain(figures[0]),'Eight copyright authors, no photographer inference')
    hero=next(x for x in ap.images if x.get('src')==im['src']);lh=next(x for x in ep.images if x.get('src')==im['src'])
    check([hero.get(k)for k in['alt','width','height','loading','fetchpriority']]==[im['alt'],'960','679','eager','high'],'Actual selected full-frame hero attributes')
    check(set(variants(hero))=={480,960}and variants(lh)=={v['width']:v['src']for v in photo_variants},'Hero actual responsive inventory')
    subs.update(pair(hero,lh,'Selected photograph',[960,679]))
    for ai,li in zip(ap.images,ep.images):
     if li.get('src')!=im['src']:
      check({k:v for k,v in ai.items()if k!='srcset'}=={k:v for k,v in li.items()if k!='srcset'},'Unchanged related-reading image non-URL attributes')
      av,lv=variants(ai),variants(li);check(set(av)==set(lv),'Related-reading responsive widths preserved')
      changed={lv[w]:av[w]for w in av if av[w]!=lv[w]}
      if changed:
       subs.update(changed);report.setdefault('unfetched_related_image_url_differences',[]).append({'source':li['src'],'observed_url_changes':changed,'limit':'Outside bounded image fetch scope; raw fragment difference retained for separate review, not accepted or decoded here.'})
    for key in ['og:image','twitter:image']:check(p.meta.get(key)==ORIGIN+im['src'],'Actual photo sharing '+key)
    check(p.meta.get('og:image:width')=='960'and p.meta.get('og:image:height')=='679','Photo sharing geometry')
   else:
    check(sha(expected.encode())==lr['painting_preservation']['dist-publish']['article_sha256'],'Reviewed local painting article unchanged')
    check(cap['selected']['source_url']in ap.links and 'Image released under CC0. Full frame, resized and compressed for web delivery.'in plain(actual),'Actual painting credit and exact existing disclosure')
    selected=[(a,b)for a,b in zip(ap.images,ep.images)if b.get('src')==asset];check(len(selected)==1,'One affected painting image')
    for a,b in zip(ap.images,ep.images):
     src=safe_path(b['src'])
     if src==asset:dims=[candidate['width'],candidate['height']]
     else:
      additional_painting.append(src);dims=None
     subs.update(pair(a,b,'Painting article image '+src,dims))
    for key in ['og:image','twitter:image']:check(p.meta.get(key)==ORIGIN+asset,'Painting sharing '+key)
    check(p.meta.get('og:image:width')==str(candidate['width'])and p.meta.get('og:image:height')==str(candidate['height']),'Painting sharing geometry')
   compare_fragment(route,actual,expected,subs)
  else:
   cards=lambda x:[v for v in re.findall(r'<article\b[^>]*>.*?</article>',x,re.S)if 'href="'+ROUTE+'"'in v]
   ac,ec=cards(html),cards(local);check(len(ac)==len(ec)==1,route+' one Budhakhol card');ap,ep=Page(ac[0]),Page(ec[0]);check(len(ap.images)==len(ep.images)==1,route+' one preview image')
   check([plain(x)for x in re.findall(r'<p\b[^>]*>(.*?)</p>',ac[0],re.S)].count(c['preview_summary'])==1,route+' exact summary paragraph')
   check(any(re.sub(r'\s*↗$','',plain(x))=='Budhakhol'for x in re.findall(r'<h[23]\b[^>]*>(.*?)</h[23]>',ac[0],re.S)),route+' exact preview title')
   ai,li=ap.images[0],ep.images[0];check([ai.get(k)for k in['src','alt','width','height','loading']]==[im['src'],im['alt'],'960','679','lazy'],route+' preview photo identity and geometry')
   check(set(variants(ai))==({480,960}if route=='/explore/'else set()),route+' actual expected responsive scope')
   compare_fragment(route+' card',ac[0],ec[0],pair(ai,li,route+' preview',[960,679]))
   compare_fragment(route+' credit',credit(html,im,route),credit(local,im,route+' local'),{})
 required={im['src'],asset};check(required.issubset(images),'Both actual scoped base images scheduled')
 report['additional_painting_images']={'count':len(additional_painting),'sources':additional_painting,'limit':'Only actual additional painting-article images are checked; no unrelated painting is invented.'}
 check(0<len(images)<=20,'Bounded actual article image inventory')
 for i,(url,pairing)in enumerate(images.items()):
  local_url=pairing['local_url'];dest=RUN/'images'/(str(i)+Path(url).suffix);raw,http=fetch(url,dest,25_000_000);lp=LOCAL/local_url.lstrip('/');local=lp.read_bytes()
  for u,b in [(url,raw),(local_url,local)]:
   if u.startswith('/images/responsive/'):check(Path(u).name.startswith(sha(b)[:16]+'-'),'Actual responsive content address '+u)
  row={'url':url,'local_url':local_url,'file':str(dest.relative_to(ROOT)),'local_file':str(lp.relative_to(ROOT)),'local_bytes':len(local),'local_sha256':sha(local),'byte_match':raw==local,'expected_dimensions':pairing['expected_dimensions'],'review_required':raw!=local,**http}
  report['images'].append(row);difference('image_bytes',url,raw,local,{'file':row['file'],'local_url':local_url})
 measure_images()
 check(sha((OUT/'build-results.json').read_bytes())==report['build_results_sha256']and sha((OUT/'capacity/final-proposal.json').read_bytes())==report['capacity_proposal_sha256'],'Build and capacity evidence stable through capture')
 check(len(report['routes'])==5 and {x['route']for x in report['routes']}==set(ROUTES)and all(x['status']==200 for x in report['routes']),'Five exact successful route captures')
 check({im['src'],asset}.issubset({x['url']for x in report['images']}),'Both base images successfully captured')
 check(all(sha(Path(p).read_bytes())==h for p,h in local_pages.items()),'Scoped local pages stable through capture')
 check(all(sha((ROOT/p).read_bytes())==h for p,h in c['source_hashes'].items()),'Frozen sources unchanged through capture')
 check(sha(contract_path.read_bytes())==report['contract_sha256']and sha(local_path.read_bytes())==report['local_verification_sha256'],'Contract and local verification stable')
 report['status']='REVIEW_DIFFERENCES'if report['differences']or any(x['review_required']for x in report['images'])else'CAPTURE_MATCH'
 report['next_required']='Run separate measure-images.mjs; coordinator and independent reviewer inspect actual differing image bytes visually. HTTP capture is not a publication completion claim.'

if __name__=='__main__':
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--expected-merge',required=True);parser.add_argument('--deployment-run',required=True,type=int);parser.add_argument('--deployment-evidence',required=True);parser.add_argument('--merge-evidence',required=True);args=parser.parse_args()
 try:main(args)
 except Exception as error:report.update(status='FAIL',error=str(error));raise
 finally:
  if RUN is not None:(RUN/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
  (TOOLS/'live-verification.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
