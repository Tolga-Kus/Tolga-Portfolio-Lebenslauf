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
  assert.equal((await readdir(join(root,'design'))).length,36);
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
  assert.ok(gallery.includes('./spatial-studio.html'));
  assert.ok(gallery.includes('./architecture-night-city.html'));assert.ok(gallery.includes('./architecture-editor.html'));
  const city=await readFile(join(root,'design/architecture-night-city.html'),'utf8');
  const original=await readFile(new URL('./architecture-night-city.html',import.meta.url),'utf8');
  assert.equal(city.replace('<a href="./" style="align-self:center;font-size:12px">Designbibliothek</a>',''),original);
  assert.match(city,/id="city"/);assert.match(city,/id="light"/);assert.match(city,/id="motion"/);
  assert.equal((city.match(/data-view="/g)||[]).length,3);
  assert.match(city,/default-src 'none'/);assert.match(city,/form-action 'none'/);
  assert.doesNotMatch(city,/<script[^>]+src=|<iframe|<form\b/i);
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
  assert.match(home,/id="design-factory"/);assert.ok(home.includes('./design/architecture-night-city.html'));assert.match(home,/Original contact/);assert.match(home,/id="nachweise"/);
  for(const name of ['programs/index.html','saas/index.html','workspace/index.html','customer/index.html']){const html=await readFile(join(root,name),'utf8');assert.match(html,/existing-content/);assert.ok(html.includes('href="../design/"'));}
 }finally{await rm(root,{recursive:true,force:true});}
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
