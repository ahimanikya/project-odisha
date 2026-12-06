import test from 'node:test';
import assert from 'node:assert/strict';
import {pageContext,sharingImage} from '../src/lib/page-context.mjs';
test('reading and travel breadcrumbs point to the right collection without self-links',()=>{
 for(const [path,parent] of [['/crafts/pattachitra/','/crafts/'],['/textiles/khandua/','/textiles/'],['/knowledge/kotpad/','/textiles/'],['/people/subhas-chandra-bose/','/destinations/cuttack/'],['/languages/kui/','/languages/'],['/people/bhima-bhoi/','/literature/'],['/food/chhena-poda/','/food/'],['/knowledge/chilika/','/destinations/']]){
  const trail=pageContext(path,'Title');assert.equal(trail[1].href,parent);assert.equal(trail.at(-1).current,true);assert.equal(trail.filter(i=>i.href===path).length,1);
 }
 for(const slug of ['nirad-mohapatra','sabyasachi-mohapatra','ak-bir','gour-prasad-ghose','anupam-patnaik']){
  const trail=pageContext(`/people/${slug}/`,'Filmmaker');
  assert.deepEqual(trail[1],{href:'/cinema/',label:'Odia cinema'});
  assert.equal(trail.at(-1).current,true);
 }
 assert.deepEqual(pageContext('/people/gourahari-das/','Gourahari Das')[1],{href:'/literature/',label:'Odia literature'});
 assert.equal(pageContext('/languages/','Languages').length,2);
 assert.deepEqual(pageContext('/visit/stays/balasore-coast/','Stay'),[]); // Existing regional breadcrumb remains in charge.
});
test('share previews keep subject provenance and use an honest fallback for missing portraits or script SVGs',()=>{
 const image={src:'/images/place.jpg',alt:'Documented place',width:800,height:600,creator:'Creator'};
 assert.equal(sharingImage(image),image);
 for(const value of [null,{}, {...image,src:'/images/script.svg'}, {...image,src:'https://other.test/img.jpg'}]){
  const fallback=sharingImage(value);assert.match(fallback.alt,/not a documentary view/);assert.ok(fallback.width>0);
 }
});

test('reviewed remote sharing images are restricted to exact routes, URLs and dimensions',()=>{
 const cases=[
  {image:{src:'https://pradeepbiswal.in/assets/books/upcoming/two-books-3d.webp',alt:'Presentation mockup of two books by Pradeep Biswal',width:1536,height:1024},routes:['/stories/how-a-website-became-two-books/']},
  {image:{src:'https://kabitalive.com/assets/writers/ahimanikya-satapathy-earth-voice-v1.webp',alt:'Artistic portrait of Ahimanikya Satapathy',width:600,height:600},routes:['/founder/','/personal-writing/','/stories/paying-contributors-kabita-live-toshali/']},
 ];
 for(const {image,routes} of cases){
  for(const route of routes)assert.equal(sharingImage(image,route),image);
  for(const route of [undefined,'/','/unreviewed/',...cases.flatMap(c=>c.routes).filter(r=>!routes.includes(r))])assert.notEqual(sharingImage(image,route).src,image.src);
  for(const changes of [{width:1},{height:1},{width:String(image.width)},{alt:''},
   {src:image.src.replace('https:','http:')},{src:image.src.replace('https://','//')},
   {src:image.src+'?copy=1'},{src:image.src+'#copy'},{src:image.src.replace('.webp','-other.webp')},
   {src:'https://other.test/asset.webp'},{src:'/\\other.test/asset.webp'}]){
   assert.equal(sharingImage({...image,...changes},routes[0]).src,'/assets/coast-natural-fallback-v2.png');
  }
 }
});
