"""Check the frozen article against actual built pages, images and protected scope."""
import hashlib,json,re,subprocess,shutil
from pathlib import Path
from html import unescape
from html.parser import HTMLParser
O=Path(__file__).resolve().parent;R=O.parents[1];S=R/'projects/site'
H=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
J=lambda p:json.loads(p.read_text())
class Text(HTMLParser):
 def __init__(self,s):super().__init__();self.parts=[];self.feed(s)
 def handle_data(self,s):self.parts.append(s)
def plain(s):return ' '.join(''.join(Text(s).parts).split())
class Page(HTMLParser):
 def __init__(self,s):super().__init__();self.ids=[];self.links=[];self.images=[];self.meta={};self.feed(s)
 def handle_starttag(self,t,a):
  a=dict(a)
  if 'id' in a:self.ids.append(a['id'])
  if t=='a':self.links.append(a.get('href',''))
  if t=='img':self.images.append(a)
  if t=='meta':self.meta[a.get('property',a.get('name',''))]=a.get('content')
report={'status':'RUNNING','checks':[],'limits':['Local artifacts only; browser and hosted/live verification remain separate.','Source text, image identities and protected scope are checked; this is not factual or visual approval.']}
def check(ok,label):
 assert ok,label
 report['checks'].append(label)
def fragment(s):
 a=re.findall(r'<article\b[^>]*class="[^"]*article-reading[^"]*"[^>]*>.*?</article>',s,re.S)
 check(len(a)==1,'one article-reading body');return a[0]
decoded_expectations={}
def emitted_image(path,width,height,sha,label):
 check(path.is_file() and H(path)==sha,label+' exact bytes')
 decoded_expectations[str(path)]={'width':width,'height':height,'label':label}
def decode_emitted_images():
 node=shutil.which('node');check(bool(node),'Node runtime available for actual Sharp decoding')
 script="""import sharp from 'sharp';import fs from 'node:fs';
 const paths=JSON.parse(fs.readFileSync(0,'utf8')),rows=[];
 for(const path of paths){const {info}=await sharp(path).raw().toBuffer({resolveWithObject:true});const m=await sharp(path).metadata();rows.push({path,width:info.width,height:info.height,channels:info.channels,format:m.format,orientation:m.orientation??null});}
 console.log(JSON.stringify({node:process.version,sharp:sharp.versions.sharp,images:rows}));"""
 measured=json.loads(subprocess.check_output([node,'--input-type=module','-e',script],input=json.dumps(list(decoded_expectations)).encode(),cwd=S))
 check(len(measured['images'])==len(decoded_expectations),'every scoped image decoded')
 for x in measured['images']:
  expected=decoded_expectations[x['path']];check([x['width'],x['height']]==[expected['width'],expected['height']],expected['label']+' decoded geometry')
 report['decoded_images']=measured
def srcset_matches(img,variants,label):
 entries=[]
 for item in img.get('srcset','').split(','):
  bits=item.strip().split();check(len(bits)==2 and re.fullmatch(r'\d+w',bits[1]) is not None,label+' valid srcset entry')
  entries.append((bits[0],int(bits[1][:-1])))
 check(entries==[(v['src'],v['width'])for v in variants],label+' actual variant URLs and widths')
 check(bool(img.get('sizes')),label+' responsive sizes present')
def credit_item(html,image,label):
 details=[x for x in re.findall(r'<details\b[^>]*>.*?</details>',html,re.S) if re.search(r'class="[^"]*(?:destination-credits|explore-credits)',x)]
 items=[x for block in details for x in re.findall(r'<li\b[^>]*>.*?</li>',block,re.S) if image['source'] in Page(x).links]
 check(len(items)==1,label+' unique photo-specific credit item');item=items[0];q=Page(item)
 for key in ['caption','creator','license','changes']:check(image[key] in plain(item),label+' scoped '+key)
 for key in ['source','license_url']:check(image[key] in q.links,label+' scoped '+key)
