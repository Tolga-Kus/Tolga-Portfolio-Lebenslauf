import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {buildPrograms} from './build.mjs';
test('V110 generated public tools execute the exact shared calculation functions with no server modules',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'mos-programs-'));
 try{
  await buildPrograms(dir);
  assert.deepEqual((await readdir(dir)).sort(),['THIRD_PARTY_NOTICES.txt','automation-studio-ui.mjs','automation-studio.html','automation-studio.mjs','chain-recipe-catalog-ui.mjs','chain-recipe-catalog.css','chain-recipe-catalog.html','chain-recipe-catalog.mjs','cinematic-barber-master.mjs','cinematic-media.mjs','cinematic-scenes.mjs','controlling-ui.mjs','controlling.html','controlling.mjs','crm-ui.mjs','crm.html','crm.mjs','daisyui-MIT.txt','index.html','local-store.mjs','logistics-workbench-ui.mjs','logistics-workbench.html','logistics-workbench.mjs','mos-handoff-ui.mjs','mos-handoff.mjs','program-logic.mjs','programs.css','programs.mjs','ramp-register-ui.mjs','ramp-register.html','ramp-register.mjs','sections-studio-ui.mjs','sections-studio.html','sections-studio.mjs','touchpoint-review.mjs','touchpoint-studio.css','touchpoint-studio.html','touchpoint-studio.js','website-builder-ui.mjs','website-builder.html','website-builder.mjs','website-handoff.mjs','website-offer-factory.mjs']);
  const logic=await readFile(join(dir,'program-logic.mjs'),'utf8');
  assert.doesNotMatch(logic,/node:|process\.env|fetch\(|https?:\/\/|customer_private|createHash/);
  const html=await readFile(join(dir,'index.html'),'utf8');
  assert.match(html,/form-action 'none'/);assert.match(html,/connect-src|default-src 'none'/);
  assert.match(html,/href="\.\/touchpoint-studio\.html"/);
  assert.match(html,/href="\.\/chain-recipe-catalog\.html"/);
  const catalogPage=await readFile(join(dir,'chain-recipe-catalog.html'),'utf8');
  assert.match(catalogPage,/default-src 'none'; script-src 'self'; style-src 'self'/);
  assert.match(catalogPage,/form-action 'none'/);
  const catalogLogic=await readFile(join(dir,'chain-recipe-catalog.mjs'),'utf8');
  assert.doesNotMatch(catalogLogic,/\bfetch\(|\bWebSocket\b|\bXMLHttpRequest\b|process\.env|node:/);
  const {summarize:catalogSummary}=await import(pathToFileURL(join(dir,'chain-recipe-catalog.mjs')).href);
  assert.deepEqual(catalogSummary(),{total:10000,eligible:6535,blocked:3465,nativeVerified:0});
  const touchpoint=await readFile(join(dir,'touchpoint-studio.html'),'utf8');
  assert.match(touchpoint,/script-src 'self'; style-src 'self'/);
  assert.match(touchpoint,/connect-src 'none'/);assert.match(touchpoint,/form-action 'none'/);
  assert.doesNotMatch(touchpoint,/unsafe-inline|<style>|<script>/);
  const {evaluate}=await import(pathToFileURL(join(dir,'programs.mjs')).href);
  const ramp={planned:'2026-12-15T08:00',arrival:'2026-12-15T08:10',start:'2026-12-15T08:25',end:'2026-12-15T09:00'};
  assert.match(evaluate('ramp',ramp),/Wartezeit: 15 min/);
  assert.throws(()=>evaluate('ramp',{...ramp,start:'2026-12-15T08:00'}));
  assert.match(evaluate('margin',{netRevenueCents:'59',variableCostCents:'16',fixedCostCents:'800',units:'20'}),/Ergebnis vor Steuern: 60,00/);
  assert.throws(()=>evaluate('margin',{netRevenueCents:'0.001',variableCostCents:'16',fixedCostCents:'800',units:'20'}));
  const roi={minutesSaved:'5',runsPerMonth:'300',hourlyCents:'40',monthlyCostCents:'0',setupCents:'790'};
  assert.match(evaluate('roi',roi),/0,79 Monate/);
  assert.match(evaluate('roi',{...roi,monthlyCostCents:'1000'}),/nicht erreichbar/);
  assert.throws(()=>evaluate('roi',{...roi,runsPerMonth:'1.2'}));
  const reg=await import(pathToFileURL(join(dir,'ramp-register.mjs')).href);
  const rows=reg.demoRows();assert.equal(reg.summarize(rows).count,3);
  assert.equal(reg.summarize(rows,{day:'2026-12-15'}).averageWait,27.5);
  assert.equal(reg.summarize(rows,{filter:'late'}).count,2);
  assert.equal(reg.summarize(rows,{filter:'waiting',waitLimit:30}).count,2);
  assert.deepEqual(reg.parseCsv(reg.exportCsv(rows)),rows);
  assert.deepEqual(reg.parseCsv('\ufeff'+reg.exportCsv(rows)),rows);
  assert.deepEqual(reg.parseCsv(reg.exportCsv([])),[]);
  assert.throws(()=>reg.parseCsv('id;planned;arrival;start;end\n=SUM(A1);2026-12-15T08:00;2026-12-15T08:10;2026-12-15T08:25;2026-12-15T09:00'));
  assert.throws(()=>reg.upsert(rows,rows[0]));
  assert.throws(()=>reg.upsert(rows,rows[1],rows[0].id));
  assert.equal(reg.upsert(rows,{...rows[0],id:'UPDATED'},rows[0].id)[0].id,'UPDATED');
  assert.equal(reg.upsert(rows,{...rows[0],id:'NEW'}).length,4);
  assert.throws(()=>reg.summarize(rows,{day:'2026-02-30'}));
  assert.throws(()=>reg.parseCsv('wrong'));
  assert.throws(()=>reg.validateRows(Array.from({length:1001},(_,i)=>({...rows[0],id:'X'+i}))));
  const changed=reg.exportCsv(rows).replace(';10;15;35',';999;999;999');
  assert.deepEqual(reg.parseCsv(changed),rows);
  const wb=await import(pathToFileURL(join(dir,'logistics-workbench.mjs')).href);
  const normal=wb.draftRampHandover('DEMO-001'),late=wb.draftRampHandover('DEMO-003');
 assert.equal(normal.priority,'normal');assert.equal(late.priority,'high');
 assert.equal(late.category,'incident');assert.match(late.note,/60 Min./);
 assert.deepEqual(wb.validateRecord('shift',late),late);
 assert.equal(wb.draftRampHandover('DEMO-004'),null);
 assert.equal(wb.draftRampHandover('<img>'),null);
 assert.throws(()=>wb.upsert('shift',[late],late));
 // Actual locally entered ramp rows can now be exchanged as bounded draft JSON.
 const customerRow={...rows[0],id:'QA-INBOUND-1',start:'2026-12-15T08:40'};
 const customerRow2={...rows[1],id:'QA-INBOUND-2'};
 const handover=wb.exportRampHandover(customerRow,30);
 const dto=JSON.parse(handover);
 assert.deepEqual(Object.keys(dto).sort(),['kind','row','version','waitLimit']);
 assert.deepEqual(dto.row,customerRow);assert.equal(dto.kind,'mos-ramp-handover-draft');
 const before=wb.demo();const draft=wb.importRampHandover(handover,before.shift);
 assert.equal(draft.id,'QA-INBOUND-1');assert.equal(draft.priority,'high');assert.equal(draft.category,'incident');assert.equal(draft.state,'open');assert.match(draft.note,/Wartezeit 30 Min/);
 assert.equal(before.shift.length,2,'import never saves or replaces');
 const saved=wb.upsert('shift',before.shift,draft);
 assert.equal(saved.length,3);assert.deepEqual(saved.slice(0,2),before.shift);
 assert.throws(()=>wb.importRampHandover(handover,saved));
 assert.throws(()=>wb.importRampHandover(handover,[{...draft,id:'SHIFT-QA-INBOUND-1'}]));
 const second=wb.importRampHandover(wb.exportRampHandover(customerRow2,60),saved);
 assert.equal(second.id,'QA-INBOUND-2');assert.equal(second.category,'handover');assert.equal(second.priority,'normal');
 assert.notEqual(second.note,draft.note);
 const longId='A'.repeat(40);assert.equal(wb.importRampHandover(wb.exportRampHandover({...customerRow,id:longId}),[]).id,longId);
 assert.throws(()=>wb.exportRampHandover({...customerRow,start:'2026-12-15T08:00'},30));
 assert.throws(()=>wb.importRampHandover(JSON.stringify({...dto,row:{...dto.row,start:'2026-12-15T08:00'}}),[]));
 assert.throws(()=>wb.importRampHandover(JSON.stringify({...dto,row:{...dto.row,waitMinutes:0}}),[]));
 assert.throws(()=>wb.importRampHandover(JSON.stringify({...dto,waitLimit:-1}),[]));
 assert.throws(()=>wb.importRampHandover(JSON.stringify({...dto,kind:'foreign'}),[]));
 assert.throws(()=>wb.importRampHandover(JSON.stringify({...dto,execute:true}),[]));
 assert.throws(()=>wb.importRampHandover('not-json',[]));
 const d=wb.demo();assert.deepEqual(wb.importBackup(wb.exportBackup(d)),d);
  assert.deepEqual(wb.metrics(d),{shiftTotal:2,shiftOpen:1,urgentOpen:1,returnsTotal:2,returnsOpen:1,received:13,damaged:2,shortage:2,excess:1});
  assert.throws(()=>wb.upsert('shift',d.shift,d.shift[0]));
  assert.throws(()=>wb.validateRecord('shift',{...d.shift[0],day:'2026-02-30'}));
  assert.throws(()=>wb.validateRecord('returns',{...d.returns[0],damaged:9}));
  assert.throws(()=>wb.validateRecord('returns',{...d.returns[0],expected:-1}));
  assert.throws(()=>wb.importBackup('{"version":2,"shift":[],"returns":[]}'));
  assert.throws(()=>wb.importBackup(JSON.stringify({version:1,shift:[d.shift[0],d.shift[0]],returns:[]})));
  assert.match(wb.report(d),/2 Fehlmenge|Fehlmenge: 2/);
  const revised=wb.upsert('shift',d.shift,{...d.shift[0],state:'done'},'S-001');
  assert.equal(wb.metrics({...d,shift:revised}).shiftOpen,0);
  const web=await import(pathToFileURL(join(dir,'website-builder.mjs')).href);
  const page=web.example(),markup=web.generatePage(page);
  assert.match(markup,/Wartezeiten sichtbar machen/);
  assert.match(markup,/href="#angebot"/);
  assert.match(markup,/default-src 'none'/);
  assert.doesNotMatch(markup,/<script|<form|https?:\/\//i);
  assert.deepEqual(web.importProject(web.exportProject(page)),page);
  const escaped=web.generatePage({...page,headline:'<script>alert(1)</script>',brand:'A & B'});
  assert.match(escaped,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(escaped,/A &amp; B/);
  assert.doesNotMatch(escaped,/<script/i);
  assert.throws(()=>web.generatePage({...page,theme:'arbitrary'}));
  assert.throws(()=>web.generatePage({...page,benefits:['eins']}));
  assert.throws(()=>web.importProject('{"version":2,"page":{}}'));
  assert.ok(web.generatePage({...page,layout:'product'}).indexOf('Das Produkt')<web.generatePage({...page,layout:'product'}).indexOf('Das Problem'));
  const funnel={...page,layout:'funnel',cta:'Starten'};
  const flow=web.generatePage(funnel);
  for(const id of ['problem','loesung','vorteile','angebot']){assert.equal(flow.split('id="'+id+'"').length,2);assert.ok(flow.includes('href="#'+id+'"'));}
  assert.match(flow,/Schritt 4 von 4/);assert.equal((flow.match(/class="step-progress"/g)||[]).length,4);assert.match(flow,/class="funnel-overview"/);
  assert.match(flow,/href="#start"/);
  assert.deepEqual(web.importProject(web.exportProject(funnel)),funnel);
  assert.doesNotMatch(flow,/<script|<form|https?:\/\//i);
  const cine=await import(pathToFileURL(join(dir,'cinematic-scenes.mjs')).href);
  assert.equal(cine.cinematicPresets.length,12);
  const illustrations=new Set();
  for(const p of cine.cinematicPresets){
   const design=cine.cinematicExample(p.id),result=web.generatePage(design);
   assert.deepEqual(web.importProject(web.exportProject(design)),design);
   if(p.id==='barber'){assert.match(result,/class="barber-master"/);assert.doesNotMatch(result,/<svg/);assert.match(result,/Fotomedien noch nicht geladen/);}
   else{assert.match(result,/class="art art-a"/);assert.match(result,/class="art art-b"/);assert.match(result,/id="scene-a" checked/);assert.match(result,/id="scene-b"/);}
   assert.match(result,/animation-timeline:view\(\)/);assert.match(result,/prefers-reduced-motion/);
   assert.doesNotMatch(result,/<script|<form|https?:\/\//i);
   assert.match(web.generatePage({...design,headline:'<img src=x onerror=alert(1)>'}),/&lt;img src=x onerror=alert\(1\)&gt;/);
   illustrations.add(cine.cinematicScene(design.layout).html.match(/<svg[\s\S]*?<\/svg>/)[0]);
  }
  assert.equal(illustrations.size,12);
  assert.throws(()=>web.generatePage({...page,layout:'cinematic-unknown'}));
  assert.throws(()=>cine.cinematicExample('unknown'));
  const mediaModule=await import(pathToFileURL(join(dir,'cinematic-media.mjs')).href);
  const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
  const assets={before:png,after:png},master=cine.cinematicExample('barber');
  assert.deepEqual(mediaModule.validateMedia(assets),assets);
  assert.throws(()=>mediaModule.validateRaster('data:image/svg+xml;base64,PHN2Zz4='));
  assert.throws(()=>mediaModule.validateRaster(png.replace('image/png','image/jpeg')));
  assert.throws(()=>mediaModule.validateMedia({...assets,extra:true}));
  assert.throws(()=>web.generatePage(page,assets));
  const mediaHtml=web.generatePage(master,assets);
  assert.match(mediaHtml,/img-src data:/);assert.match(mediaHtml,/position:sticky/);
  assert.match(mediaHtml,/id="media-after"/);assert.match(mediaHtml,/animation-timeline:--mos-reveal/);
  assert.doesNotMatch(mediaHtml,/<script|<form|https?:\/\//i);
  assert.deepEqual(web.importBuilderProject(web.exportMediaProject(master,assets)),{page:master,media:assets});
  assert.deepEqual(web.importBuilderProject(web.exportProject(page)),{page,media:null});
  const barberHtml=web.generatePage(master,assets);
  assert.match(barberHtml,/class="barber-master"/);
  assert.match(barberHtml,/id="transformation"/);
  assert.match(barberHtml,/href="#transformation"/);
  assert.match(barberHtml,/Präzision trifft Persönlichkeit/);
  assert.match(web.generatePage(master),/Fotomedien noch nicht geladen/);
  const editorial=web.generatePage(master,null,{hero:png,detail:png});
  assert.match(editorial,/bm-hero-photo/);assert.match(editorial,/bm-detail-photo/);assert.doesNotMatch(editorial,/<svg|<script|<form/);
  assert.throws(()=>web.generatePage(master,null,{hero:'https://example.invalid/x',detail:png}));
  assert.throws(()=>web.generatePage(page,null,{hero:png,detail:png}));
  assert.throws(()=>web.generatePage(master,assets,{hero:png,detail:png}));
  assert.doesNotMatch(web.generatePage({...master,theme:'light'}),/class="barber-master"/);
  assert.equal((barberHtml.match(/id="start"/g)||[]).length,1);
  assert.match(web.generatePage({...master,brand:'<script>alert(1)</script>'},assets),/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(barberHtml,/<script|<form|https?:\/\//i);
  const automation=await import(pathToFileURL(join(dir,'automation-studio.mjs')).href);
  const workflow=automation.demoWorkflow();
  assert.deepEqual(automation.readWorkflow(JSON.stringify(workflow)),workflow);
  const qrReview=await import(pathToFileURL(join(dir,'touchpoint-review.mjs')).href);
  const qrProject={schema:'mos-qr-touchpoint-v1',status:'local_draft',idea_id:92,brand:'Muster Agentur',headline:'Interaktive Angebotsmappe',target_url:'https://example.invalid/angebot',theme:'dark',external_effect:false,publish_authorized:false};
  const qrRaw=JSON.stringify(qrProject,null,2),qrDigest='sha256:'+createHash('sha256').update(qrRaw).digest('hex');
  assert.throws(()=>automation.readWorkflow(qrRaw),'legacy raw QR project is not a workflow');
  const qrPacket=await qrReview.buildTouchpointReview(qrRaw);assert.equal(qrPacket.source_project_json,qrRaw);assert.equal(qrPacket.source_sha256,qrDigest);

{
const project={schema:'mos-qr-touchpoint-v1',status:'local_draft',idea_id:71,brand:'Musterlager & Co',headline:'Rampen-Anmeldung vorbereiten',target_url:'https://example.invalid/rampen-anmeldung',theme:'dark',external_effect:false,publish_authorized:false};
const raw=JSON.stringify(project,null,2),idea={id:71,category:'Lager, Logistik & Industrie',title:'Rampen-Anmeldung',format:'Tor-Schild',experience:'Anlieferart und Slot sicher anfragen, keine Buchung ohne Prüfung',measure:'Vollständige Rampenanfragen',demo_url:'https://example.invalid/fixture'};
const lookup=id=>id===idea.id?idea:null;
const matrix='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 29 29" shape-rendering="crispEdges" aria-label="QR-Code"><rect width="100%" height="100%" fill="white"/><path fill="black" d="M4 4h1v1h-1zM5 5h1v1h-1z"/></svg>';
const qrFor=url=>{assert.equal(url,project.target_url);return matrix;};
const svg=qrReview.renderTouchpointPilotSvg(raw,matrix,idea.title),packet=await qrReview.buildTouchpointPilot(raw,svg,lookup,qrFor);
const digest=s=>'sha256:'+createHash('sha256').update(s).digest('hex');
assert.equal(packet.source_sha256,digest(raw));assert.equal(packet.svg_sha256,digest(svg));assert.ok(/^sha256:[a-f0-9]{64}$/.test(packet.idea_sha256));
assert.equal(packet.external_effect,false);assert.equal(packet.publish_authorized,false);assert.equal(packet.execution_authorized,false);
assert.ok(packet.html.includes(svg));assert.ok(packet.html.includes(packet.source_sha256));assert.ok(packet.html.includes(packet.svg_sha256));
assert.match(packet.html,/Musterlager &amp; Co/);assert.match(packet.html,/90 × 150 mm/);assert.match(packet.html,/Vollständige Rampenanfragen/);assert.match(packet.html,/Anlieferart und Slot sicher anfragen/);
assert.match(packet.html,/Kein physischer Scan/);assert.match(packet.html,/Preis: nach Abstimmung/);assert.match(packet.html,/Keine Messwerte/);assert.match(packet.html,/Zieladresse im QR \(nur Text, kein Link\)/);
assert.doesNotMatch(packet.html,/<a\b|<form\b|<script\b|<iframe\b|\shref=|\ssrc=|https:\/\/example\.invalid\/fixture/i);
for(const changed of [{brand:'Neuer Betrieb'},{headline:'Neue Aufschrift'},{theme:'warm'},{unexpected:true},{publish_authorized:true},{target_url:'https://example.invalid/abc?utm_source=tracking'},{target_url:'https://example.invalid/abc#token'},{target_url:'https://example.invalid/test%40example.invalid'},{brand:'test@example.invalid'},{headline:'Telefon +49 123 456789'}])await assert.rejects(qrReview.buildTouchpointPilot(JSON.stringify({...project,...changed},null,2),svg,lookup,qrFor));
await assert.rejects(qrReview.buildTouchpointPilot(raw+' ',svg,lookup,qrFor));
await assert.rejects(qrReview.buildTouchpointPilot(raw,svg+'<script>alert(1)</script>',lookup,qrFor));
await assert.rejects(qrReview.buildTouchpointPilot(raw,svg,id=>({...idea,id:id+1}),qrFor));
await assert.rejects(qrReview.buildTouchpointPilot(raw,svg,lookup,()=>matrix.replace('M4 4','M5 4')));
assert.throws(()=>qrReview.renderTouchpointPilotSvg(raw,matrix.replace('</svg>','<image href="https://evil.invalid"/></svg>'),idea.title));
}


{
const project={schema:'mos-qr-touchpoint-v1',status:'local_draft',idea_id:71,brand:'Musterlager Nord',headline:'Rampen-Anmeldung vorbereiten',target_url:'https://example.invalid/rampen-anmeldung',theme:'dark',external_effect:false,publish_authorized:false};
const qrRaw=JSON.stringify(project,null,2),idea={id:71,category:'Lager, Logistik & Industrie',title:'Rampen-Anmeldung',format:'Tor-Schild',experience:'Anlieferart und Slot sicher anfragen, keine Buchung ohne Prüfung',measure:'Vollständige Rampenanfragen',demo_url:'https://example.invalid/fixture'};
const lookup=id=>id===idea.id?idea:null;
const packet=await qrReview.buildTouchpointWebsite(qrRaw,lookup),transfer=JSON.stringify(packet,null,2),read=await qrReview.readTouchpointWebsite(transfer);
const digest=s=>'sha256:'+createHash('sha256').update(s).digest('hex');
assert.equal(packet.source_sha256,digest(qrRaw));assert.equal(read.sourceSha256,packet.source_sha256);assert.equal(read.ideaSha256,packet.idea_sha256);assert.equal(read.integritySha256,packet.integrity_sha256);
assert.deepEqual(read.page,packet.page);assert.equal(read.page.layout,'funnel');assert.equal(read.page.theme,'midnight');assert.equal(read.page.brand,project.brand);assert.equal(read.page.headline,project.headline);
assert.match(read.page.solution,/Anlieferart und Slot sicher anfragen/);assert.match(read.page.benefits[2],/Vollständige Rampenanfragen/);assert.match(read.page.problem,/noch gemeinsam klären/);assert.match(read.page.offer,/Preis und Leistungsumfang nach Abstimmung/);
assert.doesNotMatch(JSON.stringify(read.page),/https?:\/\/|example\.invalid|790|bestätigter Umsatz/);
assert.equal(packet.external_effect,false);assert.equal(packet.publish_authorized,false);assert.equal(packet.execution_authorized,false);
for(const change of [{source_project_json:qrRaw+' '},{source_sha256:'sha256:'+'1'.repeat(64)},{idea:{...packet.idea,measure:'Falscher Nutzen'}},{idea:{...packet.idea,id:70}},{page:{...packet.page,offer:'Verbindlich 790 EUR'}},{integrity_sha256:'sha256:'+'1'.repeat(64)},{publish_authorized:true},{execution_authorized:true},{external_effect:true},{extra:true}])await assert.rejects(qrReview.readTouchpointWebsite(JSON.stringify({...packet,...change},null,2)));
await assert.rejects(qrReview.readTouchpointWebsite(transfer+' '));
for(const changed of [{target_url:'https://example.invalid/ramp?utm_source=x'},{target_url:'https://example.invalid/ramp#test'},{brand:'test@example.invalid'},{headline:'Telefon +49 123 456789'}])await assert.rejects(qrReview.buildTouchpointWebsite(JSON.stringify({...project,...changed},null,2),lookup));
await assert.rejects(qrReview.buildTouchpointWebsite(qrRaw,()=>({...idea,id:70})));
}

  const qrInput=await qrReview.readTouchpointReview(JSON.stringify(qrPacket)),qrWorkflow=qrInput.workflow;
  assert.deepEqual(qrInput.project,qrProject);assert.deepEqual(qrWorkflow.steps.map(s=>s.type),['review','review','review','report']);
  assert.deepEqual(automation.readWorkflow(JSON.stringify(qrWorkflow)),qrWorkflow);
  for(const changed of [{source_project_json:qrRaw+' '},{extra:true},{publish_authorized:true},{execution_authorized:true},{external_effect:true},{authority:'operator'}])await assert.rejects(()=>qrReview.readTouchpointReview(JSON.stringify({...qrPacket,...changed})));
  for(const changed of [{target_url:'javascript:alert(1)'},{target_url:'https://user:pass@example.invalid/'},{unexpected:true},{publish_authorized:true},{theme:'weird'}]){
   const raw=JSON.stringify({...qrProject,...changed},null,2);await assert.rejects(()=>qrReview.buildTouchpointReview(raw));
   await assert.rejects(()=>qrReview.readTouchpointReview(JSON.stringify({...qrPacket,source_project_json:raw,source_sha256:'sha256:'+createHash('sha256').update(raw).digest('hex')})));
  }
  assert.equal(automation.runWorkflow(qrWorkflow).status,'awaiting_review');assert.equal(automation.runWorkflow(qrWorkflow,['qr-ziel']).status,'awaiting_review');assert.equal(automation.runWorkflow(qrWorkflow,['qr-ziel','qr-druck']).status,'awaiting_review');
  const qrRun=automation.runWorkflow(qrWorkflow,['qr-ziel','qr-druck','qr-pilot']);assert.equal(qrRun.status,'completed');assert.equal(qrRun.results.at(-1).output.externalExecution,false);assert.ok(qrRun.results.at(-1).output.records.every(r=>r.output.note.includes(qrDigest)));
  const qrPrinted=await automation.printWorkflowReport(qrWorkflow,['qr-ziel','qr-druck','qr-pilot'],qrRun,JSON.stringify(qrWorkflow,null,2));
  assert.ok(qrPrinted.includes(qrDigest));assert.match(qrPrinted,/kein Nachweis echter Scans/);assert.doesNotMatch(qrPrinted,/<a\b|<script\b|<form\b/);
  await assert.rejects(automation.printWorkflowReport(qrWorkflow,['qr-ziel'],automation.runWorkflow(qrWorkflow,['qr-ziel']),JSON.stringify(qrWorkflow,null,2)));
  {
   const lib=automation;
   const {guidedWorkflow,runWorkflow,printWorkflowReport,demoWorkflow}=lib;
   const sample=(kind,values)=>guidedWorkflow(kind,values);
   const inputs=[
    ['delivery',{planned:'2026-12-15T08:00',arrival:'2026-12-15T08:10',start:'2026-12-15T08:40',end:'2026-12-15T09:00',limit:'20'},/Durchschnittliche Wartezeit.*30/],
    ['earnings',{price:'59',cost:'16',fixed:'800',units:'20'},/Ergebnis vor Steuern.*60,00/],
    ['savings',{minutes:'5',runs:'300',hourly:'40',monthly:'0',setup:'790'},/Zeitwert abzüglich Monatskosten.*1.000,00/],
    ['handover',{day:'2026-12-15',shift:'early',priority:'urgent',note:'<img src=x onerror=alert(1)>',expected:'24',received:'22',damaged:'1'},/Fehlmenge.*2/]
   ];
   for(const [kind,value,pattern] of inputs){
    const w=sample(kind,value),snapshot=JSON.stringify(w,null,2),pending=runWorkflow(w);
    await assert.rejects(printWorkflowReport(w,[],pending,snapshot));
    const result=runWorkflow(w,['pruefung']),html=await printWorkflowReport(w,['pruefung'],result,snapshot);
    assert.match(html,pattern);assert.match(html,/Nur lokale Berechnung/);assert.match(html,/kein bestätigter Umsatz/i);assert.match(html,/Keine externe Ausführung/);
    assert.ok(html.includes('sha256:'+createHash('sha256').update(snapshot).digest('hex')));
    assert.ok(html.includes('sha256:'+createHash('sha256').update(JSON.stringify(result,null,2)).digest('hex')));
    assert.doesNotMatch(html,/<script\b|<form\b|<img\b|<iframe\b/i);
    if(kind==='handover')assert.match(html,/&lt;img src=x onerror=alert\(1\)&gt;/);
    await assert.rejects(printWorkflowReport(w,['pruefung'],result,snapshot+' '));
    const tampered=structuredClone(result);tampered.results.at(-1).output.externalExecution=true;
    await assert.rejects(printWorkflowReport(w,['pruefung'],tampered,snapshot));
    await assert.rejects(printWorkflowReport(w,[],result,snapshot));
   }
   const w=demoWorkflow(),snapshot=JSON.stringify(w,null,2),result=runWorkflow(w,['pruefung']);
   const changed=structuredClone(w);changed.steps[0].input.rows[0].planned='2026-12-16T08:00';changed.steps[0].input.rows[0].arrival='2026-12-16T08:10';changed.steps[0].input.rows[0].start='2026-12-16T08:40';changed.steps[0].input.rows[0].end='2026-12-16T09:00';
   assert.deepEqual(runWorkflow(changed,['pruefung']),result);await assert.rejects(printWorkflowReport(changed,['pruefung'],result,snapshot));
   const stop=structuredClone(w);stop.steps[1].input.value=31;await assert.rejects(printWorkflowReport(stop,['pruefung'],runWorkflow(stop,['pruefung']),JSON.stringify(stop,null,2)));
   const failed=structuredClone(w);failed.steps[0].input.rows=[];await assert.rejects(printWorkflowReport(failed,[],runWorkflow(failed),JSON.stringify(failed,null,2)));
   
   
  }
  const pending=automation.runWorkflow(workflow);assert.equal(pending.status,'awaiting_review');assert.equal(pending.results.length,4);
  assert.equal(pending.results[0].output.averageWait,30);assert.equal(pending.results[2].output.paybackMonths,0.79);
  const completed=automation.runWorkflow(workflow,['pruefung']);assert.equal(completed.status,'completed');
  assert.equal(completed.results.at(-1).output.externalExecution,false);
  const stop=structuredClone(workflow);stop.steps[1].input.value=31;
  assert.equal(automation.runWorkflow(stop,['pruefung']).status,'condition_stopped');
  assert.equal(automation.runWorkflow(stop).results.length,2);
  assert.throws(()=>automation.runWorkflow(workflow,['bericht']));
  const bad=structuredClone(workflow);bad.steps[1].input.source='bericht';assert.throws(()=>automation.validateWorkflow(bad));
  assert.throws(()=>automation.validateWorkflow({...workflow,trigger:'daily'}));
  const unknown=structuredClone(workflow);unknown.steps[0].type='send_email';assert.throws(()=>automation.validateWorkflow(unknown));
  const duplicate=structuredClone(workflow);duplicate.steps[1].id=duplicate.steps[0].id;assert.throws(()=>automation.validateWorkflow(duplicate));
  const empty=structuredClone(workflow);empty.steps[0].input.rows=[];assert.equal(automation.runWorkflow(empty).status,'failed');
  const crm=await import(pathToFileURL(join(dir,'crm.mjs')).href);
  const c=crm.demo();assert.deepEqual(crm.importBackup(crm.exportBackup(c)),c);
  assert.deepEqual(crm.metrics(c,'2026-12-15'),{count:3,openCount:2,proposalCount:1,wonCount:1,openNetCents:199000,wonNetCents:50000,openContributionCents:134000,dueCount:1});
  assert.equal(crm.quote(c[0]).contributionCents,54000);
  assert.match(crm.offer(c[0]),/Unverbindlicher Angebotsentwurf/);
  assert.doesNotMatch(crm.offer(c[0]),/Variable Kosten|Deckungsbeitrag/);
  assert.throws(()=>crm.upsert(c,c[0]));
  assert.throws(()=>crm.validateRecord({...c[0],followUp:'2026-02-30'}));
  assert.throws(()=>crm.validateRecord({...c[0],netCents:1.5}));
  assert.throws(()=>crm.importBackup(JSON.stringify({version:1,records:[c[0],c[0]]})));
  assert.equal(crm.metrics(crm.upsert(c,{...c[0],stage:'won'},'CRM-001'),'2026-12-15').dueCount,0);
  const control=await import(pathToFileURL(join(dir,'controlling.mjs')).href);
  const none=control.calculateReport(control.emptySources(),'2026-12-15');
  assert.equal(none.sourceCount,0);assert.equal(none.crm,null);assert.equal(none.delivery,null);
  const report=control.calculateReport(control.demoSources(),'2026-12-15');
  assert.equal(report.sourceCount,3);assert.equal(report.delivery.count,3);assert.equal(report.delivery.totalWait,115);
  assert.equal(report.delivery.latePercent,66.67);assert.equal(report.logistics.shiftOpen,1);
  assert.equal(report.crm.openNetCents,199000);assert.equal(report.crm.dueCount,1);
  assert.equal(report.externalExecution,false);assert.equal(report.verifiedRevenue,false);
  const csv=reg.exportCsv(reg.demoRows());
  const imported=control.readSource('ramp',csv.replace(';10;15;35',';999;999;999'));
  assert.equal(control.calculateReport({...control.emptySources(),ramp:imported},'2026-12-15').delivery.totalWait,115);
  assert.equal(control.calculateReport({...control.emptySources(),ramp:[]},'2026-12-15').delivery.averageWait,null);
  assert.throws(()=>control.readSource('crm','{}'));assert.throws(()=>control.readSource('unknown','{}'));
  assert.throws(()=>control.calculateReport(control.demoSources(),'2026-02-30'));

 {
const labels={ramp:'Synthetische Beispieldaten',logistics:'Synthetische Beispieldaten',crm:'Synthetische Beispieldaten'};
const sources=control.demoSources(), packet=await control.createManagementReport(sources,'2026-12-15',labels);
assert.equal(packet.report.delivery.totalWait,115);assert.equal(packet.report.logistics.urgentOpen,1);assert.equal(packet.report.crm.openNetCents,199000);
assert.deepEqual(packet.actions.map(a=>a.id),['shift','returns','delivery','crm']);
assert.equal(packet.authority,'none');assert.equal(packet.executionAuthorized,false);assert.equal(packet.verifiedRevenue,false);
assert.ok(/^sha256:[a-f0-9]{64}$/.test(packet.sourceSha256));assert.ok(/^sha256:[a-f0-9]{64}$/.test(packet.reportSha256));
const html=await control.printManagementReport(sources,'2026-12-15',labels,packet);
assert.match(html,/Management-Übersicht/);assert.match(html,/3 von 3 Quellen/);assert.match(html,/115 min/);assert.match(html,/66,67/);assert.match(html,/1\.990,00/);assert.match(html,/1\.340,00/);
assert.match(html,/Stichtag gilt nur für CRM-Wiedervorlagen/);assert.match(html,/Kein bestätigter Umsatz/);assert.match(html,/Synthetische Beispieldaten/);
assert.ok(html.includes(packet.sourceSha256));assert.ok(html.includes(packet.reportSha256));assert.doesNotMatch(html,/Musterlogistik|Musterbetrieb|Pilotumfang klären|<script\b|<form\b|<iframe\b/);
const changed={...sources,crm:sources.crm.map((r,i)=>i===0?{...r,note:'Privat <svg onload=alert(1)>'}:r)};
const changedPacket=await control.createManagementReport(changed,'2026-12-15',labels);
assert.deepEqual(changedPacket.report,packet.report);assert.notEqual(changedPacket.sourceSha256,packet.sourceSha256);
await assert.rejects(control.printManagementReport(changed,'2026-12-15',labels,packet));await assert.rejects(control.printManagementReport(sources,'2026-12-16',labels,packet));
assert.doesNotMatch(await control.printManagementReport(changed,'2026-12-15',labels,changedPacket),/Privat|<svg\b/);
const partial={...control.emptySources(),crm:sources.crm},partialLabels={ramp:'Nicht geladen',logistics:'Nicht geladen',crm:'Importiert (nicht extern verifiziert)'};
const partialPacket=await control.createManagementReport(partial,'2026-12-25',partialLabels);assert.deepEqual(partialPacket.actions.map(a=>a.id),['crm','coverage']);
const partialHtml=await control.printManagementReport(partial,'2026-12-25',partialLabels,partialPacket);
assert.match(partialHtml,/1 von 3 Quellen/);assert.match(partialHtml,/Nicht geladen/);assert.match(partialHtml,/Unbekannt/);assert.match(partialHtml,/2 fällige Wiedervorlagen/);
for(const bad of [{...packet,sourceSha256:'sha256:'+'1'.repeat(64)},{...packet,executionAuthorized:true},{...packet,actions:[]},{...packet,report:{...packet.report,verifiedRevenue:true}},{...packet,extra:true}])await assert.rejects(control.printManagementReport(sources,'2026-12-15',labels,bad));
await assert.rejects(control.createManagementReport(control.emptySources(),'2026-12-15',{ramp:'Nicht geladen',logistics:'Nicht geladen',crm:'Nicht geladen'}));
await assert.rejects(control.createManagementReport(sources,'2026-12-15',{...labels,crm:'Nicht geladen'}));
await assert.rejects(control.createManagementReport(sources,'2026-12-15',{...labels,crm:'<script>'}));

 }

 }finally{await rm(dir,{recursive:true,force:true})}
});

test('website factory creates three distinct local designs and a review-only offer',async()=>{
 const {createWebsiteProposal}=await import('./website-offer-factory.mjs');
 const brief={brand:'Test Studio',sector:'fashion',audience:'Testkunden',service:'Individuelle Modeberatung',problem:'Auswahl ist aufwendig.',benefits:['Beratung vorbereiten','Varianten vergleichen','Auswahl eingrenzen'],price:'1490'};
 const result=createWebsiteProposal(brief);
 assert.equal(result.variants.length,3);
 assert.deepEqual(result.variants.map(x=>x.page.layout),['cinematic-fashion','service','funnel']);
 assert.equal(new Set(result.variants.map(x=>x.html)).size,3);
 assert.ok(result.variants.every(x=>x.html.includes('Test Studio')&&x.html.includes("form-action 'none'")&&JSON.parse(x.project).version===1));
 assert.equal(result.offer.sendStatus,'DRAFT_ONLY');assert.equal(result.offer.reviewRequired,true);assert.match(result.offer.body,/1490 EUR/);
 assert.match(createWebsiteProposal({...brief,price:''}).offer.body,/Preis: nach Abstimmung/);
 for(const patch of [{sector:'constructor'},{price:'-5'},{brand:'<script>'},{benefits:['nur einer']},{publish:true}])assert.throws(()=>createWebsiteProposal({...brief,...patch}));
});

test('production package is versioned, reproducible and never an execution permit',async()=>{
 const {exportProductionPackage}=await import('./website-offer-factory.mjs');
 const brief={brand:'Test Studio',sector:'fashion',audience:'Testkunden',service:'Individuelle Modeberatung',problem:'Auswahl ist aufwendig.',benefits:['Beratung vorbereiten','Varianten vergleichen','Auswahl eingrenzen'],price:'1490'};
 const raw=exportProductionPackage(brief,'cinematic'),p=JSON.parse(raw);
 assert.equal(raw,exportProductionPackage(brief,'cinematic'));
 assert.equal(p.schemaVersion,1);assert.equal(p.status,'DRAFT_ONLY');assert.equal(p.executionAuthorized,false);
 assert.equal(p.artifacts.length,3);assert.equal(p.selectedVariant,'cinematic');
 assert.ok(p.artifacts.every(x=>x.html.includes('Test Studio')&&x.project.version===1));
 assert.equal(p.offer.reviewRequired,true);assert.ok(Object.values(p.review).every(x=>x==='pending'));
 assert.deepEqual(p.effects,{published:false,sent:false,paymentReceived:false});
 assert.throws(()=>exportProductionPackage(brief,'unknown'));
});

test('factory embeds local media only in cinematic artifact and keeps rights review pending',async()=>{
 const {createWebsiteProposal,exportProductionPackage}=await import('./website-offer-factory.mjs');
 const {importBuilderProject}=await import('./website-builder.mjs');
 const brief={brand:'Test Studio',sector:'fashion',audience:'Testkunden',service:'Individuelle Modeberatung',problem:'Auswahl ist aufwendig.',benefits:['Beratung vorbereiten','Varianten vergleichen','Auswahl eingrenzen'],price:''};
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
 const media={before:png,after:png},input={media,source:'Synthetische Testdatei',rightsDeclared:true};
 const proposal=createWebsiteProposal(brief,input),pack=JSON.parse(exportProductionPackage(brief,'cinematic',input));
 assert.match(proposal.variants[0].html,/data:image\/png;base64,/);
 assert.deepEqual(importBuilderProject(proposal.variants[0].project).media,media);
 assert.equal(pack.artifacts[0].project.version,2);
 for(const a of pack.artifacts.slice(1)){assert.equal(a.project.version,1);assert.doesNotMatch(a.html,/data:image\/png;base64,/)}
 assert.deepEqual(pack.media,{source:input.source,rightsDeclared:true,reviewRequired:true});
 assert.equal(pack.review.mediaRights,'pending');assert.equal(pack.executionAuthorized,false);
 assert.throws(()=>createWebsiteProposal(brief,{...input,rightsDeclared:false}));
 assert.throws(()=>createWebsiteProposal(brief,{...input,source:''}));
 assert.throws(()=>createWebsiteProposal(brief,{...input,media:{before:'https://example.invalid/a.png',after:png}}));
 assert.throws(()=>createWebsiteProposal(brief,{...input,media:null}));
});

test('fashion concept has its own editorial composition, two original collections and safe export',async()=>{
 const {cinematicExample,cinematicScene}=await import('./cinematic-scenes.mjs');
 const {generatePage}=await import('./website-builder.mjs');
 const {createWebsiteProposal}=await import('./website-offer-factory.mjs');
 const p=cinematicExample('fashion'),html=generatePage(p);
 assert.equal(p.theme,'light');
 assert.match(html,/class="cine-scene fashion-collection"/);
 assert.match(html,/Georgia,serif/);
 assert.match(html,/id="scene-a" checked/);assert.match(html,/id="scene-b"/);
 assert.equal((html.match(/translate\(48 83\)/g)||[]).length,2);
 assert.equal((html.match(/translate\(396 83\)/g)||[]).length,2);
 assert.match(html,/ILLUSTRATIVE DESIGNVORSCHAU/);
 assert.match(html,/prefers-reduced-motion/);
 assert.doesNotMatch(html,/<script\b|<form\b/i);
 assert.match(cinematicScene('cinematic-fashion','forest').css,/#0c211b/);
 const brief={brand:'Test Atelier',sector:'fashion',audience:'Testkunden',service:'Individuelle Modeberatung',problem:'Auswahl ist aufwendig.',benefits:['Beratung vorbereiten','Varianten vergleichen','Auswahl eingrenzen'],price:''};
 const proposal=createWebsiteProposal(brief);
 assert.equal(proposal.variants[0].page.theme,'light');
 assert.match(proposal.variants[0].html,/fashion-collection/);
 assert.equal(proposal.offer.sendStatus,'DRAFT_ONLY');
});

test("Web Studio section kit has 30+ licensed local sections and safe editable exports",async()=>{
 const {SECTION_CATALOG,SECTION_TEMPLATES,renderSite}=await import("./sections-studio.mjs");
 assert.equal(SECTION_CATALOG.length,31);
 assert.equal(new Set(SECTION_CATALOG.map(x=>x.id)).size,31);
 assert.ok(SECTION_CATALOG.every(x=>x.source&&x.sourceUrl.includes("6b542047b900ec4c5a864c8397afc7486883b8be")));
 assert.deepEqual(Object.keys(SECTION_TEMPLATES),["barber","practice","craft"]);
 assert.equal(SECTION_TEMPLATES.barber.label,"Barber");
 assert.ok(SECTION_TEMPLATES.practice.sections.length>=8&&SECTION_TEMPLATES.craft.sections.length>=8);
 const html=renderSite([{id:"hero-editorial",title:"<script>alert(1)</script>",body:"Beispiel",detail:"Platzhalter",cta:"Los"}],"#123456");
 assert.match(html,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
 assert.match(html,/form-action 'none'/);
 assert.match(html,/prefers-reduced-motion/);
 assert.match(html,/6b542047b900ec4c5a864c8397afc7486883b8be/);
 assert.doesNotMatch(html,/<script\b|<form\b|https?:\/\/(?!github\.com)/i);
 assert.throws(()=>renderSite([{id:"unknown"}]));
 assert.throws(()=>renderSite([{id:"hero-editorial"}],"url(https://evil.invalid)"));
 assert.match(renderSite([{id:"hero-editorial",title:"A",body:"B",detail:"C",cta:"D"}],"#ffffff"),/\.block:first-of-type\{background:#ffffff;color:#14231f/);
});

test('media studio has no inline style attribute its own CSP would block', async () => {
  const { readFile } = await import('node:fs/promises')
  const html = await readFile(new URL('./media-studio.html', import.meta.url), 'utf8')
  const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/)?.[1] ?? ''
  if (/style-src[^;]*'self'/.test(csp) && !/style-src[^;]*'unsafe-inline'/.test(csp)) assert.doesNotMatch(html, /\sstyle="/)
  const css = await readFile(new URL('./programs.css', import.meta.url), 'utf8')
  assert.match(css, /#media-plan-output\{white-space:pre-wrap/)
})

test('confirmed website audience survives all design directions, project exports and the draft-only handoff',async()=>{
 const {createWebsiteProposal,exportProductionPackage}=await import('./website-offer-factory.mjs');
 const web=await import('./website-builder.mjs');
 const {websiteBuilderHandoff}=await import('./website-handoff.mjs');
 const brief={brand:'Muster Nord Logistik',sector:'moving',audience:'Lagerleitung und Disposition',service:'Wareneingang digital dokumentieren',problem:'Synthetische Prüfung',benefits:['Soll-Ist-Abgleich','Klärfälle sichtbar machen','Schichtübergaben dokumentieren'],price:''};
 const proposal=createWebsiteProposal(brief);
 for(const variant of proposal.variants){
  assert.equal(variant.page.audience,brief.audience);
  assert.equal(web.importBuilderProject(variant.project).page.audience,brief.audience);
  if(variant.page.layout==='funnel')assert.throws(()=>websiteBuilderHandoff(variant.page),/Funnel.*lokal/);
  else assert.equal(websiteBuilderHandoff(variant.page).input.landingDraft.audience,brief.audience);
 }
 const pack=JSON.parse(exportProductionPackage(brief,'cinematic'));assert.ok(pack.artifacts.every(v=>v.project.page.audience===brief.audience));assert.equal(pack.executionAuthorized,false);
 const pixel='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
 const media={before:pixel,after:pixel};
 const mediaPage=web.importBuilderProject(web.exportMediaProject(proposal.variants[0].page,media)).page;
 assert.equal(mediaPage.audience,brief.audience);
 const legacy=web.example(),raw=web.exportProject(legacy);
 assert.equal(web.exportProject(web.importProject(raw)),raw);
 assert.ok(!Object.hasOwn(websiteBuilderHandoff(legacy).input.landingDraft,'audience'));
 assert.ok(!Object.hasOwn(web.validatePage({...legacy,audience:''}),'audience'));
 assert.equal(web.importProject(web.exportProject({...legacy,audience:'  Lagerleitung  '})).audience,'Lagerleitung');
 for(const audience of [123,'<script>','x\ny','x'.repeat(121)])assert.throws(()=>web.validatePage({...legacy,audience}));
 assert.throws(()=>web.validatePage({...legacy,audience:'Zielgruppe',unknown:'x'}));
});


test('section exports have one main heading and no self-link CTAs',async()=>{
 const {SECTION_CATALOG,SECTION_TEMPLATES,createSection,renderSite}=await import('./sections-studio.mjs');
 const layouts=[...Object.values(SECTION_TEMPLATES).map(x=>x.sections),...SECTION_CATALOG.map(x=>[x.id]),['footer','hero-editorial','services','services','closing-cta','contact']];
 for(const ids of layouts){
  const html=renderSite(ids.map(id=>createSection(id)));
  assert.equal((html.match(/<h1>/g)||[]).length,1);assert.equal((html.match(/<h2>/g)||[]).length,ids.length-1);
  const blocks=[...html.matchAll(/<section[^>]*id="(block-[0-9]+)"[^>]*>(.*?)<\/section>/gs)];assert.equal(blocks.length,ids.length);
  for(const [,id,block] of blocks)for(const link of block.matchAll(/href="#(block-[0-9]+)"/g)){
   assert.notEqual(link[1],id);assert.ok(blocks.some(b=>b[1]===link[1]));
  }
  assert.doesNotMatch(html,/<script\b|<form\b/i);
  if(ids.length===1){assert.doesNotMatch(html,/href="#block-/);assert.match(html,/<details[^>]*><summary>/);}
 }
 for(const template of Object.values(SECTION_TEMPLATES)){
  const html=renderSite(template.sections.map(id=>createSection(id)));
  assert.match(html,/<section[^>]*id="block-1"[^>]*>.*?href="#block-2"/s);
  assert.match(html,/<section[^>]*id="block-2"[^>]*>.*?<details[^>]*><summary>/s);
  assert.match(html,new RegExp('id="block-'+template.sections.length+'"[^>]*>.*?href="#block-1"','s'));
  const preview=renderSite(template.sections.map(id=>createSection(id)),"#183b32",{preview:true});
  assert.doesNotMatch(preview,/href="#block-/);
  assert.match(preview,/Im HTML-Export führt diese Schaltfläche zu/);
 }
});

test('website factory offer carries actual briefing goals and the three delivered designs, without promising results',async()=>{
 const {createWebsiteProposal,exportProductionPackage}=await import('./website-offer-factory.mjs');
 const brief={brand:'Muster Logistik Nord',sector:'moving',audience:'Lagerleitung und Disposition',service:'Wareneingang und Schichtübergabe strukturieren',problem:'Im fiktiven Testfall fehlen klare Übergaben bei Bestandsabweichungen.',benefits:['Abweichungen nachvollziehbar darstellen','Rückfragen vor der Übergabe bündeln','Offene Prüfungen sichtbar machen'],price:''};
 const proposal=createWebsiteProposal(brief),pack=JSON.parse(exportProductionPackage(brief,'funnel'));
 for(const benefit of brief.benefits)assert.ok(proposal.offer.body.includes('- '+benefit));
 assert.match(proposal.offer.body,/Ziele.*noch.*mess/i);
 for(const variant of proposal.variants)assert.ok(proposal.offer.body.includes(variant.label));
 assert.match(proposal.offer.body,/keine.*(Kontakt|Veröffentlichung)/i);
 assert.match(proposal.offer.body,/Preis: nach Abstimmung/);
 assert.equal(pack.offer.body,proposal.offer.body);assert.equal(pack.selectedVariant,'funnel');
 assert.equal(pack.executionAuthorized,false);assert.equal(pack.offer.reviewRequired,true);
 assert.deepEqual(pack.effects,{published:false,sent:false,paymentReceived:false});
});



test('offline dossier preserves exact three generated designs, no outbound action or invented price',async()=>{
 const {createWebsiteProposal,exportProductionPackage,createWebsiteDossier}=await import('./website-offer-factory.mjs');
 const brief={brand:'Muster & Co',sector:'moving',audience:'Lagerleitung und Disposition',service:'Digitale Rampenübersicht',problem:'Ankunfts- und Entladezeiten stehen in getrennten Listen.',benefits:['Ankunftszeiten übersichtlich darstellen','Wartezeiten nachvollziehbar berechnen','Übergaben vorbereiten'],price:'790'};
 const result=createWebsiteProposal(brief),dossier=await createWebsiteDossier(brief,'funnel',null,result);
 const {createHash}=await import('node:crypto'),hash=s=>'sha256:'+createHash('sha256').update(s).digest('hex');
 assert.equal(dossier.sourceSha256,hash(exportProductionPackage(brief,'funnel')));
 assert.equal(dossier.selectedVariant,'funnel');assert.equal(dossier.executionAuthorized,false);assert.ok(Object.values(dossier.effects).every(x=>x===false));
 assert.deepEqual(dossier.artifacts.map(a=>[a.id,a.sourceSha256]),result.variants.map(v=>[v.id,hash(v.html)]));
 assert.equal(dossier.artifacts.length,3);assert.ok(dossier.artifacts.every(a=>a.previewSha256===hash(a.previewHtml)));
 assert.ok(dossier.artifacts.every((a,i)=>a.previewHtml===result.variants[i].html.replace(/href="(#(?:start|problem|loesung|vorteile|angebot|transformation))"/g,'href="about:srcdoc$1"')));
 assert.match(dossier.html,/Muster &amp; Co/);assert.match(dossier.html,/790 EUR/);assert.match(dossier.html,/Vorauswahl.*Funnel/);assert.match(dossier.html,/Keine Auswahl wird übertragen/);
 assert.equal((dossier.html.match(/<iframe\b/g)||[]).length,3);assert.equal((dossier.html.match(/sandbox=""/g)||[]).length,3);
 assert.doesNotMatch(dossier.html,/<script\b|<form\b|allow-scripts|allow-forms|allow-same-origin|(?:href|src)=(?:&quot;|\")(?:https?:|\/\/|mailto:)/i);
 assert.ok(dossier.html.includes(dossier.sourceSha256));assert.ok(dossier.artifacts.every(a=>dossier.html.includes(a.sourceSha256)&&dossier.html.includes(a.previewSha256)));
 const free={...brief,price:''};assert.match((await createWebsiteDossier(free,'editorial',null,createWebsiteProposal(free))).html,/Preis: nach Abstimmung des Leistungsumfangs/);
 await assert.rejects(createWebsiteDossier({...brief,service:'Neu'},'funnel',null,result));
 await assert.rejects(createWebsiteDossier(brief,'unknown',null,result));
 await assert.rejects(createWebsiteDossier(brief,'funnel',null,{...result,variants:result.variants.map(v=>({...v,html:v.html+'<script>alert(1)</script>'}))}));
 for(const problem of ['E-Mail test@example.invalid','Telefon +49 123 456789','Website https://example.invalid']){
  const changed={...brief,problem};await assert.rejects(createWebsiteDossier(changed,'funnel',null,createWebsiteProposal(changed)));
 }
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
 const media={media:{before:png,after:png},source:'Eigene Testdatei',rightsDeclared:true};const withMedia=await createWebsiteDossier(brief,'cinematic',media,createWebsiteProposal(brief,media));
 assert.match(withMedia.artifacts[0].previewHtml,/data:image\/png;base64,/);assert.ok(withMedia.artifacts.slice(1).every(a=>!a.previewHtml.includes('data:image/')));
 assert.doesNotMatch(withMedia.html,/Eigene Testdatei/);assert.match(withMedia.html,/Rechte separat prüfen/);
 const {cinematicPresets}=await import('./cinematic-scenes.mjs');
 for(const preset of cinematicPresets){const data={...brief,sector:preset.id};const generated=createWebsiteProposal(data);const current=await createWebsiteDossier(data,'cinematic',null,generated);assert.equal(current.artifacts.length,3);assert.ok(current.artifacts[0].previewHtml.includes('Muster &amp; Co'));}
});
