"""Verify actual release artifacts against separately reviewed Budhakhol inputs."""
import hashlib,json,re,subprocess
from pathlib import Path
from html.parser import HTMLParser
O=Path(__file__).resolve().parent;R=O.parents[1];S=R/'projects/site'
H=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
J=lambda p:json.loads(p.read_text())
class Page(HTMLParser):
 def __init__(self,s):super().__init__();self.ids=[];self.links=[];self.images=[];self.text=[];self.meta={};self.feed(s)
 def handle_starttag(self,t,a):
  a=dict(a)
  if 'id'in a:self.ids.append(a['id'])
  if t=='a':self.links.append(a.get('href',''))
  if t=='img':self.images.append(a)
  if t=='meta':self.meta[a.get('property',a.get('name',''))]=a.get('content')
 def handle_data(self,s):self.text.append(s)
def plain(s):return ' '.join(''.join(Page(s).text).split())
def article(s):
 a=re.findall(r'<article\b[^>]*class="[^"]*article-reading[^"]*"[^>]*>.*?</article>',s,re.S)
 assert len(a)==1,'one primary article';return a[0]
report={'status':'RUNNING','checks':[],'limits':['Local artifact verification; no factual, visual or live-delivery approval inferred.']}
def check(ok,label):
 assert ok,label
 report['checks'].append(label)