def private_exclusions(base,edition,protected,image,variants):
 allowed_hashes={image['public']['sha256'],*(v['sha256']for v in variants)}
 private={R/x['path']for x in protected if 'kaincha' in x['path'].lower()}
 private.add(R/image['original']['path'])
 for folder in [O/'media',O/'research']:
  private.update(p for p in folder.rglob('*')if p.is_file() and H(p) not in allowed_hashes)
 check(any('kaincha' in str(p).lower()for p in private),edition+' private Kaincha reference set present')
 identities={}
 for p in private:identities.setdefault(p.stat().st_size,{})[H(p)]=str(p.relative_to(R))
 files=[p for p in base.rglob('*')if p.is_file()];name_hits=[];hash_hits=[];text_hits=[];hash_scans=0
 forbidden=['Golden grass takes its name from the lustre of the dried material.','Kaincha: Making with Golden Grass','kaincha-and-golden-grass','golden-grass-square-box.jpg']
 for p in files:
  relative=str(p.relative_to(base))
  if 'kaincha' in relative.lower() or p.name==Path(image['original']['path']).name:name_hits.append(relative)
  size=p.stat().st_size
  if size in identities:
   hash_scans+=1;digest=H(p)
   if digest in identities[size]:hash_hits.append({'public_path':relative,'private_source':identities[size][digest],'sha256':digest})
  if p.suffix.lower()in{'.html','.json','.txt','.md','.xml','.js','.mjs'}:
   text=p.read_text(errors='replace')
   matches=[x for x in forbidden if x in text or x in plain(text)]
   if matches:text_hits.append({'path':relative,'matches':matches})
 result={'private_source_files':len(private),'public_files':len(files),'size_matched_hash_scans':hash_scans,'filename_hits':name_hits,'exact_private_hash_hits':hash_hits,'private_text_hits':text_hits}
 report.setdefault('private_exclusion',{})[edition]=result
 check(not (base/'kb').exists() and not (base/'outputs').exists(),edition+' no internal research trees')
 check(not name_hits and not hash_hits and not text_hits,edition+' aggregate private names, renamed-copy hashes and draft content excluded')
