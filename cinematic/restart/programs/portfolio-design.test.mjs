import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {buildPortfolioDesign} from './portfolio-design.mjs';
import {cinematicPresets,cinematicExample} from './cinematic-scenes.mjs';
import {spatialManifest,cameraTarget,roomAt,roomOrbitCamera} from './spatial-catalog.mjs';
import {generatePage} from './website-builder.mjs';
test('V124 shared portfolio renderer preserves routes and generates 22 worlds',async()=>{
 const root=await mkdtemp(join(tmpdir(),'mos-design-'));
 try{
  const d=JSON.parse(await readFile(new URL('../refine/content.json',import.meta.url),'utf8'));
  const put=async(name,text='<html><body>existing-content</body></html>')=>{const f=join(root,name);await mkdir(dirname(f),{recursive:true});await writeFile(f,text);};
  await put('index.html','<html><body><a class="side-contact" href="#kontakt">Contact</a><section class="console solid" id="nachweise">Evidence</section><section id="kontakt">Original contact</section></body></html>');
  for(const x of d){await put('business/'+x.id+'.html');await put('functions/fall-'+x.caseId+'.html');await put('cinematic-assets/solutions/'+x.id+'.svg','<svg/>');}
  for(const name of ['programs/index.html','saas/index.html','workspace/index.html','customer/index.html','programs/ramp-register.html','programs/crm.html','programs/website-builder.html','programs/automation-studio.html','programs/controlling.html'])await put(name);
  await buildPortfolioDesign(root,d);
  assert.equal((await readdir(join(root,'design'))).length,37);
  const gallery=await readFile(join(root,'design/index.html'),'utf8');
  assert.match(gallery,/10 Leistungswelten/);assert.match(gallery,/12 Branchenvorlagen/);
  for(const p of cinematicPresets){
   const f='vorlage-'+p.id+'.html';assert.ok(gallery.includes('./'+f));
   const html=await readFile(join(root,'design',f),'utf8');
   assert.equal(html.replace('<p><a href="./">Zur Designbibliothek</a> · <a href="../programs/website-builder.html">Eigene Vorlage gestalten</a> · <a href="../#kontakt">Projekt anfragen</a></p>',''),generatePage(cinematicExample(p.id)));
   assert.doesNotMatch(html,/<script|<form/i);
  }
  for(const x of d){
   const f='leistung-'+x.id+'.html';assert.ok(gallery.includes('./'+f));
   const html=await readFile(join(root,'design',f),'utf8');
   assert.match(html,/id="story-before" checked/);assert.match(html,/id="story-after"/);
   assert.ok(html.includes('fall-'+x.caseId+'.html'));assert.match(html,/keine Live-Ausführung/);
  }
  assert.ok(gallery.includes('./spatial-studio.html'));assert.ok(gallery.includes('./fashion-editor.html'));assert.ok(gallery.includes('./automotive-editor.html'));
  assert.match(await readFile(join(root,'design/fashion-editor.html'),'utf8'),/id="collection-preview"/);
  const spatial=await readFile(join(root,'design/spatial-studio.html'),'utf8');
  assert.match(spatial,/id="floor"/);assert.match(spatial,/id="room"/);assert.match(spatial,/id="light"/);
  assert.equal(spatialManifest.floors.length,3);assert.equal(spatialManifest.rooms.length,4);
  assert.equal(cameraTarget(2).target[1],7.4);
  assert.deepEqual(cameraTarget(0,'logistics').target,[-2.2,.6,-1.6]);
  assert.throws(()=>cameraTarget(3));assert.throws(()=>cameraTarget(0,'unknown'));
  assert.equal(roomAt('web').route,'../programs/website-builder.html');
  assert.match(await readFile(join(root,'design/spatial-studio.mjs'),'utf8'),/three\.module\.js/);
  assert.match(spatial,/id="angle"/);
  const orbit0=roomOrbitCamera(1,'web',0),orbit360=roomOrbitCamera(1,'web',360);
  assert.deepEqual(orbit0.target,orbit360.target);
  for(let i=0;i<3;i++)assert.ok(Math.abs(orbit0.position[i]-orbit360.position[i])<1e-8);
  assert.notDeepEqual(roomOrbitCamera(1,'web',90).position,orbit0.position);
  assert.throws(()=>roomOrbitCamera(1,'web',361));
  assert.throws(()=>roomOrbitCamera(1,'web',NaN));
  assert.throws(()=>roomOrbitCamera(3,'web',90));
  assert.throws(()=>roomOrbitCamera(1,'unknown',90));
  assert.deepEqual(roomOrbitCamera(1,null,90),cameraTarget(1));
  assert.ok(gallery.includes('./logistics-experience.html'));
  const logistics=await readFile(join(root,'design/logistics-experience.html'),'utf8');
  assert.equal((logistics.match(/data-dock="/g)||[]).length,3);
  assert.match(logistics,/id="target"/);assert.match(logistics,/id="export"/);
  assert.match(logistics,/synthetische Daten/);
  assert.equal(roomAt('logistics').route,'../design/logistics-experience.html');
  assert.match(await readFile(join(root,'design/logistics-experience.mjs'),'utf8'),/from '..\/programs\/ramp-register\.mjs'/);
  const home=await readFile(join(root,'index.html'),'utf8');
  assert.match(home,/id="design-factory"/);assert.match(home,/Original contact/);assert.match(home,/id="nachweise"/);
  for(const name of ['programs/index.html','saas/index.html','workspace/index.html','customer/index.html']){const html=await readFile(join(root,name),'utf8');assert.match(html,/existing-content/);assert.ok(html.includes('href="../design/"'));}
 }finally{await rm(root,{recursive:true,force:true});}
});

test('fashion studio renders a three-photo collection with only local assets and escaped text',async()=>{
 const {generateCollection,exportCollection}=await import('./fashion-collection.mjs');
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
 const brief={brand:'Test & Atelier',headline:'Kollektion',intro:'Testentwurf',source:'Synthetische Testdateien',rightsDeclared:true,looks:['Look A','Look B','<script>'].map(name=>({name,description:'Beispiel',image:png}))};
 const html=generateCollection(brief);
 assert.match(html,/Test &amp; Atelier/);assert.match(html,/&lt;script&gt;/);
 assert.equal((html.match(/class="look-card"/g)||[]).length,3);
 assert.match(html,/#look-2:checked~\.details \.detail-2/);
 assert.doesNotMatch(html,/<script\b|<form\b|https?:\/\//i);
 const p=JSON.parse(exportCollection(brief));assert.equal(p.collection.looks.length,3);assert.equal(p.published,false);assert.equal(p.reviewRequired,true);
 for(const patch of [{rightsDeclared:false},{looks:brief.looks.slice(0,2)},{source:''},{looks:[...brief.looks,{name:'Remote',description:'X',image:'https://example.invalid/a.png'}]}])assert.throws(()=>generateCollection({...brief,...patch}));
});

test('automotive studio renders four local vehicle perspectives and rejects malformed briefs',async()=>{
 const {generateVehicle,exportVehicle}=await import('./automotive-scene.mjs');
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
 const brief={brand:'Test & Studio',model:'Design Concept',headline:'<script>Test</script>',intro:'Fiktives Fahrzeug',source:'Synthetische Testdateien',rightsDeclared:true,views:['Front','Seite','Heck','Innenraum'].map(position=>({position,description:'Testansicht',image:png}))};
 const html=generateVehicle(brief);
 assert.match(html,/Test &amp; Studio/);assert.match(html,/&lt;script&gt;Test&lt;\/script&gt;/);
 assert.equal((html.match(/class="view-radio"/g)||[]).length,4);
 assert.match(html,/\.view-radio:checked\+label\+\.vehicle-panel/);
 assert.doesNotMatch(html,/<script\b|<form\b|https?:\/\//i);
 const p=JSON.parse(exportVehicle(brief));assert.equal(p.vehicle.views.length,4);assert.equal(p.published,false);assert.equal(p.reviewRequired,true);
 for(const patch of [{rightsDeclared:false},{views:brief.views.slice(0,3)},{views:[...brief.views].reverse()},{source:''},{views:brief.views.map(x=>({...x,image:'https://example.invalid/a.png'}))}])assert.throws(()=>generateVehicle({...brief,...patch}));
});
