import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {buildPortfolioDesign} from './portfolio-design.mjs';
import {cinematicPresets,cinematicExample} from './cinematic-scenes.mjs';
import {spatialManifest,cameraTarget,roomAt,roomOrbitCamera} from './spatial-catalog.mjs';
import {generatePage} from './website-builder.mjs';
import {barberEditorial} from './barber-editorial.mjs';
test('V124 shared portfolio renderer preserves routes and generates 22 worlds',async()=>{
 const root=await mkdtemp(join(tmpdir(),'mos-design-'));
 try{
  const d=JSON.parse(await readFile(new URL('../refine/content.json',import.meta.url),'utf8'));
  const put=async(name,text='<html><body>existing-content</body></html>')=>{const f=join(root,name);await mkdir(dirname(f),{recursive:true});await writeFile(f,text);};
  await put('index.html','<html><body><a class="side-contact" href="#kontakt">Contact</a><section class="console solid" id="nachweise">Evidence</section><section id="kontakt">Original contact</section></body></html>');
  for(const x of d){await put('business/'+x.id+'.html');await put('functions/fall-'+x.caseId+'.html');await put('cinematic-assets/solutions/'+x.id+'.svg','<svg/>');}
  for(const name of ['programs/index.html','saas/index.html','workspace/index.html','customer/index.html','programs/ramp-register.html','programs/crm.html','programs/website-builder.html','programs/automation-studio.html','programs/controlling.html'])await put(name);
  await buildPortfolioDesign(root,d);
  assert.equal((await readdir(join(root,'design'))).length,46);
  const gallery=await readFile(join(root,'design/index.html'),'utf8');
  assert.match(gallery,/10 Leistungswelten/);assert.match(gallery,/12 Branchenvorlagen/);
  for(const p of cinematicPresets){
   const f='vorlage-'+p.id+'.html';assert.ok(gallery.includes('./'+f));
   const html=await readFile(join(root,'design',f),'utf8');
   assert.equal(html.replace('<p><a href="./">Zur Designbibliothek</a> · <a href="../programs/website-builder.html">Eigene Vorlage gestalten</a> · <a href="../#kontakt">Projekt anfragen</a></p>',''),generatePage(cinematicExample(p.id),null,p.id==='barber'?await barberEditorial():null));
   if(p.id==='barber'){assert.match(html,/class="bm-hero-photo"/);assert.match(html,/Jason Leung/);assert.match(html,/Tim Mossholder/);assert.doesNotMatch(html,/<svg/);assert.match(gallery,/barber-studio.jpg/);}
   assert.doesNotMatch(html,/<script|<form/i);
  }
  for(const x of d){
   const f='leistung-'+x.id+'.html';assert.ok(gallery.includes('./'+f));
   const html=await readFile(join(root,'design',f),'utf8');
   assert.match(html,/id="story-before" checked/);assert.match(html,/id="story-after"/);
   assert.ok(html.includes('fall-'+x.caseId+'.html'));assert.match(html,/keine Live-Ausführung/);
  }
  assert.ok(gallery.includes('./spatial-studio.html'));assert.ok(gallery.includes('./fashion-editor.html'));assert.ok(gallery.includes('./media-studio.html'));
  assert.match(await readFile(join(root,'design/fashion-editor.html'),'utf8'),/id="collection-preview"/);
  assert.ok(gallery.includes('./architecture-night-city.html'));assert.ok(gallery.includes('./architecture-editor.html'));
  const city=await readFile(join(root,'design/architecture-night-city.html'),'utf8');
  const original=await readFile(new URL('./architecture-night-city.html',import.meta.url),'utf8');
  assert.equal(city.replace('<a href="./" style="align-self:center;font-size:12px">Designbibliothek</a>',''),original);
  assert.match(city,/id="city"/);assert.match(city,/id="light"/);assert.match(city,/id="motion"/);
  assert.equal((city.match(/data-view="/g)||[]).length,3);
  assert.match(city,/default-src 'none'/);assert.match(city,/form-action 'none'/);
  assert.doesNotMatch(city,/<script[^>]+src=|<iframe|<form\b/i);
  assert.ok(gallery.includes('./automotive-editor.html'));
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
  assert.match(home,/id="design-factory"/);for(const route of ["architecture-night-city","architecture-editor","fashion-editor","automotive-editor","media-studio"])assert.ok(home.includes("./design/"+route+".html"));assert.match(home,/Original contact/);assert.match(home,/id="nachweise"/);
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

test('media plans are deterministic, scoped to studio slots and never authorize execution',async()=>{
 const {createMediaPlan,exportMediaPlan}=await import('./premium-media-plan.mjs');
 for(const [studio,count] of [['fashion',5],['automotive',4],['architecture',3]]){
  const brief={studio,subject:'Fiktives Designprodukt',style:'Cinematic studio'};
  const p=createMediaPlan(brief);
  assert.equal(p.assets.length,count);assert.equal(new Set(p.assets.map(a=>a.slot)).size,count);
  assert.ok(p.assets.every(a=>a.status==='not_generated'&&a.prompt.includes(brief.subject)));
  assert.equal(p.status,'DRAFT_ONLY');assert.equal(p.executionAuthorized,false);assert.equal(p.provider,null);
  assert.deepEqual(JSON.parse(exportMediaPlan(brief)),p);
 }
 for(const v of [{studio:'constructor',subject:'x',style:'y'},{studio:'fashion',subject:'',style:'y'},{studio:'fashion',subject:'x',style:'y',send:true}])assert.throws(()=>createMediaPlan(v));
});

test('media import rejects forged execution and assigns files in canonical slot order',async()=>{
 const {createMediaPlan,importMediaPlan,matchMediaFiles}=await import('./premium-media-plan.mjs');
 const plan=createMediaPlan({studio:'fashion',subject:'Fiktive Kollektion',style:'Editorial'});
 assert.deepEqual(importMediaPlan(JSON.stringify(plan),'fashion'),plan);
 assert.throws(()=>importMediaPlan(JSON.stringify({...plan,executionAuthorized:true}),'fashion'));
 assert.throws(()=>importMediaPlan(JSON.stringify(plan),'automotive'));
 assert.throws(()=>importMediaPlan(JSON.stringify({...plan,assets:plan.assets.map(a=>({...a,status:'generated'}))}),'fashion'));
 const files=plan.assets.map(a=>({name:a.slot+'.png',size:200,type:'image/png'}));
 assert.deepEqual(matchMediaFiles(plan,[...files].reverse()),files);
 assert.throws(()=>matchMediaFiles(plan,files.slice(1)));
 assert.throws(()=>matchMediaFiles(plan,[...files.slice(1),files[1]]));
 assert.throws(()=>matchMediaFiles(plan,files.map((f,i)=>i===0?{...f,name:'other.png'}:f)));
 assert.throws(()=>matchMediaFiles(plan,files.map((f,i)=>i===0?{...f,type:'image/jpeg'}:f)));
});

test('media v2 follows explicit art direction; legacy v1 remains a non-executing exact import',async()=>{
 const {createMediaPlan,exportMediaPlan,importMediaPlan,matchMediaFiles}=await import('./premium-media-plan.mjs');
 const cases=[['architecture','Fiktive helle Produktionshalle','Helles Tageslicht, keine Nachtaufnahme',/blue-hour city lighting/],
  ['fashion','Fiktive Kollektion','Kühles Nachtlicht, keine warme neutrale Studiofläche',/warm neutral seamless studio/],
  ['automotive','Fiktives Fahrzeug','Helles Tageslicht, kein dunkles Studio',/dark automotive studio/]];
 for(const [studio,subject,style,conflict] of cases){
  const plan=createMediaPlan({studio,subject,style});
  assert.equal(plan.version,2);assert.ok(plan.assets.every(a=>a.prompt.includes(subject)&&a.prompt.includes(style)&&!conflict.test(a.prompt)));
  assert.equal(plan.executionAuthorized,false);assert.equal(plan.provider,null);
  assert.deepEqual(importMediaPlan(exportMediaPlan({studio,subject,style}),studio),plan);
 }
 const {studio,subject,style}={studio:'architecture',subject:'Fiktive helle Produktionshalle',style:'Helles Tageslicht, keine Nachtaufnahme'};
 const current=createMediaPlan({studio,subject,style});
 const legacy={...current,version:1,assets:current.assets.map(a=>({...a,prompt:['Original fictional architectural concept, cinematic blue-hour city lighting, cohesive building silhouette and material palette.','Subject brief: '+subject,'Art direction: '+style,'View or collection slot: '+a.slot,'No logos, watermarks or text overlays. Do not copy third-party references. Use original fictional visuals unless verified product references are supplied.'].join(' ')}))};
 assert.deepEqual(importMediaPlan(JSON.stringify(legacy),studio),legacy);
 const files=legacy.assets.map(a=>({name:a.slot+'.png',size:200,type:'image/png'}));
 assert.deepEqual(matchMediaFiles(legacy,[...files].reverse()),files);
 assert.throws(()=>importMediaPlan(JSON.stringify({...legacy,executionAuthorized:true}),studio));
 assert.throws(()=>importMediaPlan(JSON.stringify({...legacy,version:2}),studio));
});

test('architecture editor personalizes only bounded text and leaves trusted script intact',async()=>{
 const {personalizeCity,cityExample}=await import('./architecture-personalize.mjs');
 const master=await readFile(new URL('./architecture-night-city.html',import.meta.url),'utf8');
 const brief={...cityExample,brand:'Studio & Partner',hero:'<script>alert(1)</script>'};
 const output=personalizeCity(master,brief);
 assert.match(output,/<title>Studio &amp; Partner — Architektur-Entwurf<\/title>/);
 assert.match(output,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
 const scripts=s=>[...s.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x=>x[1]);
 assert.deepEqual(scripts(output),scripts(master));
 assert.equal(scripts(output).length,1);
 for(const patch of [{brand:''},{hero:'x'.repeat(66)},{intro:'x\nx'},{url:'https://example.invalid'}])assert.throws(()=>personalizeCity(master,{...cityExample,...patch}));
 assert.throws(()=>personalizeCity(master.replace('data-copy="hero"','data-copy="other"'),cityExample));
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
