// Real Chromium, isolated generated public program bundle, synthetic inputs only.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {buildPrograms} from './build.mjs';
if(!process.env.PLAYWRIGHT_MODULE)throw Error('Explicit Playwright module required.');
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const dir=await mkdtemp(join(tmpdir(),'mos-program-browser-'));
let browser;
try{
 await buildPrograms(dir);
 {
  const lib=await import(pathToFileURL(join(dir,'automation-studio.mjs')).href);
  const {guidedWorkflow,runWorkflow,GUIDED_GOALS}=lib;
  assert.equal(GUIDED_GOALS.length,4);
  const delivery=guidedWorkflow('delivery',{planned:'2026-12-15T08:00',arrival:'2026-12-15T08:10',start:'2026-12-15T08:40',end:'2026-12-15T09:00',limit:'20'});
  let run=runWorkflow(delivery);assert.equal(run.status,'awaiting_review');assert.equal(run.results[0].output.averageWait,30);assert.equal(runWorkflow(delivery,['pruefung']).status,'completed');assert.equal(runWorkflow(delivery,['pruefung']).results.at(-1).output.externalExecution,false);
  const margin=guidedWorkflow('earnings',{price:'59',cost:'16',fixed:'800',units:'20'});
  run=runWorkflow(margin);assert.equal(run.results[0].output.resultBeforeTaxCents,6000);assert.equal(run.status,'awaiting_review');
  const roi=guidedWorkflow('savings',{minutes:'5',runs:'300',hourly:'40',monthly:'0',setup:'790'});run=runWorkflow(roi);assert.equal(run.results[0].output.estimatedNetValueCents,100000);assert.equal(run.status,'awaiting_review');
  const h=guidedWorkflow('handover',{day:'2026-12-15',shift:'early',priority:'urgent',note:'Rampe prüfen',expected:'24',received:'22',damaged:'1'});run=runWorkflow(h);assert.equal(run.results[0].output.shortage,2);assert.equal(run.results[0].output.urgentOpen,1);
  assert.throws(()=>guidedWorkflow('earnings',{price:'0.001',cost:'0',fixed:'0',units:'1'}));assert.throws(()=>guidedWorkflow('handover',{day:'2026-12-15',shift:'early',priority:'urgent',note:'',expected:'24',received:'22',damaged:'1'}));assert.throws(()=>guidedWorkflow('delivery',{planned:'2026-12-15T08:00',arrival:'2026-12-15T08:10',start:'2026-12-15T07:40',end:'2026-12-15T09:00',limit:'20'}));
  console.log('guided presets PASS: actual runner outputs and manual review gates');
  
 }
 browser=await chromium.launch({headless:true});
 for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
  const context=await browser.newContext({viewport,serviceWorkers:'block'}),page=await context.newPage();
  const errors=[],unexpected=[];
  page.on('pageerror',e=>errors.push(e.message));
  const origin='https://program-fixture.invalid';
  const assets={'/programs/':'index.html','/programs/programs.css':'programs.css','/programs/programs.mjs':'programs.mjs','/programs/program-logic.mjs':'program-logic.mjs','/programs/ramp-register.html':'ramp-register.html','/programs/ramp-register.mjs':'ramp-register.mjs','/programs/ramp-register-ui.mjs':'ramp-register-ui.mjs','/programs/logistics-workbench.html':'logistics-workbench.html','/programs/logistics-workbench.mjs':'logistics-workbench.mjs','/programs/logistics-workbench-ui.mjs':'logistics-workbench-ui.mjs','/programs/website-builder.html':'website-builder.html','/programs/website-builder.mjs':'website-builder.mjs','/programs/website-builder-ui.mjs':'website-builder-ui.mjs','/programs/website-offer-factory.mjs':'website-offer-factory.mjs','/programs/cinematic-scenes.mjs':'cinematic-scenes.mjs','/programs/cinematic-media.mjs':'cinematic-media.mjs','/programs/cinematic-barber-master.mjs':'cinematic-barber-master.mjs','/programs/automation-studio.html':'automation-studio.html','/programs/automation-studio.mjs':'automation-studio.mjs','/programs/automation-studio-ui.mjs':'automation-studio-ui.mjs','/programs/crm.html':'crm.html','/programs/crm.mjs':'crm.mjs','/programs/crm-ui.mjs':'crm-ui.mjs','/programs/controlling.html':'controlling.html','/programs/controlling.mjs':'controlling.mjs','/programs/controlling-ui.mjs':'controlling-ui.mjs'};
  // Exact generated local dependencies used by the updated program and Jarvis modules.
  for(const name of ['local-store.mjs','mos-handoff.mjs','mos-handoff-ui.mjs','website-handoff.mjs','sections-studio.mjs','touchpoint-studio.html','touchpoint-studio.css','touchpoint-studio.js','touchpoint-review.mjs'])assets['/programs/'+name]=name;
  for(const name of ['roi.mjs','pilot-crm-transfer.mjs'])assets['/business/'+name]=name;
  for(const name of ['logistics-experience.html','logistics-experience.css','logistics-experience.mjs'])assets['/design/'+name]=name;
  await context.route('**/*',async route=>{
   const r=route.request(),u=new URL(r.url()),file=assets[u.pathname];
   if(u.origin!==origin||r.method()!=='GET'||!file){unexpected.push(r.method()+' '+u.origin+u.pathname);return route.abort()}
   await route.fulfill({contentType:file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':'text/javascript',body:await readFile(u.pathname.startsWith('/business/')?new URL('../business/'+file,import.meta.url):file.startsWith('logistics-experience.')?new URL('./'+file,import.meta.url):join(dir,file))});
  });
  // QR touchpoint: real program, all 100 ideas, downloadable SVG and JSON, invalid schemes fail closed.
  await page.goto(origin+'/programs/');
  assert.equal(await page.getByRole('link',{name:'QR-Aufsteller gestalten'}).count(),1);
  await page.getByRole('link',{name:'QR-Aufsteller gestalten'}).click();
  await page.locator('#catalog .idea').last().waitFor();
  assert.equal(await page.locator('#catalog .idea').count(),100);
  await page.selectOption('#sector','Bau, Handwerk & Immobilien');
  await page.selectOption('#idea','35');
  assert.equal(await page.locator('#headline').inputValue(),'Mängelmeldung');
  await page.fill('#url','javascript:alert(1)');
  assert.equal(await page.locator('#export').isDisabled(),true);
  assert.equal(await page.locator('#qr svg').count(),0);
  await page.fill('#url','https://user:pass@example.com/');
  assert.equal(await page.locator('#export').isDisabled(),true);
  await page.fill('#url','https://example.com/angebot?x=1&y=2');
  assert.equal(await page.locator('#export').isEnabled(),true);
  assert.ok((await page.locator('#qr svg path').getAttribute('d')).length>400);
  await page.click('#choose');assert.match(await page.locator('#result').textContent(),/nur lokal/);
  await page.click('#feedback');assert.match(await page.locator('#result').textContent(),/keine echte Bewertung/);
  const qrDownload=page.waitForEvent('download');await page.click('#export');
  const qrFile=await qrDownload,qrBody=await readFile(await qrFile.path(),'utf8');
  assert.match(qrBody,/width="90mm" height="150mm"/);assert.match(qrBody,/https:\/\/example\.com\/angebot\?x=1&amp;y=2/);
  const qrProjectDownload=page.waitForEvent('download');await page.click('#project');
  const qrProject=JSON.parse(await readFile(await (await qrProjectDownload).path(),'utf8'));
  assert.equal(qrProject.idea_id,35);assert.equal(qrProject.target_url,'https://example.com/angebot?x=1&y=2');
  assert.equal(qrProject.external_effect,false);assert.equal(qrProject.publish_authorized,false);

  // The new client-readable pilot rejects possible parameter/fragment tracking;
  // the existing SVG/JSON exports above remain unchanged.
  assert.equal(await page.locator('#pilot-export').isDisabled(),true);
  assert.match(await page.locator('#pilot-status').textContent(),/URL-Parameter und Fragment entfernen/);
  await page.selectOption('#sector','Lager, Logistik & Industrie');await page.selectOption('#idea','71');
  await page.fill('#brand','Musterlager Nord');await page.fill('#headline','Rampen-Anmeldung vorbereiten');await page.fill('#url','https://example.invalid/rampen-anmeldung');await page.selectOption('#theme','dark');
  assert.equal(await page.locator('#pilot-export').isEnabled(),true);
  const exactSvgDownload=page.waitForEvent('download');await page.click('#export');const exactSvg=await readFile(await(await exactSvgDownload).path(),'utf8');
  const exactProjectDownload=page.waitForEvent('download');await page.click('#project');const exactProject=await readFile(await(await exactProjectDownload).path(),'utf8');
  const pilotDownload=page.waitForEvent('download');await page.click('#pilot-export');
  const pilotFile=await pilotDownload,pilotHtml=await readFile(await pilotFile.path(),'utf8');
  assert.equal(pilotFile.suggestedFilename(),'MASCHINE_OS_QR_Pilotmappe.html');
  assert.ok(pilotHtml.includes(exactSvg));assert.ok(pilotHtml.includes('sha256:'+createHash('sha256').update(exactProject).digest('hex')));
  assert.ok(pilotHtml.includes('sha256:'+createHash('sha256').update(exactSvg).digest('hex')));
  assert.match(pilotHtml,/Vollständige Rampenanfragen/);assert.match(pilotHtml,/Anlieferart und Slot sicher anfragen/);assert.match(pilotHtml,/Preis: nach Abstimmung/);assert.match(pilotHtml,/Kein physischer Scan/);assert.match(pilotHtml,/Keine Messwerte/);
  assert.doesNotMatch(pilotHtml,/<a\b|<form\b|<script\b|<iframe\b|\shref=|\ssrc=/i);
  const pilotPage=await context.newPage();pilotPage.on('pageerror',e=>errors.push(e.message));await pilotPage.setContent(pilotHtml);
  await pilotPage.getByRole('heading',{name:'QR-Pilotmappe | Musterlager Nord'}).waitFor();
  assert.equal(await pilotPage.locator('.poster > svg').getAttribute('width'),'90mm');assert.equal(await pilotPage.locator('.poster > svg').getAttribute('height'),'150mm');
  assert.equal(await pilotPage.locator('.poster svg svg path').getAttribute('d'),await page.locator('#qr svg path').getAttribute('d'));
  assert.equal(await pilotPage.getByRole('link').count(),0);assert.ok(await pilotPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'QR pilot map overflows viewport');
  await pilotPage.close();
  // Exact current snapshot: modifying the project during hash rejects old output.
  await page.evaluate(()=>{const original=crypto.subtle.digest.bind(crypto.subtle);crypto.subtle.digest=(...args)=>new Promise(resolve=>{const first=window.releaseQrPilot; if(first){window.releaseQrPilot=async()=>{await first();resolve(await original(...args));};}else{window.releaseQrPilot=async()=>{crypto.subtle.digest=original;resolve(await original(...args));};}});});
  const oldPilot=[],trackPilot=d=>oldPilot.push(d);page.on('download',trackPilot);
  await page.click('#pilot-export');await page.waitForFunction(()=>typeof window.releaseQrPilot==='function');
  await page.fill('#headline','Geänderter QR-Aufsteller');
  await page.evaluate(async()=>{await window.releaseQrPilot();await new Promise(r=>setTimeout(r,80));});
  assert.equal(oldPilot.length,0);page.off('download',trackPilot);assert.equal(await page.locator('#pilot-export').isEnabled(),true);
  await page.fill('#url','https://example.invalid/rampen-anmeldung#test');assert.equal(await page.locator('#pilot-export').isDisabled(),true);assert.equal(await page.locator('#export').isEnabled(),true);
  await page.fill('#url','https://example.invalid/rampen-anmeldung');await page.fill('#brand','test@example.invalid');await page.click('#pilot-export');
  await page.waitForFunction(()=>document.querySelector('#pilot-status').textContent.includes('Kontakt-/Personendaten'));
  console.log('QR pilot dossier PASS',viewport.width,'px: exact 90×150 SVG, actual local matrix, source hashes, no remote links, privacy and stale checks');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
  assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
  console.log('Touchpoint Studio browser PASS',viewport.width,'px: 100 ideas, selection, QR validation, actual SVG/JSON downloads, local-only simulation.');

  // QR -> existing Website Studio: portable exact source receipt, no storage or target navigation.
  await page.fill('#brand','Musterlager Nord');await page.fill('#headline','Rampen-Anmeldung vorbereiten');
  await page.fill('#url','https://example.invalid/rampen-anmeldung?utm_source=x');assert.equal(await page.locator('#web-export').isDisabled(),true);
  await page.fill('#url','https://example.invalid/rampen-anmeldung');assert.equal(await page.locator('#web-export').isEnabled(),true);
  await page.evaluate(()=>{const original=crypto.subtle.digest.bind(crypto.subtle);crypto.subtle.digest=(...args)=>new Promise(resolve=>{window.releaseQrWeb=async()=>{crypto.subtle.digest=original;resolve(await original(...args));};});});
  const oldWeb=[],trackWeb=d=>oldWeb.push(d);page.on('download',trackWeb);
  await page.click('#web-export');await page.waitForFunction(()=>typeof window.releaseQrWeb==='function');
  await page.fill('#headline','Andere Aufschrift');
  await page.evaluate(async()=>{await window.releaseQrWeb();await new Promise(r=>setTimeout(r,70));});
  assert.equal(oldWeb.length,0);page.off('download',trackWeb);
  await page.fill('#headline','Rampen-Anmeldung vorbereiten');
  const sourceFile=page.waitForEvent('download');await page.click('#project');const webSource=await readFile(await(await sourceFile).path(),'utf8');
  const qrWebDownload=page.waitForEvent('download');await page.click('#web-export');
  const qrWebFile=await qrWebDownload,qrWebRaw=await readFile(await qrWebFile.path(),'utf8'),qrWebPacket=JSON.parse(qrWebRaw);
  assert.equal(qrWebFile.suggestedFilename(),'MASCHINE_OS_QR_Webseitenentwurf.json');
  assert.equal(qrWebPacket.source_project_json,webSource);assert.equal(qrWebPacket.source_sha256,'sha256:'+createHash('sha256').update(webSource).digest('hex'));
  assert.equal(qrWebPacket.external_effect,false);assert.equal(qrWebPacket.publish_authorized,false);assert.equal(qrWebPacket.execution_authorized,false);
  assert.equal(qrWebPacket.page.layout,'funnel');assert.doesNotMatch(JSON.stringify(qrWebPacket.page),/example\.invalid|https?:\/\//);
  await page.goto(origin+'/programs/website-builder.html');
  await page.frameLocator('#preview').getByRole('heading',{name:'Wartezeiten sichtbar machen.'}).waitFor();
  const tamperedWeb={...qrWebPacket,page:{...qrWebPacket.page,offer:'Verbindlich 790 EUR'}};
  await page.locator('#import-project').setInputFiles({name:'tampered-qr.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(tamperedWeb,null,2))});
  await page.waitForFunction(()=>document.querySelector('#builder-status').textContent.includes('Projektdatei ungültig'));
  assert.equal(await page.locator('#page-form [name=brand]').inputValue(),'RampenControl');
  // Declining the explicit replacement preserves the existing preview and editor.
  page.once('dialog',d=>d.dismiss());await page.locator('#import-project').setInputFiles({name:'qr-web.json',mimeType:'application/json',buffer:Buffer.from(qrWebRaw)});
  await page.waitForFunction(()=>!document.querySelector('#import-project').value);
  assert.equal(await page.locator('#page-form [name=brand]').inputValue(),'RampenControl');
  await page.frameLocator('#preview').getByRole('heading',{name:'Wartezeiten sichtbar machen.'}).waitFor();
  // Input changes during async validation reject the stale file, no replacement.
  await page.evaluate(()=>{delete window.releaseQrWeb;const original=crypto.subtle.digest.bind(crypto.subtle);crypto.subtle.digest=(...args)=>new Promise(resolve=>{window.releaseQrWeb=async()=>{crypto.subtle.digest=original;resolve(await original(...args));};});});
  await page.locator('#import-project').setInputFiles({name:'qr-web.json',mimeType:'application/json',buffer:Buffer.from(qrWebRaw)});
  await page.waitForFunction(()=>typeof window.releaseQrWeb==='function');
  await page.locator('#page-form [name=headline]').fill('Eigene ungespeicherte Änderung');
  await page.evaluate(async()=>{await window.releaseQrWeb();await new Promise(r=>setTimeout(r,70));});
  await page.waitForFunction(()=>document.querySelector('#builder-status').textContent.includes('Daten geändert'));
  assert.equal(await page.locator('#page-form [name=headline]').inputValue(),'Eigene ungespeicherte Änderung');
  // Explicit acceptance alone prepares the actual editable, offline four-step preview.
  page.once('dialog',d=>d.accept());await page.locator('#import-project').setInputFiles({name:'qr-web.json',mimeType:'application/json',buffer:Buffer.from(qrWebRaw)});
  await page.waitForFunction(()=>!document.querySelector('#qr-website-binding').hidden);
  assert.match(await page.locator('#qr-website-binding').textContent(),/alte Zieladresse nicht verbunden/i);
  assert.ok((await page.locator('#qr-website-binding').textContent()).includes(qrWebPacket.source_sha256));
  assert.equal(await page.locator('#page-form [name=layout]').inputValue(),'funnel');assert.equal(await page.locator('#page-form [name=brand]').inputValue(),'Musterlager Nord');
  const qrWebFrame=page.frameLocator('#preview');await qrWebFrame.getByRole('heading',{name:'Rampen-Anmeldung vorbereiten'}).waitFor();
  await page.waitForFunction(()=>{const f=document.querySelector('#preview');return !!f?.dataset.previewReady&&f.dataset.previewReady===f.src&&f.contentDocument?.URL===f.src&&!f.hasAttribute('inert')&&f.getAttribute('aria-busy')==='false';});
  // Keep the real click and exact visible-marker assertion. Capture the precise
  // cross-frame hit target, event chain and document state to identify a failure.
  await page.evaluate(()=>{
   const frame=document.querySelector('#preview'),doc=frame.contentDocument;
   const box=el=>{if(!el)return null;const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};
   const describe=el=>el?{tag:el.tagName,id:el.id||null,href:el.closest?.('a[href]')?.getAttribute('href')||null}:null;
   const snap=()=>{
    const now=frame.contentDocument,a=now?.querySelector('#start a'),t=now?.querySelector('#problem'),fb=box(frame),ab=box(a);
    const x=ab?ab.x+ab.w/2:0,y=ab?ab.y+ab.h/2:0;
    return {src:frame.src,ready:frame.dataset.previewReady||null,inert:frame.hasAttribute('inert'),busy:frame.getAttribute('aria-busy'),docUrl:now?.URL,docReady:now?.readyState,sameDocument:now===doc,
     outerViewport:{w:innerWidth,h:innerHeight,x:scrollX,y:scrollY},innerViewport:{w:now?.defaultView?.innerWidth,h:now?.defaultView?.innerHeight,x:now?.defaultView?.scrollX,y:now?.defaultView?.scrollY},
     frame:fb,framePointer:getComputedStyle(frame).pointerEvents,link:ab?{rect:ab,href:a.getAttribute('href'),resolved:a.href}:null,
     innerHit:ab?describe(now.elementFromPoint(x,y)):null,outerHit:ab&&fb?describe(document.elementFromPoint(fb.x+frame.clientLeft+x,fb.y+frame.clientTop+y)):null,
     parentActiveElement:{...describe(document.activeElement),name:document.activeElement?.name||null},activeElement:describe(now?.activeElement),target:box(t),marker:t?.getAttribute('data-preview-active'),hashTarget:describe(now?.querySelector(':target'))};
   };
   const trace={before:snap(),events:[],editorEvents:[]};
   const form=document.querySelector('#page-form');
   for(const type of ['blur','change','input','reset'])for(const capture of [true,false])form.addEventListener(type,e=>{
    if(trace.editorEvents.length<40)trace.editorEvents.push({type,capture,isTrusted:e.isTrusted,field:e.target.name||null,previewSrc:frame.src,qrBound:!document.querySelector('#qr-website-binding').hidden});
   },{capture,passive:true});
   for(const [label,target] of [['parent',document],['frame',doc]])for(const type of ['pointerdown','pointerup','mousedown','mouseup','click'])for(const capture of [true,false]){
    target.addEventListener(type,e=>{if(trace.events.length<40)trace.events.push({label,type,capture,defaultPrevented:e.defaultPrevented,isTrusted:e.isTrusted,target:describe(e.target),x:e.clientX,y:e.clientY});},{capture,passive:true});
   }
   window.__qrNavigationTrace={trace,snap};
  });
  const originalBoundPreview=await page.locator('#preview').getAttribute('src');
  const qrProblem=qrWebFrame.locator('#problem[data-preview-active="true"]');
  try{
   await qrWebFrame.locator('#start a').click();
   console.log('QR preview exact-click trace',JSON.stringify(await page.evaluate(()=>({...window.__qrNavigationTrace.trace,after:window.__qrNavigationTrace.snap()}))));
   await qrProblem.waitFor();
   assert.equal(await page.locator('#preview').getAttribute('src'),originalBoundPreview,'deferred field commit must preserve exact imported preview');
   assert.equal(await page.locator('#qr-website-binding').isHidden(),false,'deferred unchanged commit must preserve source binding');
   assert.equal(await qrProblem.evaluate(el=>{const r=el.getBoundingClientRect();return r.top<innerHeight&&r.bottom>0;}),true,'first QR funnel stage must actually be visible');
  }catch(e){
   console.log('QR preview failure trace',JSON.stringify(await page.evaluate(()=>({...window.__qrNavigationTrace.trace,failed:window.__qrNavigationTrace.snap()}))));
   throw e;
  }
  await qrWebFrame.locator('#problem').getByRole('link',{name:'Weiter'}).click();await qrWebFrame.locator('#loesung[data-preview-active="true"]').waitFor();
  await qrWebFrame.locator('#loesung').getByRole('link',{name:'Weiter'}).click();await qrWebFrame.locator('#vorteile[data-preview-active="true"]').waitFor();
  await qrWebFrame.locator('#vorteile').getByRole('link',{name:'Weiter'}).click();await qrWebFrame.locator('#angebot[data-preview-active="true"]').waitFor();
  const boundHtmlDownload=page.waitForEvent('download');await page.locator('#download-html').click();const boundHtml=await readFile(await(await boundHtmlDownload).path(),'utf8');
  assert.ok(boundHtml.includes('name="mos-qr-source-sha256" content="'+qrWebPacket.source_sha256+'"'));assert.ok(boundHtml.includes('name="mos-qr-transfer-sha256" content="'+qrWebPacket.integrity_sha256+'"'));
  assert.doesNotMatch(boundHtml,/example\.invalid|<form\b|<script\b/);assert.match(boundHtml,/Preis und Leistungsumfang nach Abstimmung/);
  const resultingProject=page.waitForEvent('download');await page.locator('#download-project').click();const resulting=JSON.parse(await readFile(await(await resultingProject).path(),'utf8'));assert.equal(resulting.version,1);assert.deepEqual(resulting.page,qrWebPacket.page);
  // Keep the exact QR HTML binding while explicitly reviewing a separate target group.
  assert.equal(await page.locator('#qr-funnel-review').isVisible(),true);assert.equal(await page.locator('#page-form [name=audience]').inputValue(),'');
  await page.locator('#funnel-minors').selectOption('no');await page.locator('#qr-funnel-audience').fill('Lagerleitung');
  assert.equal(await page.locator('#download-funnel-brief').isDisabled(),true);
  await page.locator('#qr-funnel-reviewed').check();assert.equal(await page.locator('#download-funnel-brief').isEnabled(),true);
  assert.equal(await page.locator('#preview').getAttribute('src'),originalBoundPreview);assert.equal(await page.locator('#qr-website-binding').isHidden(),false);
  const localBriefDownload=page.waitForEvent('download');await page.locator('#download-funnel-brief').click();const localBrief=JSON.parse(await readFile(await(await localBriefDownload).path(),'utf8'));
  assert.equal(localBrief.kind,'mos.customer.funnel.preview_input');assert.equal(localBrief.input.audience,'Lagerleitung');assert.equal(localBrief.input.minorsInvolved,false);assert.equal(localBrief.executionAuthorized,false);
  const receiptDownload=page.waitForEvent('download');await page.locator('#download-qr-funnel-review').click();const receiptFile=await receiptDownload,receipt=JSON.parse(await readFile(await receiptFile.path(),'utf8'));
  assert.equal(receiptFile.suggestedFilename(),'qr-funnel-quellnachweis.json');assert.deepEqual(receipt.native_preview_input,localBrief);
  assert.equal(receipt.source_project_sha256,qrWebPacket.source_sha256);assert.equal(receipt.source_transfer_sha256,qrWebPacket.integrity_sha256);assert.equal(receipt.source_idea_sha256,qrWebPacket.idea_sha256);
  const {integrity_sha256:receiptHash,...receiptBody}=receipt;assert.equal(receiptHash,'sha256:'+createHash('sha256').update(JSON.stringify(receiptBody)).digest('hex'));
  assert.equal(receipt.native_preview_input_sha256,'sha256:'+createHash('sha256').update(JSON.stringify(localBrief)).digest('hex'));assert.doesNotMatch(JSON.stringify(receipt),/https?:\/\/|example\.invalid/);
  assert.equal(receipt.execution_authorized,false);assert.equal(receipt.external_effect,false);assert.equal(receipt.review_acknowledged,true);
  // One customer-readable offline dossier from the same exact reviewed source.
  assert.equal(await page.locator('#download-qr-funnel-dossier').isEnabled(),true);
  const qrDossierPromise=page.waitForEvent('download');await page.locator('#download-qr-funnel-dossier').click();
  const qrDossierFile=await qrDossierPromise,qrDossierHtml=await readFile(await qrDossierFile.path(),'utf8');
  assert.equal(qrDossierFile.suggestedFilename(),'qr-kundenkonzept.html');assert.doesNotMatch(qrDossierHtml,/example\.invalid|https?:\/\//);
  const qrDossier=await context.newPage(),qrDossierRequests=[];
  qrDossier.on('pageerror',e=>errors.push(e.message));qrDossier.on('request',r=>{if(/^https?:/.test(r.url()))qrDossierRequests.push(r.url());});
  await qrDossier.setContent(qrDossierHtml);await qrDossier.getByRole('heading',{name:'Musterlager Nord · Rampen-Anmeldung'}).waitFor();
  assert.equal(await qrDossier.locator('iframe').count(),1);assert.equal(await qrDossier.locator('form').count(),0);
  assert.equal(await qrDossier.locator('iframe').getAttribute('sandbox'),'');assert.equal(await qrDossier.locator('input[type=checkbox]').count(),4);
  const qrDossierPreview=await qrDossier.locator('iframe').getAttribute('srcdoc');
  assert.equal(qrDossierPreview,boundHtml.replace(/href="(#(?:start|problem|loesung|vorteile|angebot|transformation))"/g,'href="about:srcdoc$1"'));
  for(const hash of [receipt.source_project_sha256,receipt.source_transfer_sha256,receipt.native_preview_input_sha256,receipt.integrity_sha256,'sha256:'+createHash('sha256').update(boundHtml).digest('hex'),'sha256:'+createHash('sha256').update(qrDossierPreview).digest('hex')])assert.ok(qrDossierHtml.includes(hash));
  const qrCustomerFrame=qrDossier.frameLocator('iframe');await qrCustomerFrame.getByRole('heading',{name:'Rampen-Anmeldung vorbereiten',exact:true}).waitFor();
  await qrCustomerFrame.locator('#start a').click();await qrCustomerFrame.locator('#problem:target').waitFor();
  await qrCustomerFrame.locator('#problem').getByRole('link',{name:'Weiter'}).click();await qrCustomerFrame.locator('#loesung:target').waitFor();
  await qrCustomerFrame.locator('#loesung').getByRole('link',{name:'Weiter'}).click();await qrCustomerFrame.locator('#vorteile:target').waitFor();
  await qrCustomerFrame.locator('#vorteile').getByRole('link',{name:'Weiter'}).click();await qrCustomerFrame.locator('#angebot:target').waitFor();
  await qrDossier.getByLabel('Ausgangslage und tatsächlichen Bedarf bestätigen.').check();
  assert.ok(await qrDossier.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'QR dossier overflow');
  const qrPdf=await qrDossier.pdf({preferCSSPageSize:true,printBackground:true});
  const qrPages=(qrPdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length;
  if(qrPages!==1){
   // Report actual computed print geometry for diagnosis without changing the
   // PDF, hiding proof/content or relaxing the one-page contract.
   await qrDossier.emulateMedia({media:'print'});
   console.log('QR A4 print geometry',JSON.stringify(await qrDossier.evaluate(()=>({viewport:{w:innerWidth,h:innerHeight},documentHeight:document.documentElement.scrollHeight,blocks:[...document.querySelectorAll('main>*,.check-grid,.grid,footer .hash')].map(e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return {tag:e.tagName,class:e.className,y:r.y,h:r.height,w:r.width,display:c.display,font:c.fontSize,line:c.lineHeight,marginTop:c.marginTop,marginBottom:c.marginBottom,breakInside:c.breakInside}})}))));
  }
  assert.equal(qrPages,1,'QR customer discussion overview should fit A4 one page');
  assert.deepEqual(qrDossierRequests,[]);await qrDossier.close();
  await page.locator('#qr-funnel-audience').fill('test@example.invalid');await page.locator('#qr-funnel-reviewed').check();assert.equal(await page.locator('#download-funnel-brief').isDisabled(),true);
  await page.locator('#qr-funnel-audience').fill('Lagerleitung');await page.locator('#qr-funnel-reviewed').check();
  await page.evaluate(()=>{delete window.releaseQrWeb;const original=crypto.subtle.digest.bind(crypto.subtle);crypto.subtle.digest=(...args)=>new Promise(resolve=>{window.releaseQrWeb=async()=>{crypto.subtle.digest=original;resolve(await original(...args));};});});
  const staleReceipts=[],trackReceipt=d=>staleReceipts.push(d);page.on('download',trackReceipt);
  await page.locator('#download-qr-funnel-review').click();await page.waitForFunction(()=>typeof window.releaseQrWeb==='function');
  await page.locator('#funnel-minors').selectOption('yes');assert.equal(await page.locator('#qr-funnel-reviewed').isChecked(),false);
  await page.evaluate(async()=>{await window.releaseQrWeb();await new Promise(r=>setTimeout(r,70));});
  assert.equal(staleReceipts.length,0);page.off('download',trackReceipt);
  assert.equal(await page.locator('#download-qr-funnel-review').isDisabled(),true);assert.equal(await page.locator('#download-qr-funnel-dossier').isDisabled(),true);assert.equal(await page.locator('#preview').getAttribute('src'),originalBoundPreview);
  await page.locator('#funnel-minors').selectOption('no');await page.locator('#qr-funnel-reviewed').check();
  await page.evaluate(()=>{delete window.releaseQrWeb;const original=crypto.subtle.digest.bind(crypto.subtle);crypto.subtle.digest=(...args)=>new Promise(resolve=>{window.releaseQrWeb=async()=>{crypto.subtle.digest=original;resolve(await original(...args));};});});
  const staleDossiers=[],trackQrDossier=d=>staleDossiers.push(d);page.on('download',trackQrDossier);await page.locator('#download-qr-funnel-dossier').click();await page.waitForFunction(()=>typeof window.releaseQrWeb==='function');
  await page.locator('#qr-funnel-audience').fill('Andere Zielgruppe');await page.evaluate(async()=>{await window.releaseQrWeb();await new Promise(r=>setTimeout(r,70));});
  assert.equal(staleDossiers.length,0);page.off('download',trackQrDossier);assert.equal(await page.locator('#download-qr-funnel-dossier').isDisabled(),true);
  await page.locator('#page-form [name=headline]').fill('Bearbeiteter Entwurf');assert.equal(await page.locator('#qr-website-binding').isHidden(),true);
  assert.equal(await page.locator('#qr-funnel-review').isHidden(),true);assert.equal(await page.locator('#download-qr-funnel-review').isDisabled(),true);assert.equal(await page.locator('#download-qr-funnel-dossier').isHidden(),true);
  assert.equal(await page.locator('#preview').getAttribute('inert'),'');assert.equal(await page.locator('#preview').getAttribute('data-preview-ready'),null);assert.equal(await page.locator('#preview').getAttribute('aria-busy'),'true');
  await page.getByRole('button',{name:'HTML-Entwurf erzeugen'}).click();await qrWebFrame.getByRole('heading',{name:'Bearbeiteter Entwurf'}).waitFor();
  const changedHtmlDownload=page.waitForEvent('download');await page.locator('#download-html').click();const changedHtml=await readFile(await(await changedHtmlDownload).path(),'utf8');assert.doesNotMatch(changedHtml,/mos-qr-source-sha256|mos-qr-transfer-sha256/);
  // Change-only updates must invalidate a genuine raw field difference. An
  // unchanged change event is the only one that may preserve a rendered snapshot.
  await page.locator('#page-form [name=theme]').evaluate(el=>{el.value=el.value==='light'?'forest':'light';el.dispatchEvent(new Event('change',{bubbles:true}));});
  assert.equal(await page.locator('#preview').getAttribute('data-preview-ready'),null);assert.equal(await page.locator('#download-html').isDisabled(),true);
  assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
  console.log('QR project to actual editable website funnel PASS',viewport.width,'px: tamper, decline, stale editor, exact source-bound local HTML, four-step navigation and binding revoked after edit');

  // A saved local program may navigate without beforeunload. Do not leave a
  // once-listener around to accidentally accept the next destructive confirmation.
  const gotoAfterLocalWork=async path=>{
   let unexpectedDialog=null,pending=Promise.resolve();
   const listener=d=>{pending=(async()=>{if(d.type()!=='beforeunload'){unexpectedDialog=d.type();await d.dismiss();return;}await d.accept();})();};
   page.on('dialog',listener);
   try{await page.goto(origin+path);await pending;}finally{page.off('dialog',listener);}
   assert.equal(unexpectedDialog,null,'Unexpected dialog during program navigation');
  };
  const result=async(id,re)=>{await page.waitForFunction(({id,source})=>new RegExp(source).test(document.getElementById(id).textContent),{id,source:re.source});};
  // Test the same menu module used inside the public Jarvis assistant, without a model or network.
  await page.route(origin+'/jarvis-fixture/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html lang="de"><meta name="viewport" content="width=device-width,initial-scale=1"><body><div data-site-command></div><script type="module" src="/visitor-ai/menu-fixture.mjs"></script></body></html>'}));
  await page.route(origin+'/visitor-ai/menu-fixture.mjs',r=>r.fulfill({contentType:'text/javascript',body:"import {mountSiteCommands} from './site-command.mjs';mountSiteCommands(document,new URL('/',location.href));"}));
  for(const name of ['site-command.mjs','direct-tools.mjs','direct-website.mjs','direct-crm.mjs','direct-automation.mjs'])await page.route(origin+'/visitor-ai/'+name,async r=>r.fulfill({contentType:'text/javascript',body:await readFile(new URL('../visitor-ai/'+name,import.meta.url))}));
  await page.goto(origin+'/jarvis-fixture/');
  const menu=page.getByLabel('Jarvis Funktionsauswahl',{exact:true});
  await menu.selectOption('margin');
  const calc=page.getByRole('region',{name:'Jarvis direkte Programmausführung'});
  await calc.getByLabel('Stückzahl',{exact:true}).fill('100');
  await calc.getByRole('button',{name:'Jetzt berechnen',exact:true}).click();
  await calc.getByText('Ergebnis vor Steuern: 3.500,00',{exact:false}).waitFor();
  await menu.selectOption('builder');
  const website=page.getByRole('region',{name:'Jarvis Webseitenproduktion'});
  await website.getByRole('button',{name:'Beispielangaben übernehmen',exact:true}).click();
  await website.getByLabel('Markenname',{exact:true}).fill('Browsertest Betrieb');
  await website.getByLabel('Überschrift',{exact:true}).fill('Individueller Webseitenentwurf');
  await website.getByLabel('Layout',{exact:true}).selectOption('cinematic-barber');
  await website.getByRole('button',{name:'Webseitenentwurf erstellen',exact:true}).click();
  const [jarvisHtml]=await Promise.all([page.waitForEvent('download'),website.getByRole('button',{name:'HTML herunterladen',exact:true}).click()]);
  const jarvisHtmlText=await readFile(await jarvisHtml.path(),'utf8');
  assert.match(jarvisHtmlText,/Individueller Webseitenentwurf/);assert.doesNotMatch(jarvisHtmlText,/<script\\b|<form\\b/i);
  const [jarvisProject]=await Promise.all([page.waitForEvent('download'),website.getByRole('button',{name:'Projektdatei herunterladen',exact:true}).click()]);
  const jarvisJson=JSON.parse(await readFile(await jarvisProject.path(),'utf8'));
  assert.equal(jarvisJson.page.brand,'Browsertest Betrieb');assert.equal(jarvisJson.page.layout,'cinematic-barber');
  await website.getByLabel('Überschrift',{exact:true}).fill('Neue Angaben');
  assert.equal(await website.getByRole('button',{name:'HTML herunterladen',exact:true}).isVisible(),false);
  const jarvisFactory=website.getByRole('region',{name:'Jarvis Website und Angebot'});
  await jarvisFactory.getByLabel('Zielgruppe für Angebot',{exact:true}).fill('Testkunden');
  await jarvisFactory.getByLabel('Branche für Angebot',{exact:true}).selectOption('fashion');
  await jarvisFactory.getByRole('button',{name:'Website-Paket und Angebot erstellen',exact:true}).click();
  await jarvisFactory.getByText('Drei Designs und Angebotsentwurf erstellt.',{exact:false}).waitFor();
  const [jarvisPackage]=await Promise.all([page.waitForEvent('download'),jarvisFactory.getByRole('button',{name:'Produktionspaket herunterladen',exact:true}).click()]);
  const productionPackage=JSON.parse(await readFile(await jarvisPackage.path(),'utf8'));
  assert.equal(productionPackage.artifacts.length,3);assert.equal(productionPackage.brief.brand,'Browsertest Betrieb');assert.equal(productionPackage.executionAuthorized,false);
  await jarvisFactory.getByLabel('Zielgruppe für Angebot',{exact:true}).fill('Andere Testkunden');
  assert.equal(await jarvisFactory.getByRole('button',{name:'Produktionspaket herunterladen',exact:true}).isDisabled(),true);
  await menu.selectOption('crm');
  const jarvisCrm=page.getByRole('region',{name:'Jarvis CRM und Angebotsproduktion'});
  await jarvisCrm.getByRole('button',{name:'Synthetische Beispiele laden',exact:true}).click();
  await jarvisCrm.getByText('Vorgänge: 3 · Offen: 2',{exact:false}).waitFor();
  await jarvisCrm.getByRole('button',{name:'Bearbeiten CRM-001',exact:true}).click();
  await jarvisCrm.getByLabel('Vertriebsphase',{exact:true}).selectOption('won');
  await jarvisCrm.getByRole('button',{name:'Änderung speichern',exact:true}).click();
  await jarvisCrm.getByText('Vorgänge: 3 · Offen: 1',{exact:false}).waitFor();
  const [jarvisOffer]=await Promise.all([page.waitForEvent('download'),jarvisCrm.getByRole('button',{name:'Angebotsentwurf CRM-001',exact:true}).click()]);
  assert.match(await readFile(await jarvisOffer.path(),'utf8'),/Unverbindlicher Angebotsentwurf/);
  const [jarvisCrmBackup]=await Promise.all([page.waitForEvent('download'),jarvisCrm.getByRole('button',{name:'CRM-Sicherung herunterladen',exact:true}).click()]);
  assert.equal(JSON.parse(await readFile(await jarvisCrmBackup.path(),'utf8')).records[0].stage,'won');
  await menu.selectOption('margin');await menu.selectOption('crm');
  await jarvisCrm.getByText('Vorgänge: 3 · Offen: 1',{exact:false}).waitFor();
  await menu.selectOption('automation');
  const jarvisFlow=page.getByRole('region',{name:'Jarvis Automatisierungssteuerung'});
  await jarvisFlow.getByRole('button',{name:'Workflow prüfen und starten',exact:true}).click();
  await jarvisFlow.getByText('Freigabe erforderlich. Nur lokale Ausführung.',{exact:true}).waitFor();
  assert.equal(await jarvisFlow.getByRole('button',{name:'Ergebnisbericht herunterladen',exact:true}).isDisabled(),true);
  page.once('dialog',d=>d.accept());
  await jarvisFlow.getByRole('button',{name:'Offenen Schritt freigeben',exact:true}).click();
  await jarvisFlow.getByText('Abgeschlossen. Nur lokale Ausführung.',{exact:true}).waitFor();
  const [jarvisFlowReport]=await Promise.all([page.waitForEvent('download'),jarvisFlow.getByRole('button',{name:'Ergebnisbericht herunterladen',exact:true}).click()]);
  const jarvisFlowProof=JSON.parse(await readFile(await jarvisFlowReport.path(),'utf8'));
  assert.equal(jarvisFlowProof.status,'completed');assert.equal(jarvisFlowProof.results.at(-1).output.externalExecution,false);
  const editor=jarvisFlow.getByLabel('Jarvis Workflow JSON',{exact:true});
  const flowDraft=JSON.parse(await editor.inputValue());flowDraft.steps[1].input.value=31;
  await editor.fill(JSON.stringify(flowDraft));
  assert.equal(await jarvisFlow.getByRole('button',{name:'Ergebnisbericht herunterladen',exact:true}).isDisabled(),true);
  await jarvisFlow.getByRole('button',{name:'Workflow prüfen und starten',exact:true}).click();
  await jarvisFlow.getByText('Bedingung nicht erfüllt – gestoppt. Nur lokale Ausführung.',{exact:true}).waitFor();
  assert.equal(await jarvisFlow.getByRole('button',{name:'Offenen Schritt freigeben',exact:true}).isVisible(),false);
  await menu.selectOption('native');
  assert.equal(await website.isVisible(),false);
  console.log('V132 Jarvis menu browser fixture PASS: custom calculator, real website/project downloads, invalidation and gated native selection.');
  await page.goto(origin+'/programs/');
  await result('ramp-result',/Wartezeit: 15 min/);await result('margin-result',/Ergebnis vor Steuern: 60,00/);await result('roi-result',/0,79 Monate/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.locator('#ramp [name=start]').fill('2026-12-15T08:00');
  await result('ramp-result',/Eingaben geändert/);await page.locator('#ramp button').click();await result('ramp-result',/Eingaben ungültig/);
  await page.locator('#ramp [name=start]').fill('2026-12-15T08:40');await page.locator('#ramp button').click();await result('ramp-result',/Wartezeit: 30 min/);
  await page.locator('#margin [name=units]').fill('0');await page.locator('#margin button').click();await result('margin-result',/Ergebnis vor Steuern: -800,00/);
  await page.locator('#roi [name=monthlyCostCents]').fill('1000');await page.locator('#roi button').click();await result('roi-result',/nicht erreichbar/);
  await page.reload();await result('ramp-result',/Wartezeit: 15 min/);
  await page.getByRole('link',{name:'Lieferverwaltung öffnen',exact:false}).click();
  await page.getByRole('button',{name:'Drei Beispieldaten laden'}).click();
  await result('register-kpis',/Lieferungen: 3/);
  assert.equal(await page.locator('#delivery-rows tr').count(),3);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.locator('#day-filter').fill('2026-12-15');await result('register-kpis',/Lieferungen: 2/);
  await page.locator('#status-filter').selectOption('late');await result('register-kpis',/Lieferungen: 1/);
  await page.getByRole('button',{name:'Bearbeiten DEMO-001',exact:true}).click();
  await page.locator('#delivery-form [name=start]').fill('2026-12-15T08:40');
  await page.getByRole('button',{name:'Änderung speichern',exact:true}).click();
  await result('register-kpis',/Ø Wartezeit: 30 min/);
  await page.locator('#status-filter').selectOption('all');await page.locator('#day-filter').fill('');
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#export-all').click()]);
  assert.equal(download.suggestedFilename(),'rampencontrol-alle.csv');
  const csv=await readFile(await download.path(),'utf8');assert.match(csv,/DEMO-001;.*;10;30;20/);
  await page.locator('#import-csv').setInputFiles({name:'invalid.csv',mimeType:'text/csv',buffer:Buffer.from('invalid')});
  await result('register-status',/CSV nicht übernommen/);assert.equal(await page.locator('#delivery-rows tr').count(),3);
  page.once('dialog',d=>d.accept());
  await page.locator('#import-csv').setInputFiles({name:'roundtrip.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
  await result('register-status',/3 Lieferungen importiert/);
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Entfernen DEMO-003',exact:true}).click();
  await result('register-kpis',/Lieferungen: 2/);
  for(const [name,value] of Object.entries({id:'BROWSER-NEW',planned:'2026-12-15T10:00',arrival:'2026-12-15T10:10',start:'2026-12-15T10:20',end:'2026-12-15T10:30'}))await page.locator('#delivery-form [name='+name+']').fill(value);
  await page.getByRole('button',{name:'Lieferung hinzufügen',exact:true}).click();
  await result('register-kpis',/Lieferungen: 3/);
  await page.getByRole('button',{name:'Bearbeiten BROWSER-NEW',exact:true}).waitFor();
  const [handoverFile]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Übergabeentwurf BROWSER-NEW',exact:true}).click()]);
  assert.equal(handoverFile.suggestedFilename(),'rampen-uebergabe.json');
  const handoverRaw=await readFile(await handoverFile.path(),'utf8');
  assert.equal(JSON.parse(handoverRaw).row.id,'BROWSER-NEW');
  assert.equal(JSON.parse(handoverRaw).kind,'mos-ramp-handover-draft');
  await gotoAfterLocalWork('/programs/logistics-workbench.html');
  await page.getByRole('button',{name:'Beispiele laden',exact:true}).click();
  await result('workbench-kpis',/Schicht: 2 Einträge · 1 offen · 1 dringend offen/);
  await result('workbench-kpis',/2 beschädigte Stücke · 2 Fehlmenge · 1 Mehrmenge/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.getByRole('button',{name:'Bearbeiten S-001',exact:true}).click();
  await page.locator('#shift-form [name=state]').selectOption('done');
  await page.locator('#shift-save').click();await result('workbench-kpis',/Schicht: 2 Einträge · 0 offen/);
  await page.locator('#shift-filter').selectOption('pending');
  assert.equal(await page.locator('#shift-rows tr').count(),0);
  await page.locator('#shift-filter').selectOption('all');
  await page.getByRole('button',{name:'Bearbeiten R-001',exact:true}).click();
  await page.locator('#returns-form [name=damaged]').fill('9');
  await page.locator('#returns-save').click();await result('workbench-status',/Eingaben, Menge/);
  await page.locator('#returns-form [name=damaged]').fill('1');
  await page.locator('#returns-save').click();await result('workbench-kpis',/1 beschädigte Stücke/);
  const [backup]=await Promise.all([page.waitForEvent('download'),page.locator('#export-backup').click()]);
  const raw=await readFile(await backup.path(),'utf8');assert.equal(JSON.parse(raw).returns[0].damaged,1);
  const [report]=await Promise.all([page.waitForEvent('download'),page.locator('#export-report').click()]);
  assert.match(await readFile(await report.path(),'utf8'),/Fehlmenge: 2/);
  await page.locator('#import-backup').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{}')});
  await result('workbench-status',/Sicherung ungültig/);assert.equal(await page.locator('#returns-rows tr').count(),2);
  page.once('dialog',d=>d.accept());await page.locator('#import-backup').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(raw)});
  await result('workbench-status',/Sicherung geprüft und übernommen/);
  for(const [name,value] of Object.entries({id:'BROWSER-RET',sku:'ART-300',expected:'5',received:'4',damaged:'0'}))await page.locator('#returns-form [name='+name+']').fill(value);
  await page.locator('#returns-save').click();await result('workbench-kpis',/Retouren: 3 Vorgänge/);
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Entfernen BROWSER-RET',exact:true}).click();
  await result('workbench-kpis',/Retouren: 2 Vorgänge/);
  // A real locally entered row transfers in memory via a dedicated file, not by URL.
  const importRamp=page.locator('#import-ramp-handover');
  const handoverInput={name:'handover.json',mimeType:'application/json',buffer:Buffer.from(handoverRaw)};
  await page.locator('#shift-form [name=note]').fill('Noch ungespeichert');
  await importRamp.setInputFiles(handoverInput);
  await result('workbench-status',/Nicht übernommen/);
  assert.equal(await page.locator('#shift-form [name=note]').inputValue(),'Noch ungespeichert');
  await page.locator('#shift-cancel').click();
  await importRamp.setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{}')});
  await result('workbench-status',/Rampenentwurf ungültig/);
  assert.equal(await page.locator('#shift-rows tr').count(),2);
  await importRamp.setInputFiles(handoverInput);
  await result('workbench-status',/Noch nicht gespeichert/);
  assert.equal(await page.locator('#shift-form [name=id]').inputValue(),'BROWSER-NEW');
  assert.equal(await page.locator('#shift-form [name=id]').getAttribute('readonly'),'');
  assert.equal(await page.locator('#shift-rows tr').count(),2);
  await page.locator('#shift-form [name=shift]').selectOption('late');
  await page.locator('#shift-save').click();
  await result('workbench-kpis',/Schicht: 3 Einträge/);
  assert.match(await page.getByRole('row').filter({hasText:'BROWSER-NEW'}).innerText(),/Spät.*Wartezeit 10 Min/s);
  await importRamp.setInputFiles(handoverInput);
  await result('workbench-status',/bereits vorhanden/);
  assert.equal(await page.locator('#shift-rows tr').count(),3);
  assert.equal(await page.locator('#returns-rows tr').count(),2);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  console.log('RampenControl → review-only local handover file → separate save PASS',viewport.width,'px: custom row, unsaved input preserved, malformed/duplicate blocked, previous rows preserved.');
  await gotoAfterLocalWork('/programs/website-builder.html');
  await result('builder-status',/HTML-Entwurf erstellt/);
  // Real browser acceptance for the one-brief factory on both viewports.
  const brief={brand:'Test Atelier',audience:'Testkunden',service:'Individuelle Modeberatung',problem:'Auswahl ist aufwendig.',benefits:'Beratung vorbereiten\nVarianten vergleichen\nAuswahl eingrenzen',price:'1490'};
  for(const [name,value] of Object.entries(brief))await page.locator('#factory-form [name='+name+']').fill(value);
  await page.locator('#factory-sector').selectOption('fashion');
  await page.locator('#factory-form button[type=submit]').click();
  await result('factory-status',/Drei lokale Entwürfe/);
  assert.equal(await page.locator('#factory-variant option').count(),3);
  const [offerDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#factory-offer').click()]);
  assert.match(await readFile(await offerDownload.path(),'utf8'),/Test Atelier/);
  const [packageDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#factory-package').click()]);
  const production=JSON.parse(await readFile(await packageDownload.path(),'utf8'));
  assert.equal(production.artifacts.length,3);assert.equal(production.executionAuthorized,false);assert.equal(production.effects.sent,false);

  // Export one actual offline dossier from the exact selected package. The three
  // srcdoc documents are the real factory artifacts with only fragment-local adaptation.
  await page.locator('#factory-variant').selectOption('funnel');
  const currentPackage=page.waitForEvent('download');await page.locator('#factory-package').click();
  const currentPackageRaw=await readFile(await(await currentPackage).path(),'utf8'),currentProduction=JSON.parse(currentPackageRaw);
  const dossierDownload=page.waitForEvent('download');await page.locator('#factory-dossier').click();
  const dossierFile=await dossierDownload,dossierHtml=await readFile(await dossierFile.path(),'utf8');
  assert.equal(dossierFile.suggestedFilename(),'website-kundenkonzept.html');
  assert.match(dossierHtml,/Website-Konzept für Test Atelier/);assert.match(dossierHtml,/1490 EUR/);assert.match(dossierHtml,/Keine Auswahl wird übertragen/);
  assert.ok(dossierHtml.includes('sha256:'+createHash('sha256').update(currentPackageRaw).digest('hex')));
  const dossierPage=await context.newPage();dossierPage.on('pageerror',e=>errors.push(e.message));await dossierPage.setContent(dossierHtml);
  await dossierPage.getByRole('heading',{name:'Website-Konzept für Test Atelier'}).waitFor();
  assert.equal(await dossierPage.locator('iframe').count(),3);assert.equal(await dossierPage.locator('form').count(),0);
  assert.equal(await dossierPage.getByRole('radio',{name:'Funnel – geführter Kundenweg'}).isChecked(),true);
  assert.equal(await dossierPage.locator('#design-funnel').getAttribute('open'),'');
  for(const a of currentProduction.artifacts){
   const el=dossierPage.locator('#design-'+a.id+' iframe');assert.equal(await el.getAttribute('sandbox'),'');
   const preview=await el.getAttribute('srcdoc');assert.equal(preview,a.html.replace(/href="(#(?:start|problem|loesung|vorteile|angebot|transformation))"/g,'href="about:srcdoc$1"'));
   assert.ok(dossierHtml.includes('sha256:'+createHash('sha256').update(a.html).digest('hex')));
   assert.ok(dossierHtml.includes('sha256:'+createHash('sha256').update(preview).digest('hex')));
  }
  const dossierFunnel=dossierPage.frameLocator('#design-funnel iframe');
  await dossierFunnel.getByRole('heading',{name:'Individuelle Modeberatung',exact:true}).waitFor();
  await dossierFunnel.locator('#start a').click();
  await dossierFunnel.locator('#problem:target').waitFor();
  await dossierFunnel.locator('#problem').getByRole('link',{name:'Weiter'}).click();await dossierFunnel.locator('#loesung:target').waitFor();
  await dossierFunnel.locator('#loesung').getByRole('link',{name:'Weiter'}).click();await dossierFunnel.locator('#vorteile:target').waitFor();
  await dossierFunnel.locator('#vorteile').getByRole('link',{name:'Weiter'}).click();await dossierFunnel.locator('#angebot:target').waitFor();
  await dossierPage.locator('#design-cinematic summary').click();const dossierCinematic=dossierPage.frameLocator('#design-cinematic iframe');
  await dossierCinematic.locator('.fashion-collection').waitFor();await dossierCinematic.getByLabel('Ansicht B').check();
  await dossierCinematic.locator('.art-b').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished.catch(()=>{}))));
  assert.equal(await dossierCinematic.locator('.art-b').evaluate(el=>getComputedStyle(el).opacity),'1');
  await dossierPage.locator('#design-editorial summary').click();const dossierEditorial=dossierPage.frameLocator('#design-editorial iframe');
  await dossierEditorial.getByRole('heading',{name:'Individuelle Modeberatung',exact:true}).waitFor();
  await dossierEditorial.locator('#start a').click();await dossierEditorial.locator('#angebot:target').waitFor();
  await dossierPage.getByRole('radio',{name:'Editorial – klare Leistungsseite'}).check();
  assert.equal(await dossierPage.getByRole('radio',{name:'Editorial – klare Leistungsseite'}).isChecked(),true);
  assert.ok(await dossierPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'offline dossier overflows viewport');
  await dossierPage.close();
  // Selection or brief change during asynchronous exact hashing suppresses stale downloads.
  await page.evaluate(()=>{const original=crypto.subtle.digest.bind(crypto.subtle);crypto.subtle.digest=(...args)=>new Promise(resolve=>{window.releaseDossier=async()=>{crypto.subtle.digest=original;resolve(await original(...args));};});});
  const oldDossiers=[],trackDossier=d=>oldDossiers.push(d);page.on('download',trackDossier);
  await page.locator('#factory-dossier').click();await page.waitForFunction(()=>typeof window.releaseDossier==='function');
  await page.locator('#factory-variant').selectOption('editorial');
  await page.evaluate(async()=>{await window.releaseDossier();await new Promise(r=>setTimeout(r,80));});
  assert.equal(oldDossiers.length,0);assert.equal(await page.locator('#factory-dossier').isEnabled(),true);
  await page.evaluate(()=>{delete window.releaseDossier;const original=crypto.subtle.digest.bind(crypto.subtle);crypto.subtle.digest=(...args)=>new Promise(resolve=>{window.releaseDossier=async()=>{crypto.subtle.digest=original;resolve(await original(...args));};});});
  await page.locator('#factory-dossier').click();await page.waitForFunction(()=>typeof window.releaseDossier==='function');
  await page.locator('#factory-form [name=brand]').fill('Geändertes Atelier');
  assert.equal(await page.locator('#factory-dossier').isDisabled(),true);
  await page.evaluate(async()=>{await window.releaseDossier();await new Promise(r=>setTimeout(r,80));});
  assert.equal(oldDossiers.length,0);page.off('download',trackDossier);
  await page.locator('#factory-form [name=brand]').fill('Test Atelier');await page.locator('#factory-form button[type=submit]').click();
  await result('factory-status',/Drei lokale Entwürfe/);
  console.log('Offline three-design dossier PASS',viewport.width,'px: exact package, sandboxed local anchor navigation, scene comparison, local selection, stale export blocked');

  await page.locator('#factory-variant').selectOption('cinematic');
  page.once('dialog',d=>d.accept());await page.locator('#factory-apply').click();
  await result('builder-status',/HTML-Entwurf erstellt/);
  assert.equal(await page.locator('#page-form [name=layout]').inputValue(),'cinematic-fashion');
  assert.equal(await page.locator('#page-form [name=theme]').inputValue(),'light');
  const fashionFrame=page.frameLocator('#preview');
  await fashionFrame.locator('.fashion-collection').waitFor();
  assert.equal(await fashionFrame.locator('.art-a g').count(),5);
  assert.equal(await fashionFrame.locator('.art-b g').count(),5);
  await fashionFrame.getByLabel('Ansicht B').check();
  await fashionFrame.locator('.art-b').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished.catch(()=>{}))));
  assert.equal(await fashionFrame.locator('.art-b').evaluate(el=>getComputedStyle(el).opacity),'1');
  assert.equal(await fashionFrame.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth),true);
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await fashionFrame.locator('.art-b').evaluate(el=>getComputedStyle(el).transitionDuration),'0s');
  await page.emulateMedia({reducedMotion:'no-preference'});
  console.log('Fashion editorial browser PASS',viewport.width,'px: five-piece collection, palette switch, responsive and reduced motion.');
  await page.locator('#factory-form [name=brand]').fill('Geändertes Atelier');
  assert.equal(await page.locator('#factory-offer').isDisabled(),true);assert.equal(await page.locator('#factory-package').isDisabled(),true);assert.equal(await page.locator('#factory-dossier').isDisabled(),true);
  page.once('dialog',d=>d.accept());await page.locator('#load-page-demo').click();
  await result('builder-status',/HTML-Entwurf erstellt/);
  const preview=page.frameLocator('#preview');
  await preview.getByRole('heading',{name:'Wartezeiten sichtbar machen.'}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.locator('#page-form [name=headline]').fill('Testseite für Warenmanagement');
  assert.equal(await page.locator('#download-html').isDisabled(),true);
  await page.locator('#page-form [name=layout]').selectOption('product');
  await page.locator('#page-form [name=theme]').selectOption('forest');
  await page.getByRole('button',{name:'HTML-Entwurf erzeugen'}).click();
  await preview.getByRole('heading',{name:'Testseite für Warenmanagement'}).waitFor();
  await preview.getByRole('heading',{name:'Das Produkt',exact:true}).waitFor();
  await preview.getByRole('link',{name:'Angebot ansehen'}).click();
  await preview.getByRole('heading',{name:'Das Produkt',exact:true}).waitFor();
  assert.equal(await page.locator('#preview').getAttribute('sandbox'),'allow-same-origin');
  const assertPreviewTarget=async id=>{
   const target=preview.locator('#'+id+'[data-preview-active="true"]');
   await target.waitFor({state:'visible',timeout:10000});
   assert.equal(await target.evaluate(el=>{const r=el.getBoundingClientRect();return r.top<innerHeight&&r.bottom>0;}),true);
  };
  await assertPreviewTarget('angebot');
  const [htmlDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#download-html').click()]);
  const htmlText=await readFile(await htmlDownload.path(),'utf8');assert.match(htmlText,/Testseite für Warenmanagement/);assert.doesNotMatch(htmlText,/<script|<form/i);
  const [project]=await Promise.all([page.waitForEvent('download'),page.locator('#download-project').click()]);
  const projectRaw=await readFile(await project.path(),'utf8');assert.equal(JSON.parse(projectRaw).page.theme,'forest');
  await page.locator('#page-form [name=headline]').fill('<script>alert(1)</script>');
  await page.getByRole('button',{name:'HTML-Entwurf erzeugen'}).click();
  await preview.getByRole('heading',{name:'<script>alert(1)</script>',exact:true}).waitFor();
  page.once('dialog',d=>d.accept());await page.locator('#import-project').setInputFiles({name:'project.json',mimeType:'application/json',buffer:Buffer.from(projectRaw)});
  await preview.getByRole('heading',{name:'Testseite für Warenmanagement'}).waitFor();
  await page.locator('#page-form [name=layout]').selectOption('funnel');
  await page.locator('#page-form [name=cta]').fill('Starten');
  await page.getByRole('button',{name:'HTML-Entwurf erzeugen'}).click();
  await preview.getByRole('link',{name:'Starten',exact:true}).waitFor();
  await preview.getByRole('link',{name:'Starten',exact:true}).click();
  await assertPreviewTarget('problem');
  for(const [from,to] of [['problem','loesung'],['loesung','vorteile'],['vorteile','angebot']]){
   await preview.locator('#'+from).getByRole('link',{name:'Weiter',exact:true}).click();
   await assertPreviewTarget(to);
  }
  await preview.locator('#angebot').getByRole('link',{name:'Zurück',exact:true}).click();
  await assertPreviewTarget('vorteile');
  const [funnelDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#download-html').click()]);
  const standalone=await readFile(await funnelDownload.path(),'utf8');assert.match(standalone,/Schritt 4 von 4/);
  const exported=await context.newPage();
  await exported.route(origin+'/exported-funnel.html',r=>r.fulfill({contentType:'text/html',body:standalone}));
  await exported.goto(origin+'/exported-funnel.html');
  await exported.getByRole('link',{name:'Starten',exact:true}).click();
  await exported.waitForURL(url=>url.hash==='#problem');
  for(const [from,to] of [['problem','loesung'],['loesung','vorteile'],['vorteile','angebot']]){
   await exported.locator('#'+from).getByRole('link',{name:'Weiter',exact:true}).click();
   await exported.waitForURL(url=>url.hash==='#'+to);
  }
  await exported.locator('#angebot').getByRole('link',{name:'Zurück',exact:true}).click();
  await exported.waitForURL(url=>url.hash==='#vorteile');
  await exported.close();
  await page.goto(origin+'/programs/automation-studio.html');
  assert.equal(await page.locator('#flow-expert').isHidden(),true);
  assert.equal(await page.locator('#flow-print').isDisabled(),true);
  assert.equal(await page.locator('#flow-goals button').count(),5);
  await page.locator('[data-goal="earnings"]').click();
  assert.equal(await page.locator('#flow-run').isDisabled(),true);
  await page.getByLabel('Verkaufsmenge',{exact:true}).fill('20');
  page.once('dialog',d=>d.accept());await page.locator('#flow-guide-form button[type=submit]').click();
  await page.locator('#flow-run').click();await result('flow-status',/Freigabe erforderlich/);
  assert.match(await page.locator('#flow-results').innerText(),/Ergebnis vor Steuern: 60,00/);
  assert.equal(await page.locator('#flow-results pre').first().isHidden(),true);
  assert.equal(await page.locator('#flow-report').isDisabled(),true);assert.equal(await page.locator('#flow-print').isDisabled(),true);
  page.once('dialog',d=>d.dismiss());await page.locator('#flow-approve').click();assert.equal(await page.locator('#flow-print').isDisabled(),true);
  page.once('dialog',d=>d.accept());await page.locator('#flow-approve').click();await result('flow-status',/Abgeschlossen/);
  const guidedSourceDownload=page.waitForEvent('download');await page.locator('#flow-save').click();const guidedSource=await readFile(await (await guidedSourceDownload).path(),'utf8');
  const guidedDownload=page.waitForEvent('download');await page.locator('#flow-report').click();const guidedRaw=await readFile(await (await guidedDownload).path(),'utf8'),guidedProof=JSON.parse(guidedRaw);
  assert.equal(guidedProof.results[0].output.resultBeforeTaxCents,6000);assert.equal(guidedProof.results.at(-1).output.externalExecution,false);
  const printDownload=page.waitForEvent('download');await page.locator('#flow-print').click();
  const printFile=await printDownload,printHtml=await readFile(await printFile.path(),'utf8');assert.equal(printFile.suggestedFilename(),'workflow-ergebnis.html');
  assert.ok(printHtml.includes('sha256:'+createHash('sha256').update(guidedSource).digest('hex')));
  assert.ok(printHtml.includes('sha256:'+createHash('sha256').update(guidedRaw).digest('hex')));
  assert.match(printHtml,/Ergebnis vor Steuern.*60,00/);assert.doesNotMatch(printHtml,/<script\b|<form\b|<iframe\b/);
  const printPage=await context.newPage();printPage.on('pageerror',e=>errors.push(e.message));await printPage.setContent(printHtml);
  await printPage.getByRole('heading',{name:'Ertrag berechnen'}).waitFor();assert.match(await printPage.locator('header').innerText(),/Keine externe Ausführung/);
  await printPage.emulateMedia({media:'print'});assert.ok(await printPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'print result overflow');await printPage.close();
  // Both source/result hashes are pending. A new guided selection and cancel
  // must invalidate this old completed result rather than download it.
  await page.evaluate(()=>{const original=crypto.subtle.digest.bind(crypto.subtle);window.pendingPrintHashes=[];crypto.subtle.digest=(...args)=>new Promise(resolve=>window.pendingPrintHashes.push(async()=>resolve(await original(...args))));window.releasePrintHashes=async()=>{crypto.subtle.digest=original;for(const release of window.pendingPrintHashes)await release();};});
  const stalePrints=[],trackPrint=d=>stalePrints.push(d);page.on('download',trackPrint);
  await page.locator('#flow-print').click();await page.waitForFunction(()=>window.pendingPrintHashes.length===2);
  await page.locator('[data-goal="delivery"]').click();await page.locator('#flow-guide-cancel').click();
  await page.evaluate(async()=>{await window.releasePrintHashes();await new Promise(r=>setTimeout(r,50));});
  assert.equal(stalePrints.length,0);page.off('download',trackPrint);assert.equal(await page.locator('#flow-print').isDisabled(),true);
  await page.locator('#flow-expert-toggle').click();assert.equal(await page.locator('#flow-expert').isVisible(),true);
  page.once('dialog',d=>d.accept());await page.locator('#flow-demo').click();await result('flow-status',/Beispiel geladen/);
  await page.locator('#flow-run').click();await result('flow-status',/Freigabe erforderlich/);
  assert.equal(await page.locator('#flow-report').isDisabled(),true);
  page.once('dialog',d=>d.accept());await page.locator('#flow-approve').click();await result('flow-status',/Abgeschlossen/);
  const [flowResult]=await Promise.all([page.waitForEvent('download'),page.locator('#flow-report').click()]);
  const proof=JSON.parse(await readFile(await flowResult.path(),'utf8'));assert.equal(proof.status,'completed');assert.equal(proof.results.at(-1).output.externalExecution,false);
  const condition=page.getByRole('textbox',{name:'Eingaben grenze',exact:true});
  await condition.fill(JSON.stringify({source:'lieferung',field:'averageWait',operator:'gte',value:31}));
  assert.equal(await page.locator('#flow-run').isDisabled(),true);assert.equal(await page.locator('#flow-print').isDisabled(),true);
  await condition.locator('xpath=../..').getByRole('button',{name:'Eingaben übernehmen',exact:true}).click();
  await page.locator('#flow-run').click();await result('flow-status',/Bedingung nicht erfüllt/);
  assert.equal(await page.locator('#flow-approve').isVisible(),false);
  assert.equal(await page.locator('#flow-report').isDisabled(),true);assert.equal(await page.locator('#flow-print').isDisabled(),true);
  const [workflowDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#flow-save').click()]);
  const workflowRaw=await readFile(await workflowDownload.path(),'utf8');assert.equal(JSON.parse(workflowRaw).steps[1].input.value,31);
  page.once('dialog',d=>d.accept());await page.locator('#flow-import').setInputFiles({name:'workflow.json',mimeType:'application/json',buffer:Buffer.from(workflowRaw)});
  await result('flow-status',/Workflow importiert/);
  await page.locator('#flow-type').selectOption('margin');await page.locator('#flow-add').click();await result('flow-status',/Schritt hinzugefügt/);
  await page.getByRole('heading',{name:/Deckungsbeitrag · margin-1/}).waitFor();
  const overflow=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,offenders:[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,12).map(e=>({tag:e.tagName,id:e.id,className:e.className,width:Math.round(e.getBoundingClientRect().width)}))}));
  assert.ok(overflow.scrollWidth<=overflow.width,JSON.stringify(overflow));
  await page.goto(origin+'/programs/crm.html');
  await page.locator('#crm-demo').click();await result('crm-kpis',/Vorgänge: 3 · Offen: 2/);
  // The due/filter/transition expectations below are for the fixture's historical reference date, not the current browser day.
  await page.locator('#crm-date').fill('2026-12-15');assert.equal(await page.locator('#crm-date').inputValue(),'2026-12-15');
  await result('crm-kpis',/Fällige Wiedervorlagen: 1/);
  await page.locator('#crm-filter').selectOption('due');
  assert.equal(await page.locator('#crm-rows tr').count(),1);
  await page.locator('#crm-filter').selectOption('all');
  await page.locator('#crm-search').fill('Musterhandel');
  assert.equal(await page.locator('#crm-rows tr').count(),1);
  await page.locator('#crm-search').fill('');
  await page.getByRole('button',{name:'Bearbeiten CRM-001',exact:true}).click();
  await page.locator('#crm-form [name=stage]').selectOption('won');
  await page.locator('#crm-submit').click();await result('crm-kpis',/Fällige Wiedervorlagen: 0/);
  const [offerFile]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Angebotsentwurf CRM-001',exact:true}).click()]);
  const offerText=await readFile(await offerFile.path(),'utf8');assert.match(offerText,/Unverbindlicher Angebotsentwurf/);assert.doesNotMatch(offerText,/Variable Kosten|Deckungsbeitrag/);
  for(const [name,value] of Object.entries({id:'BROWSER-CRM',company:'Musterfirma',service:'Testanalyse',netCents:'100',costCents:'30'}))await page.locator('#crm-form [name='+name+']').fill(value);
  await page.locator('#crm-submit').click();await result('crm-kpis',/Vorgänge: 4/);
  const [crmBackup]=await Promise.all([page.waitForEvent('download'),page.locator('#crm-export').click()]);
  const crmRaw=await readFile(await crmBackup.path(),'utf8');assert.equal(JSON.parse(crmRaw).records.length,4);
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Entfernen BROWSER-CRM',exact:true}).click();
  await result('crm-kpis',/Vorgänge: 3/);
  await page.locator('#crm-import').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{}')});
  await result('crm-status',/Import ungültig/);assert.equal(await page.locator('#crm-rows tr').count(),3);
  page.once('dialog',d=>d.accept());await page.locator('#crm-import').setInputFiles({name:'crm.json',mimeType:'application/json',buffer:Buffer.from(crmRaw)});
  await result('crm-kpis',/Vorgänge: 4/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await gotoAfterLocalWork('/programs/controlling.html');
  await result('control-sources',/0 von 3/);
  assert.equal(await page.locator('#control-export').isDisabled(),true);assert.equal(await page.locator('#control-print').isDisabled(),true);
  await page.locator('#control-demo').click();await result('control-sources',/3 von 3/);
  await result('control-delivery',/Gesamtwartezeit: 115 min/);
  await result('control-logistics',/Offene Schichtaufgaben: 1/);
  await result('control-crm',/Fällige Wiedervorlagen: 1/);

  assert.equal(await page.locator('#control-next li').count(),4);await result('control-next',/1 offene Schichtaufgaben/);
  const managementDownload=page.waitForEvent('download');await page.locator('#control-print').click();
  const managementFile=await managementDownload,managementHtml=await readFile(await managementFile.path(),'utf8');
  assert.equal(managementFile.suggestedFilename(),'controlling-management-uebersicht.html');
  assert.match(managementHtml,/3 von 3 Quellen geladen/);assert.match(managementHtml,/115 min/);assert.match(managementHtml,/66,67/);assert.match(managementHtml,/1\.990,00/);assert.match(managementHtml,/Nächste sinnvolle Prüfungen/);
  assert.match(managementHtml,/Kein bestätigter Umsatz/);assert.doesNotMatch(managementHtml,/Musterlogistik|Musterbetrieb|Pilotumfang klären|<script\b|<form\b/);
  const managementPage=await context.newPage();managementPage.on('pageerror',e=>errors.push(e.message));await managementPage.setContent(managementHtml);
  await managementPage.getByRole('heading',{name:'Management-Übersicht'}).waitFor();assert.equal(await managementPage.locator('ol li').count(),4);
  const managementLayout=async mode=>{
   const layout=await managementPage.evaluate(()=>({viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('main,header,section,dl,dl div,dt,dd,ol,li,footer')].flatMap(e=>{
     const r=e.getBoundingClientRect();return r.right>innerWidth+0.5||r.left< -0.5||e.scrollWidth>e.clientWidth+1?[{tag:e.tagName,text:e.textContent.slice(0,80),left:r.left,right:r.right,scroll:e.scrollWidth,client:e.clientWidth}]:[];
   })}));
   assert.ok(layout.scrollWidth<=layout.viewport,'management '+mode+' overview overflows viewport: '+JSON.stringify(layout));
  };
  await managementLayout('screen');
  await managementPage.emulateMedia({media:'print'});await managementLayout('print');
  const mgmtPdf=await managementPage.pdf({preferCSSPageSize:true,printBackground:true});
  assert.equal((mgmtPdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1,'management overview should fit A4 one page');
  await managementPage.close();
  // Source removal during hashing invalidates the in-flight full report.
  await page.evaluate(()=>{const original=crypto.subtle.digest.bind(crypto.subtle);crypto.subtle.digest=(...args)=>new Promise(resolve=>{window.releaseManagement=async()=>{crypto.subtle.digest=original;resolve(await original(...args));};});});
  const staleMgmt=[],trackMgmt=d=>staleMgmt.push(d);page.on('download',trackMgmt);
  await page.locator('#control-print').click();await page.waitForFunction(()=>typeof window.releaseManagement==='function');
  await page.locator('#clear-crm').click();await result('control-sources',/2 von 3/);
  await page.evaluate(async()=>{await window.releaseManagement();await new Promise(r=>setTimeout(r,50));});assert.equal(staleMgmt.length,0);page.off('download',trackMgmt);
  const partialManagement=page.waitForEvent('download');await page.locator('#control-print').click();
  const partialManagementHtml=await readFile(await(await partialManagement).path(),'utf8');assert.match(partialManagementHtml,/2 von 3 Quellen/);assert.match(partialManagementHtml,/Unbekannt/);assert.match(partialManagementHtml,/1 fehlende Quelle/);assert.doesNotMatch(partialManagementHtml,/1\.990,00/);

  await result('control-crm',/Keine Quelle geladen/);
  await page.locator('#import-crm').setInputFiles({name:'crm.json',mimeType:'application/json',buffer:Buffer.from(crmRaw)});
  await result('control-sources',/3 von 3/);await result('source-crm',/Importiert/);
  await page.locator('#import-crm').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{}')});
  await result('control-status',/Import ungültig/);await result('control-sources',/3 von 3/);
  const [controlFile]=await Promise.all([page.waitForEvent('download'),page.locator('#control-export').click()]);
  const controlProof=JSON.parse(await readFile(await controlFile.path(),'utf8'));
  assert.equal(controlProof.sourceCount,3);assert.equal(controlProof.crm.count,4);
  assert.equal(controlProof.verifiedRevenue,false);assert.equal(controlProof.externalExecution,false);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.goto(origin+'/programs/website-builder.html');
  assert.equal(await page.locator('#cinematic-preset option').count(),12);
  await page.locator('#cinematic-preset').selectOption('renovation');
  page.once('dialog',d=>d.accept());await page.locator('#load-cinematic').click();
  await result('builder-status',/HTML-Entwurf erstellt/);
  const sceneFrame=page.frameLocator('#preview');
  await sceneFrame.getByRole('heading',{name:'Gleiche Adresse. Neue Möglichkeiten.'}).waitFor();
  await sceneFrame.getByLabel('Ansicht B').check();
  await sceneFrame.locator('.art-b').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished.catch(()=>{}))));
  assert.equal(await sceneFrame.locator('.art-b').evaluate(el=>getComputedStyle(el).opacity),'1');
  await sceneFrame.getByLabel('Ansicht A').check();
  assert.equal(await sceneFrame.getByLabel('Ansicht A').isChecked(),true);
  assert.equal(await sceneFrame.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth),true);
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await sceneFrame.locator('.art-a').evaluate(el=>getComputedStyle(el).transitionDuration),'0s');
  await page.emulateMedia({reducedMotion:'no-preference'});
  const [cinematicDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#download-html').click()]);
  assert.match(await readFile(await cinematicDownload.path(),'utf8'),/ILLUSTRATIVE DESIGNVORSCHAU/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  console.log('V121 cinematic browser PASS',viewport.width,'px: presets, radio comparison, motion preferences, export and no external traffic.');
  await page.locator('#cinematic-preset').selectOption('barber');
  page.once('dialog',d=>d.accept());await page.locator('#load-cinematic').click();
  await sceneFrame.locator('.barber-master').waitFor();
  await sceneFrame.getByText('Individueller Designentwurf · Fotos im Editor ergänzen',{exact:true}).waitFor();
  await sceneFrame.locator('.bm-empty').getByText(/^Fotomedien noch nicht geladen\./).waitFor();
  await sceneFrame.getByRole('link',{name:'Look entdecken'}).click();
  await sceneFrame.locator('#angebot[data-preview-active="true"]').waitFor();
  await sceneFrame.getByRole('link',{name:'Studio entdecken'}).click();
  await sceneFrame.locator('#transformation[data-preview-active="true"]').waitFor();
  await sceneFrame.getByRole('link',{name:'Handwerk',exact:true}).click();
  await sceneFrame.locator('#loesung[data-preview-active="true"]').waitFor();
  assert.equal(await sceneFrame.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth),true);
  const pngBuffer=async color=>Buffer.from(await page.evaluate(c=>{const canvas=document.createElement('canvas');canvas.width=32;canvas.height=20;const ctx=canvas.getContext('2d');ctx.fillStyle=c;ctx.fillRect(0,0,32,20);return canvas.toDataURL('image/png').split(',')[1]},color),'base64');
  await page.locator('#media-before-file').setInputFiles({name:'before.png',mimeType:'image/png',buffer:await pngBuffer('#222222')});
  await page.locator('#media-after-file').setInputFiles({name:'after.png',mimeType:'image/png',buffer:await pngBuffer('#ffcc88')});
  await page.locator('#load-media').click();await result('media-status',/Zwei lokale Bilder bereit/);
  await page.getByRole('button',{name:'HTML-Entwurf erzeugen'}).click();
  await sceneFrame.locator('.media-photo.before').waitFor();
  await sceneFrame.locator('.media-photo.before').evaluate(img=>img.decode());
  await sceneFrame.locator('.media-photo.after').evaluate(img=>img.decode());
  await page.emulateMedia({reducedMotion:'reduce'});
  await sceneFrame.getByLabel('Nachher',{exact:true}).check();
  assert.equal(await sceneFrame.locator('.media-photo.after').evaluate(el=>getComputedStyle(el).opacity),'1');
  await sceneFrame.getByLabel('Vorher',{exact:true}).check();
  assert.equal(await sceneFrame.locator('.media-photo.after').evaluate(el=>getComputedStyle(el).opacity),'0');
  await page.emulateMedia({reducedMotion:'no-preference'});
  const [mediaProject]=await Promise.all([page.waitForEvent('download'),page.locator('#download-project').click()]);
  const mediaRaw=await readFile(await mediaProject.path(),'utf8');assert.equal(JSON.parse(mediaRaw).version,2);
  await page.locator('#clear-media').click();
  page.once('dialog',d=>d.accept());await page.locator('#import-project').setInputFiles({name:'media.json',mimeType:'application/json',buffer:Buffer.from(mediaRaw)});
  await result('builder-status',/HTML-Entwurf erstellt/);
  await sceneFrame.locator('.media-photo.after').evaluate(img=>img.decode());
  console.log('V122 local media browser PASS',viewport.width,'px: raster decode, manual compare, versioned project roundtrip.');
  await page.goto(origin+'/design/logistics-experience.html');
  await result('total-wait',/115 Min/);
  await result('total-gain',/40 Min/);
  await page.locator('[data-dock="2"]').click();
  await result('delivery-id',/DEMO-003/);await result('wait',/60 Min/);
  assert.equal(await page.locator('[data-dock="2"]').getAttribute('aria-pressed'),'true');
  await page.locator('#target').fill('15');
  await result('gain',/45 Min/);await result('total-gain',/70 Min/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  const [dockFile]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
  const dockCsv=await readFile(await dockFile.path(),'utf8');
  assert.match(dockCsv,/DEMO-003;.*;30;60;40/);
  await page.goto(origin+'/programs/ramp-register.html');
  // The earlier synthetic ramp row is now restored by local persistence.
  // Import must explicitly confirm replacing it; never auto-accept other dialogs.
  await page.getByRole('button',{name:'Bearbeiten BROWSER-NEW',exact:true}).waitFor();
  await Promise.all([
   page.waitForEvent('dialog').then(async d=>{
    if(d.type()!=='confirm'||d.message()!=='Aktuelle lokale Liste durch CSV ersetzen?'){
     await d.dismiss();assert.fail('Unexpected dialog during ramp CSV replacement');
    }
    await d.accept();
   }),
   page.locator('#import-csv').setInputFiles({name:'dock.csv',mimeType:'text/csv',buffer:Buffer.from(dockCsv)})
  ]);
  await result('register-status',/3 Lieferungen importiert und geprüft/);
  await result('register-kpis',/Gesamte Wartezeit: 115 min/);
  console.log('V127 logistics experience browser PASS',viewport.width,'px: selectable docks, scenario, shared CSV handoff.');
  // Real browser test for local photo collection; no external image requests.
  for(const name of ['fashion-editor.html','fashion-editor.mjs','fashion-collection.mjs','premium-media-plan.mjs'])await page.route(origin+'/design/'+name,async r=>r.fulfill({contentType:name.endsWith('.html')?'text/html':'text/javascript',body:await readFile(new URL('./'+name,import.meta.url))}));
  await page.goto(origin+'/design/fashion-editor.html');
  for(const [k,v] of Object.entries({brand:'Test Atelier',headline:'Kollektion 01',intro:'Testentwurf',source:'Synthetische Testdateien'}))await page.locator('#collection-form [name='+k+']').fill(v);
  await page.locator('#collection-rights').check();
  const testPhoto=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
  for(let i=0;i<3;i++){
   await page.locator('[name=name'+i+']').fill('Look '+(i+1));
   await page.locator('[name=description'+i+']').fill('Testbeschreibung '+(i+1));
   await page.locator('[name=image'+i+']').setInputFiles({name:'look.png',mimeType:'image/png',buffer:testPhoto});
  }
  await page.locator('#collection-form button[type=submit]').click();
  await result('collection-status',/Kollektion erstellt/);
  const fashion=page.frameLocator('#collection-preview');
  await fashion.getByRole('heading',{name:'Kollektion 01'}).waitFor();
  assert.equal(await fashion.locator('.look-card').count(),3);
  await fashion.locator('label[for="look-2"]').click();
  await fashion.locator('.detail-2').waitFor({state:'visible'});
  assert.equal(await fashion.locator('.detail-0').isVisible(),false);
  assert.equal(await fashion.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth),true);
  const [fashionFile]=await Promise.all([page.waitForEvent('download'),page.locator('#collection-html').click()]);
  assert.match(await readFile(await fashionFile.path(),'utf8'),/Test Atelier/);
  await page.locator('[name=headline]').fill('Neue Kollektion');
  assert.equal(await page.locator('#collection-html').isDisabled(),true);
  console.log('Fashion photo studio PASS',viewport.width,'px: local image decode, look selection, export, invalidation.');
  const {createMediaPlan}=await import('./premium-media-plan.mjs');
  const mediaPlan=createMediaPlan({studio:'fashion',subject:'Fiktive Kollektion',style:'Editorial'});
  await page.locator('#fashion-plan').setInputFiles({name:'plan.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(mediaPlan))});
  await result('fashion-plan-status',/Erwartete Dateinamen/);
  const batchPhotos=mediaPlan.assets.map(a=>({name:a.slot+'.png',mimeType:'image/png',buffer:testPhoto})).reverse();
  await page.locator('#fashion-batch').setInputFiles(batchPhotos);
  await page.locator('#fashion-apply-batch').click();
  await result('fashion-plan-status',/Fünf Bildslots lokal zugeordnet/);
  assert.equal(await page.locator('#collection-rights').isChecked(),false);
  assert.equal(await page.locator('[name=image0]').evaluate(el=>el.files[0].name),'hero-look.png');
  assert.equal(await page.locator('[name=image4]').evaluate(el=>el.files[0].name),'look-05.png');
  assert.equal(await page.locator('#collection-html').isDisabled(),true);
  for(let i=3;i<5;i++){await page.locator('[name=name'+i+']').fill('Look '+(i+1));await page.locator('[name=description'+i+']').fill('Testbeschreibung '+(i+1))}
  await page.locator('#collection-rights').check();
  await page.locator('#collection-form button[type=submit]').click();
  await result('collection-status',/Kollektion erstellt/);
  assert.equal(await fashion.locator('.look-card').count(),5);
  console.log('Media to fashion handoff PASS',viewport.width,'px: named slot batch, rights reset, five-look collection.');

  for(const name of ['automotive-editor.html','automotive-editor.mjs','automotive-scene.mjs'])await page.route(origin+'/design/'+name,async r=>r.fulfill({contentType:name.endsWith('.html')?'text/html':'text/javascript',body:await readFile(new URL('./'+name,import.meta.url))}));
  await page.goto(origin+'/design/automotive-editor.html');
  for(const [k,v] of Object.entries({brand:'Test Motors',model:'Design Concept',headline:'Fahrzeug erleben',intro:'Fiktives Projekt',source:'Synthetische Testdateien'}))await page.locator('#vehicle-form [name='+k+']').fill(v);
  await page.locator('#vehicle-rights').check();
  for(let i=0;i<4;i++){
   await page.locator('[name=description'+i+']').fill('Testansicht '+i);
   await page.locator('[name=image'+i+']').setInputFiles({name:'vehicle.png',mimeType:'image/png',buffer:testPhoto});
  }
  await page.locator('#vehicle-form button[type=submit]').click();
  await result('vehicle-status',/Fahrzeugseite erstellt/);
  const vehicle=page.frameLocator('#vehicle-preview');
  await vehicle.getByRole('heading',{name:'Fahrzeug erleben'}).waitFor();
  // Fail explicitly when the parent CSP blocks the generated inline stylesheet.
  assert.equal(await vehicle.locator('.vehicle-panel-0').evaluate(el=>getComputedStyle(el).display),'grid');
  assert.equal(await vehicle.locator('.vehicle-panel-3').evaluate(el=>getComputedStyle(el).display),'none');

  await vehicle.locator('label[for="view-3"]').click();
  await vehicle.locator('.vehicle-panel-3').waitFor({state:'visible'});
  assert.equal(await vehicle.locator('#view-3').isChecked(),true);
  assert.equal(await vehicle.locator('#view-0').isChecked(),false);
  for(const i of [0,1,2])await vehicle.locator('.vehicle-panel-'+i).waitFor({state:'hidden',timeout:5000});
  assert.equal(await vehicle.locator('.vehicle-panel-0').isVisible(),false);
  assert.equal(await vehicle.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth),true);
  const [vehicleFile]=await Promise.all([page.waitForEvent('download'),page.locator('#vehicle-project').click()]);
  assert.equal(JSON.parse(await readFile(await vehicleFile.path(),'utf8')).vehicle.views.length,4);
  await page.locator('[name=model]').fill('Neues Modell');
  assert.equal(await page.locator('#vehicle-html').isDisabled(),true);
  console.log('Automotive studio PASS',viewport.width,'px: media decode, view selection, export, invalidation.');
  // Fixed, original premium master: no third-party network or customer code.
  await page.route(origin+'/design/architecture-night-city.html',async r=>r.fulfill({contentType:'text/html',body:await readFile(new URL('./architecture-night-city.html',import.meta.url))}));
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(origin+'/design/architecture-night-city.html');
  await page.waitForFunction(()=>['webgl','canvas','fallback'].includes(document.documentElement.dataset.scene));
  const cityMode=await page.locator('html').getAttribute('data-scene');
  assert.equal(await page.locator('#motion').getAttribute('aria-pressed'),'true');
  await page.locator('#light').click();await result('status',/TAG/);
  await page.locator('[data-view="1"]').click();await result('status',/TOWER/);
  assert.equal(await page.locator('[data-view="1"]').getAttribute('aria-pressed'),'true');
  await page.locator('[data-view="2"]').click();await result('status',/QUARTIER/);
  await page.locator('#light').click();await result('status',/NACHT/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  console.log('AUREL master browser PASS',viewport.width,'px; renderer:',cityMode);
  // Test the generated editor CSP and the actual opaque sandbox preview.
  const sourceCity=await readFile(new URL('./architecture-night-city.html',import.meta.url),'utf8');
  const sourceScript=sourceCity.match(/<script>([\s\S]*?)<\/script>/)[1];
  const cityHash=createHash('sha256').update(sourceScript.replace(/\r\n?/g,'\n')).digest('base64');
  const editorCity=(await readFile(new URL('./architecture-editor.html',import.meta.url),'utf8')).replace("script-src 'self'; style-src 'self';","script-src 'self' 'sha256-"+cityHash+"'; style-src 'self' 'unsafe-inline';");
  // Playwright's serviceWorkers:'block' injects a Navigator getter shim that
  // throws in an opaque sandbox. Use a separate context with explicit network
  // denial and document CSP instead; keep the real application sandbox intact.
  const editorContext=await browser.newContext({viewport,reducedMotion:'reduce',serviceWorkers:'allow'});
  try{
   const editorPage=await editorContext.newPage(),editorErrors=[],editorUnexpected=[];
   editorPage.on('pageerror',e=>editorErrors.push(e.message));
   await editorContext.route('**/*',async r=>{
    if(r.request().url()===origin+'/programs/programs.css'&&r.request().method()==='GET')return r.fulfill({contentType:'text/css',body:await readFile(join(dir,'programs.css'))});
    editorUnexpected.push(r.request().method()+' '+r.request().url());await r.abort();
   });
  await editorPage.route(origin+'/design/architecture-editor.html',r=>r.fulfill({contentType:'text/html',body:editorCity}));
  await editorPage.route(origin+'/design/architecture-master-source.txt',r=>r.fulfill({contentType:'text/plain',body:sourceCity}));
  for(const name of ['architecture-editor.mjs','architecture-personalize.mjs'])await editorPage.route(origin+'/design/'+name,async r=>r.fulfill({contentType:'text/javascript',body:await readFile(new URL('./'+name,import.meta.url))}));
  await editorPage.goto(origin+'/design/architecture-editor.html');
  await editorPage.locator('#city-brief [name=brand]').fill('Test Architektur');
  await editorPage.locator('#city-brief button[type=submit]').click();
  await editorPage.waitForFunction(()=>document.querySelector('#city-status')?.textContent.includes('Personalisierter Entwurf erstellt'));
  const cityFrame=editorPage.frameLocator('#city-preview');
  await cityFrame.getByText('Test Architektur',{exact:true}).waitFor();
  await cityFrame.locator('html[data-scene]').waitFor();
  await cityFrame.locator('#light').click();
  await cityFrame.getByText(/TAG \/ PANORAMA/).waitFor();
  assert.equal(await editorPage.locator('#city-preview').getAttribute('sandbox'),'allow-scripts');
  const [cityDownload]=await Promise.all([editorPage.waitForEvent('download'),editorPage.locator('#city-download').click()]);
  assert.match(await readFile(await cityDownload.path(),'utf8'),/<title>Test Architektur — Architektur-Entwurf<\/title>/);
  await editorPage.locator('#city-brief [name=brand]').fill('Neuer Entwurf');
  assert.equal(await editorPage.locator('#city-download').isDisabled(),true);
  console.log('Architecture personalization PASS',viewport.width,'px: brand, sandbox, export and invalidation.');
   assert.deepEqual(editorErrors,[]);assert.deepEqual(editorUnexpected,[]);
   assert.equal(editorContext.serviceWorkers().length,0);
  }finally{await editorContext.close();}
  assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
  console.log('V120 controlling browser PASS',viewport.width,'px: missing sources, combined metrics, actual CRM import, invalid import retention, report export, no external traffic.');
  console.log('V119 CRM browser PASS',viewport.width,'px: pipeline, search, due filter, edit, offer, backup, add/remove, no external traffic.');
  console.log('V118 automation studio browser PASS',viewport.width,'px: execute, approval, condition stop, report export, workflow import, add step, no external traffic.');
  console.log('V115 funnel browser PASS',viewport.width,'px: all stages, backward navigation, HTML export.');
  console.log('V114 website builder browser PASS',viewport.width,'px: editable preview, layout, HTML/project export, escaped text, project import, no external requests.');
  console.log('V113 workbench browser PASS',viewport.width,'px: shift status, quantities, add/remove, backup, report, no external requests.');
  console.log('V112 logistics register browser PASS',viewport.width,'px: add/edit/filter, CSV roundtrip, invalid import, delete, no external requests.');
  await context.close();
  console.log('V110 public programs browser PASS',viewport.width,'px: real form input, invalid order, negative result, no payback, reload, no external requests.');
 }
}finally{await browser?.close();await rm(dir,{recursive:true,force:true})}