def main():
 c=J(O/'reviewed-article-contract.json');im=c['image'];route=c['route'];stages=J(O/'build-results.json')
 check(route=='/destinations/sikharchandi/','actual scoped route')
 check([x['stage'] for x in stages]==c['stages'] and all(x['exit_code']==0 for x in stages),'all existing release stages passed')
 for p,h in c['source_hashes'].items():check(H(R/p)==h,'frozen input '+p)
 check(all(x['source_hashes']==c['source_hashes'] for x in stages),'same frozen sources in every stage')
 check([im['width'],im['height']]==[800,1067] and im['creator']=='Hemant_sahu_Raj' and im['license']=='CC BY-SA 4.0','selected photograph identity')
 check(H(R/im['original']['path'])==im['original']['sha256'],'original photograph preserved')
 rows=[x for x in J(S/'.astro/responsive-image-report.json')['images'] if x['src']==im['src']];check(len(rows)==1,'single responsive source');variants=rows[0]['variants']
 check([[x['width'],x['height']] for x in variants]==[[480,640],[800,1067]],'responsive report expected dimensions; actual decoding follows')
 check(J(S/'editions/search-candidate.json')['pages'] and next(x for x in J(S/'editions/search-candidate.json')['pages'] if x['route']==route)['decision']=='hold','new article search hold')
 bodies=[];report['editions']={}
 for edition in ['dist','dist-coast','dist-publish']:
  base=S/edition;html=(base/route.strip('/')/'index.html').read_text();body=fragment(html);bodies.append(body);p=Page(html)
  check(len(p.ids)==len(set(p.ids)),edition+' unique IDs')
  refs=[x for x in p.links if x.startswith('#user-content-fn-')];back=[x for x in p.links if x.startswith('#user-content-fnref-')]
  check(len(refs)==6 and len(set(refs))==4 and len(back)==6 and len(set(back))==6 and all(x[1:] in p.ids for x in refs+back),edition+' six markers four notes and returns')
  paras=[plain(re.sub(r'<sup\b[^>]*>.*?</sup>','',x,flags=re.S)) for x in re.findall(r'<p\b[^>]*>(.*?)</p>',body,re.S)]
  for para in c['paragraphs']:check(para in paras,edition+' source paragraph '+para[:35])
  for url in c['source_urls']:check(url in p.links,edition+' source link '+url)
  for text in ['By Ahimanikya Satapathy','Footnotes & Sources','Continue reading','Further reading','Suggest an update']:check(text in plain(body),edition+' visible '+text)
  check('/contribute/?page=%2Fdestinations%2Fsikharchandi%2F' in p.links,edition+' contribution route')
  for k in ['og:image','twitter:image']:check(p.meta.get(k)=='https://projectodisha.org'+im['src'],edition+' '+k)
  for k in ['width','height']:check(p.meta.get('og:image:'+k)==str(im[k]),edition+' sharing geometry '+k)
  check('noindex' in p.meta.get('robots',''),edition+' search hold rendered')
  figures=[x for x in re.findall(r'<figure\b[^>]*>.*?</figure>',body,re.S) if im['src'] in x];check(len(figures)==1,edition+' one photograph figure');fp=Page(figures[0]);hero=next(x for x in fp.images if x.get('src')==im['src'])
  check([hero.get(k) for k in ['alt','width','height','loading','fetchpriority']]==[im['alt'],'800','1067','eager','high'],edition+' hero dimensions and loading')
  srcset_matches(hero,variants,edition+' hero')
  for value in [im['caption'],im['creator'],im['license'],im['changes']]:check(value in plain(figures[0]),edition+' visible attribution '+value)
  for url in [im['source'],im['license_url']]:check(url in fp.links,edition+' rights link')
  emitted_image(base/im['src'].lstrip('/'),im['width'],im['height'],im['public']['sha256'],edition+' base photograph')
  for v in variants:emitted_image(base/v['src'].lstrip('/'),v['width'],v['height'],v['sha256'],edition+' variant '+str(v['width']))
  for incoming in ['destinations/hills','destinations','explore']:
   s=(base/incoming/'index.html').read_text();cards=[x for x in re.findall(r'<article\b[^>]*>.*?</article>',s,re.S) if 'href="'+route+'"' in x];check(len(cards)==1,edition+' one incoming '+incoming);cp=Page(cards[0])
   photos=[x for x in cp.images if x.get('src')==im['src']];check(len(photos)==1,edition+' unique photograph preview '+incoming);preview=photos[0]
   check([preview.get(k)for k in ['alt','width','height','loading']]==[im['alt'],str(im['width']),str(im['height']),'lazy'],edition+' preview identity geometry and loading '+incoming)
   headings=[plain(x)for x in re.findall(r'<h[23]\b[^>]*>(.*?)</h[23]>',cards[0],re.S)]
   check(any(re.sub(r'\s*↗$','',x)=='Sikharchandi'for x in headings),edition+' exact preview title '+incoming)
   if incoming=='explore':srcset_matches(preview,variants,edition+' Explore preview')
   else:check(not preview.get('srcset'),edition+' unchanged plain image card '+incoming)
   check(c['preview_summary'] in plain(cards[0]),edition+' exact summary '+incoming)
   credit_item(s,im,edition+' '+incoming)
  for r in c['reading_routes']:check(r in p.links and (base/r.strip('/')/'index.html').exists(),edition+' working reading path '+r)
  desc=c['dhaga_descriptor'];pdf=base/'archive'/desc['asset_name'];check(pdf.is_file() and pdf.stat().st_size==desc['bytes'] and H(pdf)==desc['sha256'],edition+' exact pinned Dhaga PDF bytes')
  report['editions'][edition]={'article_sha256':hashlib.sha256(body.encode()).hexdigest(),'markers':len(refs),'notes':len(set(refs))}
 check(bodies[0]==bodies[1]==bodies[2],'article identical across three editions')
 for x in J(O/'protected-preparation.json'):check(H(R/x['path'])==x['sha256'],'protected '+x['path'])
 own=J(O/'protected-ownership.json');op=J(R/'kb/team/operations.json');check(all(op[k]==v for k,v in own.items()),'foreign ownership exact')
 cap=c['capacity'];asset=cap['selected']['path'];check(asset=='assets/ashta-nayika/abhisarika-met.jpg','bounded capacity target')
 check(H(R/'kb/research/media/nayika/abhisarika-met.jpg')==cap['source']['sha256'],'painting original exact')
 for ed in ['public','dist','dist-coast']:check(H(S/ed/asset)==cap['source']['sha256'],ed+' painting source exact')
 check(H(S/'dist-publish'/asset)==cap['candidate']['sha256'],'reviewed painting derivative exact')
 painting_route=cap['selected']['page'];coast_paint=(S/'dist-coast'/painting_route).read_text();publish_paint=(S/'dist-publish'/painting_route).read_text()
 coast_body=fragment(coast_paint);publish_body=fragment(publish_paint)
 check(fragment((S/'dist'/painting_route).read_text())==coast_body,'painting full and coast articles exact')
 old='public domain.';new='public domain. Full frame, resized and compressed for web delivery.'
 check(coast_body.count(old)==1,'unique bounded painting disclosure target')
 check(publish_body==coast_body.replace(old,new),'entire painting article preserved with only reviewed disclosure transformation')
 cp=Page(coast_body);pp=Page(publish_paint)
 figures=[x for x in re.findall(r'<figure\b[^>]*>.*?</figure>',publish_body,re.S)if '/'+asset in [i.get('src')for i in Page(x).images]]
 check(len(figures)==1 and cap['selected']['source_url'] in Page(figures[0]).links and new in plain(figures[0]),'painting-specific figure credit and exact disclosure retained')
 check(Page(publish_body).images==cp.images,'all painting article image elements unchanged')
 others=[i for i in cp.images if i.get('src','').startswith('/') and i.get('src')!='/'+asset]
 for i in others:check(H(S/'dist-coast'/i['src'].lstrip('/'))==H(S/'dist-publish'/i['src'].lstrip('/')),'unaffected painting article image bytes '+i['src'])
 report['painting_preservation']={'coast_article_sha256':hashlib.sha256(coast_body.encode()).hexdigest(),'published_article_sha256':hashlib.sha256(publish_body.encode()).hexdigest(),'allowed_article_transform':{'from':old,'to':new,'occurrences':1},'other_images_checked':len(others),'other_image_sources':[i['src']for i in others]}
 check(pp.meta.get('og:image')=='https://projectodisha.org/'+asset and pp.meta.get('twitter:image')=='https://projectodisha.org/'+asset,'painting sharing asset unchanged')
 check(pp.meta.get('og:image:width')=='1488' and pp.meta.get('og:image:height')=='2048','painting share geometry retained')
 for ed in ['public','dist','dist-coast']:emitted_image(S/ed/asset,cap['source']['width'],cap['source']['height'],cap['source']['sha256'],ed+' painting original')
 emitted_image(S/'dist-publish'/asset,cap['candidate']['width'],cap['candidate']['height'],cap['candidate']['sha256'],'published painting derivative')
 decode_emitted_images()
 protected=J(O/'protected-preparation.json')
 for ed in ['dist-coast','dist-publish']:private_exclusions(S/ed,ed,protected,im,variants)
 files=[p for p in (S/'dist-publish').rglob('*') if p.is_file()];size=sum(p.stat().st_size for p in files);check(size<1000000000,'actual package under strict limit')
 report.update(status='PASS',publication_bytes=size,publication_files=len(files),remaining_bytes=1000000000-size,checks_passed=len(report['checks']))
if __name__=='__main__':
 try:main()
 except Exception as e:report.update(status='FAIL',error=str(e));raise
 finally:(O/'local-verification.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