def main():
 c=J(O/'reviewed-article-contract.json');im=c['image'];route=c['route'];stages=J(O/'build-results.json');protected=J(O/'protected-preparation.json')
 check([x['stage'] for x in stages]==[x['stage'] for x in J(O/'build-plan.json')] and all(x['exit_code']==0 for x in stages),'all existing release stages passed')
 for p,h in c['source_hashes'].items():check(H(R/p)==h,'frozen input '+p)
 check(all(x['source_hashes']==c['source_hashes'] for x in stages),'same frozen inputs across release stages')
 for row in protected:check(H(R/row['path'])==row['sha256'],'protected '+row['path'])
 ops=J(R/'kb/team/operations.json')
 for k,v in J(O/'protected-ownership.json').items():check(ops[k]==v,'foreign ownership '+k)
 rows=[x for x in J(S/'.astro/responsive-image-report.json')['images'] if x['src']==im['src']];check(len(rows)==1,'one responsive source');variants=rows[0]['variants'];check([[v['width'],v['height']]for v in variants]==[[480,340],[960,679]] and len({v['src']for v in variants})==2,'pinned unique480/960 variants and geometry')
 check(H(R/im['original']['path'])==im['original']['sha256'],'original photograph exact')
 image_paths={};bodies=[];report['editions']={}
 for edition in ['dist','dist-coast','dist-publish']:
  base=S/edition;s=(base/route.strip('/')/'index.html').read_text();body=article(s);bodies.append(body);p=Page(s)
  check(len(p.ids)==len(set(p.ids)),edition+' unique IDs')
  refs=[u for u in p.links if u.startswith('#user-content-fn-')];backs=[u for u in p.links if u.startswith('#user-content-fnref-')]
  check(len(refs)==c['markers'] and len(set(refs))==c['notes'] and len(backs)==c['markers'] and len(set(backs))==c['markers'] and all(u[1:]in p.ids for u in refs+backs),edition+' native footnotes and returns')
  paras=[plain(re.sub(r'<sup\b[^>]*>.*?</sup>','',v,flags=re.S)) for v in re.findall(r'<p\b[^>]*>(.*?)</p>',body,re.S)]
  for text in c['paragraphs']:check(text in paras,edition+' reviewed paragraph '+text[:35])
  for url in c['source_urls']:check(url in p.links,edition+' source '+url)
  for t in ['By Ahimanikya Satapathy','Footnotes & Sources','Continue reading','Further reading','Suggest an update']:check(t in plain(body),edition+' visible '+t)
  check('/contribute/?page=%2Fdestinations%2Fbudhakhol%2F'in p.links,edition+' specific contribution link')
  for k in ['og:image','twitter:image']:check(p.meta.get(k)=='https://projectodisha.org'+im['src'],edition+' '+k)
  for k in ['width','height']:check(p.meta.get('og:image:'+k)==str(im[k]),edition+' sharing '+k)
  check('noindex'in p.meta.get('robots',''),edition+' search hold')
  pdf=J(R/'projects/odia-dhaga/pdf-delivery.json');pdfpath=base/'archive'/pdf['asset_name'];check(pdfpath.stat().st_size==pdf['bytes'] and H(pdfpath)==pdf['sha256'],edition+' pinned actual Dhaga PDF bytes')
  figures=[v for v in re.findall(r'<figure\b[^>]*>.*?</figure>',body,re.S) if im['src']in v];check(len(figures)==1,edition+' unique photo figure');fp=Page(figures[0]);hero=next(v for v in fp.images if v.get('src')==im['src'])
  check([hero.get(k) for k in ['alt','width','height','loading','fetchpriority']]==[im['alt'],str(im['width']),str(im['height']),'eager','high'],edition+' photo geometry, alt and loading')
  for key in ['caption','creator','license','changes']:check(im[key]in plain(figures[0]),edition+' photo '+key)
  for key in ['source','license_url']:check(im[key]in fp.links,edition+' rights '+key)
  def image_set(image,label):
   entries=[x.strip().split() for x in image.get('srcset','').split(',')];check(entries==[[v['src'],str(v['width'])+'w']for v in variants],label+' actual responsive variants');check(bool(image.get('sizes')),label+' responsive sizes')
  image_set(hero,edition+' hero')
  for row in [{'src':im['src'],'width':im['width'],'height':im['height'],'sha256':im['public']['sha256']},*variants]:
   path=base/row['src'].lstrip('/');check(H(path)==row['sha256'],edition+' exact image '+row['src']);image_paths[str(path)]={k:row[k]for k in ['width','height']}
  for incoming in ['destinations/hills','destinations','explore']:
   h=(base/incoming/'index.html').read_text();cards=[v for v in re.findall(r'<article\b[^>]*>.*?</article>',h,re.S) if 'href="'+route+'"'in v];check(len(cards)==1,edition+' one incoming '+incoming);cp=Page(cards[0]);check(c['preview_title']in plain(cards[0]) and c['preview_summary']in plain(cards[0]),edition+' exact preview text '+incoming);images=[v for v in cp.images if v.get('src')==im['src']];check(len(images)==1,edition+' preview photo '+incoming);
   preview=images[0]
   check([preview.get(k)for k in ['alt','width','height','loading']]==[im['alt'],str(im['width']),str(im['height']),'lazy'],edition+' preview geometry/alt/loading '+incoming)
   if incoming=='explore':image_set(preview,edition+' preview '+incoming)
   else:check('srcset'not in preview,edition+' existing base-image card '+incoming)
   details=[v for v in re.findall(r'<details\b[^>]*>.*?</details>',h,re.S) if 'destination-credits'in v or 'explore-credits'in v]
   credits=[v for d in details for v in re.findall(r'<li\b[^>]*>.*?</li>',d,re.S) if im['caption']in plain(v)];check(len(credits)==1,edition+' unique preview credit '+incoming)
   for k in ['creator','license','changes']:check(im[k]in plain(credits[0]),edition+' preview '+k+' '+incoming)
   for k in ['source','license_url']:check(im[k]in Page(credits[0]).links,edition+' preview rights '+incoming)
  report['editions'][edition]={'article_sha256':hashlib.sha256(body.encode()).hexdigest(),'markers':len(refs),'notes':len(set(refs))}
 check(len(set(bodies))==1,'article exact across all local editions')
 proposal=J(O/'capacity/final-proposal.json')['selected'];baseline=J(O/'capacity/jhulana-baseline.json')['editions'];report['painting_preservation']={}
 check(H(S/'public'/proposal['path'])==proposal['original']['sha256'],'painting repository original exact')
 check(H(R/'kb/research/media/jhulana/hindola-raga.jpg')==proposal['original']['sha256'],'painting KB original exact')
 for edition in ['dist','dist-coast','dist-publish']:
  base=S/edition;html=(base/proposal['page']).read_text();body=article(html);pg=Page(html)
  check(hashlib.sha256(body.encode()).hexdigest()==baseline[edition]['article_sha256'],edition+' existing painting article exact')
  check(proposal['source_url'] in pg.links,edition+' museum source credit retained')
  expected=proposal['candidate'] if edition=='dist-publish' else proposal['original'];path=base/proposal['path']
  check(H(path)==expected['sha256'],edition+' exact reviewed painting asset')
  image_paths[str(path)]={k:expected[k]for k in ['width','height']}
  check(pg.meta.get('og:image')=='https://projectodisha.org/'+proposal['path'],edition+' painting sharing source')
  check(all(pg.meta.get('og:image:'+k)==str(expected[k])for k in ['width','height']),edition+' actual painting sharing geometry')
  if edition=='dist-publish':check('Full frame, resized and compressed for web delivery.'in plain(body),edition+' painting transformation disclosed')
  report['painting_preservation'][edition]={'article_sha256':hashlib.sha256(body.encode()).hexdigest(),'image_sha256':H(path),'dimensions':[expected['width'],expected['height']]}
 script="""import sharp from 'sharp';import fs from 'node:fs';const paths=JSON.parse(fs.readFileSync(0,'utf8')),result=[];for(const path of paths){const {info}=await sharp(path).raw().toBuffer({resolveWithObject:true});result.push({path,width:info.width,height:info.height});}console.log(JSON.stringify(result));"""
 measured=json.loads(subprocess.check_output(['node','--input-type=module','-e',script],input=json.dumps(list(image_paths)).encode(),cwd=S))
 for row in measured:check({k:row[k]for k in ['width','height']}==image_paths[row['path']],'decoded geometry '+row['path'])
 report['decoded_images']=measured
 # Internal drafts/captures and original panel source must not enter dedicated public artifacts.
 private={R/x['path'] for x in protected if any(t in x['path'].lower() for t in ['puchi','kaincha'])};private.add(R/im['original']['path'])
 private.update(p for p in (R/'outputs/antaranga-after-sikharchandi-20261129').rglob('*')if p.is_file())
 allowed={im['public']['sha256'],*(v['sha256']for v in variants)}
 for folder in [O/'research',O/'media']:
  private.update(p for p in folder.rglob('*') if p.is_file() and H(p) not in allowed)
 size_hash={}
 for p in private:size_hash.setdefault(p.stat().st_size,{})[H(p)]=str(p.relative_to(R))
 report['private_exclusions']={}
 for edition in ['dist-coast','dist-publish']:
  base=S/edition;hits=[];count=0
  for p in base.rglob('*'):
   if not p.is_file():continue
   count+=1;rel=str(p.relative_to(base))
   if any(t in rel.lower()for t in ['puchi','kaincha']) or p.name==Path(im['original']['path']).name:hits.append(rel)
   if p.stat().st_size in size_hash and H(p)in size_hash[p.stat().st_size]:hits.append(rel)
   if p.suffix in ['.html','.json','.txt','.md','.xml','.js']:
    txt=p.read_text(errors='replace')
    if any(t in txt for t in ['Puchi: A Game of Movement and Song','puchi-classroom-','Kaincha: Making with Golden Grass','kaincha-and-golden-grass','In Puchi, the song belongs to the play.','Golden grass takes its name from the lustre of the dried material.']):hits.append(rel)
  check(not hits and not (base/'kb').exists() and not (base/'outputs').exists(),edition+' private draft/media/captures absent')
  report['private_exclusions'][edition]={'scanned_files':count,'private_reference_files':len(private),'hits':hits}
 report['status']='PASS'
try:main()
except Exception as exc:report['status']='FAIL';report['error']=str(exc);raise
finally:(O/'local-verification.json').write_text(json.dumps(report,indent=2)+'\n')
print('PASS',len(report['checks']),'artifact checks')
