// Real Chromium, entirely mocked network. Never contacts a deployed service.
import assert from 'node:assert/strict';
import {checkNordsteg} from './jarvis-v2-murmur-private-landing.browser-qa.mjs';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {buildShopHandoff,storedZip} from '../visitor-ai/customer-product-handoff.mjs';
import {buildProductKit} from '../visitor-ai/customer-product-factory.mjs';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const origin='https://maschine-os-portfolio-preview.onrender.com',gateway='https://maschine-os-jarvis-api.onrender.com',provider='https://nflwfylmyhyxsdozkkwy.supabase.co';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',id='33333333-3333-4333-8333-333333333333';
const qaA='55555555-5555-4555-8555-555555555555',qaB='66666666-6666-4666-8666-666666666666',qaNew='77777777-7777-4777-8777-777777777777';
let durable=[{id:qaA,tenant_id:a,slot:1,created_by:id,domain:'logistics',goal:'Auftrag A',status:'draft',created_at:'2026-01-01T00:00:00Z'},{id:qaB,tenant_id:b,slot:1,created_by:id,domain:'office',goal:'Auftrag B',status:'draft',created_at:'2026-01-01T00:00:00Z'}];
let workerStarts=0,workerResult=null,nativeExchanges=[],productCalls=0,corruptProduct=false,shopPages=0;
let nativeHistoryPause=null;
const template={template:'rampencontrol-de-tr'},validProduct=buildShopHandoff(template);
const invalidFiles=buildProductKit(template).files.map(f=>f.name==='ANLEITUNG.md'?{...f,content:f.content+'altered'}:f);
const badBytes=Buffer.from(storedZip(invalidFiles,s=>Buffer.from(s,'utf8')));
const hash=v=>createHash('sha256').update(v).digest('hex');
const badHandoff={...validProduct.handoff,bytes:badBytes.length,archiveSha256:hash(badBytes)};
badHandoff.idempotencyKey=hash(JSON.stringify([badHandoff.productId,badHandoff.version,badHandoff.channel,badHandoff.archiveSha256]));
const corrupt={handoff:badHandoff,archiveBase64:badBytes.toString('base64')};
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
const page=await context.newPage();page.setDefaultTimeout(10000);
const errors=[],unexpected=[];let limited=false, sent=0, enabled=false,revoked=false,logout=0,holdMe=false,releaseMe,meSeen;
page.on('pageerror',e=>errors.push(e.message));
const headers={'access-control-allow-origin':origin,'access-control-allow-methods':'GET,POST,PATCH,DELETE,OPTIONS','access-control-allow-headers':'authorization,apikey,content-type,prefer'};
await context.route('**/*',async route=>{
 const req=route.request(),u=new URL(req.url()),p=u.pathname,m=req.method();
 const json=(data,status=200)=>route.fulfill({status,headers,contentType:'application/json',body:JSON.stringify(data)});
 if(m==='OPTIONS')return route.fulfill({status:204,headers});
 if(u.origin===origin&&m==='GET'&&/^\/customer\/(?:index\.html|[a-z-]+\.mjs|office\.css)?$/.test(p)){
  const name=p.split('/').at(-1)||'index.html';
  return route.fulfill({contentType:name.endsWith('.html')?'text/html':name.endsWith('.css')?'text/css':'text/javascript',body:await readFile(new URL('./'+name,import.meta.url))});
 }
 if(u.origin===origin&&m==='GET'&&/^\/programs\/(?:website-builder|cinematic-scenes|cinematic-media|cinematic-barber-master)\.mjs$/.test(p)){
  return route.fulfill({contentType:'text/javascript',body:await readFile(new URL('../programs/'+p.split('/').at(-1),import.meta.url))});
 }
 if(u.origin===gateway){
  if(p==='/account/config')return enabled?json({available:true,url:provider,key:'sb_publishable_fake_browser_fixture',workspace:true,files:true,comms:true,agentQueue:true,localWorker:true,nativeJarvis:true,model:false,capabilityCenter:true}):json({available:false},503);
  if(p==='/account/capabilities'){
   assert.deepEqual(req.postDataJSON(),{tenantId:a});
   return json({tenantId:a,checkedOn:'2026-12-15',customerShopRead:'configured_unverified',nativeCapabilities:[]});
  }
  if(p==='/account/tools/run'&&req.postDataJSON().id==='shop.catalog.read'){
   assert.equal(req.headers().authorization,'Bearer synthetic-browser-only-token');
   const cursor=shopPages===0?null:'cursor2';
   assert.deepEqual(req.postDataJSON(),{tenantId:a,id:'shop.catalog.read',input:{cursor}});
   shopPages++;
   return json({tenantId:a,id:'shop.catalog.read',mode:'customer_shopify_readonly',externalRead:true,externalExecution:false,output:{products:[{id:'gid://shopify/Product/'+shopPages,title:'Produkt '+shopPages,status:shopPages===1?'DRAFT':'ACTIVE'}],nextCursor:shopPages===1?'cursor2':null,checkedAt:'2026-12-15T10:00:00Z'}});
  }
  if(p==='/account/tools/run'){
   assert.equal(req.headers().authorization,'Bearer synthetic-browser-only-token');
   assert.deepEqual(req.postDataJSON(),{tenantId:a,id:'product.handoff.generate',input:template});
   productCalls++;return json({tenantId:a,id:'product.handoff.generate',mode:'deterministic_local',externalExecution:false,output:corruptProduct?corrupt:validProduct});
  }
  if(p==='/account/worker/status'||p==='/account/worker/start'){
   const v=req.postDataJSON();assert.equal(req.headers().authorization,'Bearer synthetic-browser-only-token');
   assert.equal(v.tenantId,a);assert.equal(v.orderId,qaA);
   if(p.endsWith('/start')){assert.deepEqual(v,{tenantId:a,orderId:qaA,approved:true,mode:'local_plan'});workerStarts++;assert.equal(workerStarts,1);workerResult={id:qaA,status:'review_pending',result:'QA Worker Ergebnis A'};}
   return json({tenantId:a,orderId:qaA,execution:workerResult});
  }
  if(p==='/account/native-jarvis/history'||p==='/account/native-jarvis/exchange'){
   const v=req.postDataJSON();assert.equal(req.headers().authorization,'Bearer synthetic-browser-only-token');
   assert.equal(v.tenantId,a);assert.equal(v.orderId,qaA);
   if(p.endsWith('/history')){if(nativeHistoryPause)await nativeHistoryPause;return json({tenantId:a,orderId:qaA,exchanges:[...nativeExchanges].reverse()})}
   assert.equal(v.approved,true);
   const slot=nativeExchanges.length+1;assert.ok(slot<=2);
   const common={tenantId:a,orderId:qaA,approvalId:id,requestId:slot===1?qaB:qaNew};
   const outcome=slot===1?{...common,status:'needs_input',questions:[{field:'audience',text:'Wer ist Ihre Zielgruppe?'}]}:{...common,status:'draft_ready',reviewRequired:true,productionReady:false,payload:{payload_type:'landing_page_draft_v1',draft_status:'DRAFT_ONLY',offer_ref:null,claims_verified:false,legal:{order_on_page:false,imprint_url:null,privacy_url:null,withdrawal_url:null},topic_title:'Wareneingang A',hero:{headline:'QA native Landingpage A',subheadline:'Digitale Prüfung für Lagerleiter'},problem:'Wartezeiten sind schwer sichtbar.',solution:'Lieferzeiten erfassen und vergleichen.',offer_text:'Pilot mit Testdaten.',benefits:['Zeiten vergleichen','Berichte erstellen','Abweichungen erkennen'],cta:{label:'Angebot ansehen'}}};
   assert.equal(v.input.topic,'Wareneingang A');if(slot===2)assert.equal(v.input.audience,'Lagerleiter');
   nativeExchanges.push({slot,input:v.input,outcome,status:outcome.status});
   return json({tenantId:a,orderId:qaA,outcome});
  }
  if(p==='/account/me'){
   if(holdMe){meSeen();await new Promise(r=>{releaseMe=r})}
   return revoked?json({error:'revoked'},403):json({userId:id,memberships:[{tenantId:a,role:'owner'},{tenantId:b,role:'member'}]});
  }
 }
 if(u.origin===provider){
  if(p==='/auth/v1/otp'){sent++;if(limited)return json({error:'not forwarded'},429);assert.equal(req.postDataJSON().create_user,false);return json({})}
  if(p==='/auth/v1/verify'){
   const body=req.postDataJSON();
   if(body.token_hash)assert.deepEqual(body,{token_hash:'c'.repeat(56),type:'email'});
   return json({access_token:'synthetic-browser-only-token',expires_in:3600,user:{id,email:'pilot@example.invalid',email_confirmed_at:'2026-01-01',is_anonymous:false}});
  }
  if(p==='/auth/v1/logout'){logout++;return json({})}
  const tenant=u.searchParams.get('tenant_id')?.slice(3);
  assert.ok([a,b].includes(tenant));assert.equal(req.headers().authorization,'Bearer synthetic-browser-only-token');
  if(p==='/rest/v1/customer_agent_orders'){
   if(m==='GET')return json(durable.filter(x=>x.tenant_id===tenant));
   if(m==='POST'){const v=req.postDataJSON();assert.deepEqual(Object.keys(v).sort(),['domain','goal','slot','tenant_id']);assert.equal(v.tenant_id,tenant);assert.equal(v.slot,2);const row={id:qaNew,created_by:id,created_at:'2026-01-02T00:00:00Z',status:'draft',...v};durable.push(row);return json([row])}
   const target=durable.find(x=>x.tenant_id===tenant&&u.searchParams.get('id')==='eq.'+x.id);
   assert.ok(target);
   if(m==='PATCH'){assert.equal(u.searchParams.get('status'),'eq.draft');assert.deepEqual(req.postDataJSON(),{status:'cancelled'});target.status='cancelled';return json([target])}
   if(m==='DELETE'){assert.equal(u.searchParams.get('status'),'eq.cancelled');assert.equal(target.status,'cancelled');durable=durable.filter(x=>x.id!==target.id);return json([target])}
  }
  const label=tenant===a?'A':'B';
  if(p==='/rest/v1/customer_workspace_items'&&m==='GET')return json([{id,tenant_id:tenant,kind:'task',title:'Aufgabe '+label,status:'open'}]);
  if(p==='/rest/v1/customer_file_nodes'&&m==='GET')return json([{id,tenant_id:tenant,parent_id:null,kind:'document',name:'Datei-'+label+'.txt',body:'Testtext '+label}]);
  if(p==='/rest/v1/customer_comms_records'&&m==='GET')return json([{id,tenant_id:tenant,kind:'request',title:'Anfrage '+label,recipient:null,day:null,details:'Test'}]);
 }
 unexpected.push(m+' '+u.origin+p);return route.abort();
});
async function login(){
 await page.locator('#email').fill('pilot@example.invalid');await page.locator('#send').click();
 await page.locator('#code').fill('123456');await page.locator('#confirm').click();
}
const go=app=>page.locator('[data-office-app="'+app+'"]').click();
const text=async(sel,value)=>{await page.locator(sel).getByText(value,{exact:false}).first().waitFor({state:'visible'})};
try{
 await page.goto(origin+'/customer/');await text('#status','noch nicht freigeschaltet');assert.equal(await page.locator('#send').isDisabled(),true);
 enabled=true;await page.locator('#retry').click();await text('#status','Bereit für bereits eingeladene Unternehmen');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 limited=true;await page.locator('#email').fill('pilot@example.invalid');await page.locator('#send').click();
 await text('#status','Versandlimit');limited=false;
 await page.locator('#existing').click();
 await page.locator('#code').fill('https://unrelated.invalid/auth/v1/verify?token=wrong');
 await page.locator('#confirm').click();await text('#status','vollständigen Anmeldelink');
 assert.equal(await page.locator('#code').inputValue(),'');
 await page.locator('#code').fill(provider+'/auth/v1/verify?type=magiclink&token='+'c'.repeat(56)+'&redirect_to=https://unrelated.invalid/');
 await page.locator('#confirm').click();assert.equal(sent,1);await page.locator('#dashboard').waitFor({state:'visible'});
 await go('projects');await text('#ws-list','Aufgabe A');
 await go('files');await text('#fm-list','Datei-A.txt');
 await go('comms');await text('#cm-list','Anfrage A');
 await go('jarvis');await page.locator('#jv-run').click();await text('#jv-output','Aufgabe A');
 const guide=page.getByRole('region',{name:'Jarvis Auftragswegweiser'});
 await guide.getByRole('textbox',{name:'Auftragsziel'}).fill('Marge und Zeitersparnis');await guide.getByRole('button',{name:'Passendes Programm suchen'}).click();
 await guide.getByText('Mehrere passende Programme. Bitte eines auswählen.').waitFor();
 await guide.getByRole('button',{name:'Deckungsbeitrag berechnen – öffnen'}).click();
 assert.equal(await page.getByLabel('Unternehmenswerkzeug',{exact:true}).inputValue(),'commerce.margin.analysis');
 await guide.getByRole('textbox',{name:'Auftragsziel'}).fill('Landingpage veröffentlichen');await guide.getByRole('button',{name:'Passendes Programm suchen'}).click();
 await guide.getByText('Kein passendes ausführbares Programm erkannt.',{exact:false}).waitFor();
 await guide.getByRole('textbox',{name:'Auftragsziel'}).fill('Landingpage erstellen');await guide.getByRole('button',{name:'Passendes Programm suchen'}).click();
 await guide.getByRole('button',{name:'Landingpage-Auftrag vorbereiten – öffnen'}).click();
 assert.equal(await page.evaluate(()=>document.activeElement.id),'aq-goal');
 assert.equal(nativeExchanges.length,0);assert.equal(workerStarts,0);
 console.log('V111 command guide PASS: explicit local selection, ambiguity, effect denial, no automatic dispatch.');
 const productPanel=page.getByRole('region',{name:'MASCHINE OS Funktionszentrale'});
 const prepare=productPanel.getByRole('button',{name:'Shopify-Lieferpaket (ZIP) vorbereiten',exact:true});
 await prepare.click();
 await productPanel.getByText('ZIP-Lieferpaket geprüft',{exact:false}).waitFor();
 const qualityButton=productPanel.getByRole('button',{name:'Qualitätsnachweis herunterladen',exact:true});
 const [qualityDownload]=await Promise.all([page.waitForEvent('download'),qualityButton.click()]);
 const quality=JSON.parse(await readFile(await qualityDownload.path(),'utf8'));
 assert.equal(quality.archiveSha256,validProduct.handoff.archiveSha256);
 assert.equal(quality.files.length,5);assert.equal(quality.logicTestsPassed,10);
 assert.equal(quality.publicationVerified,false);
 corruptProduct=true;await prepare.click();
 await productPanel.getByText('ZIP oder Übergabenachweis nicht bestätigt.',{exact:true}).waitFor();
 assert.equal(await qualityButton.count(),0);
 assert.equal(await productPanel.getByRole('button',{name:'ZIP herunterladen',exact:true}).count(),0);
 assert.equal(productCalls,2);
 corruptProduct=false;await prepare.click();await qualityButton.waitFor();
 console.log('V116 product quality browser PASS: actual generated ZIP receipt and internally inconsistent archive denied despite matching outer SHA-256.');
 await productPanel.getByRole('button',{name:'Fähigkeiten abrufen',exact:true}).click();
 const readShop=productPanel.getByRole('button',{name:'Eigenen Shopify-Produktkatalog lesen',exact:true});
 await readShop.waitFor();await readShop.click();
 const shopList=productPanel.getByRole('list',{name:'Eigener Shopify-Produktkatalog'});
 await shopList.getByText('Produkt 1 · Entwurf',{exact:true}).waitFor();
 const nextShop=productPanel.getByRole('button',{name:'Nächste Produktseite lesen',exact:true});
 await nextShop.click();
 await shopList.getByText('Produkt 2 · Aktiv',{exact:true}).waitFor();
 assert.equal(await nextShop.isVisible(),false);assert.equal(shopPages,2);
 console.log('V117 catalog browser PASS: read-only pages, product status, no auto pagination.');

 assert.equal(await page.locator('#ai-panel').isVisible(),false);assert.equal(await page.locator('#co-panel').isVisible(),false);
 await text('#aq-list','Auftrag A');assert.ok(!(await page.locator('#aq-list').textContent()).includes('Auftrag B'));
 assert.equal(await page.locator('#aq-list').getByRole('button',{name:'In Beratungsplanung öffnen'}).isDisabled(),true);
 const workerRow=page.locator('[data-queue-order="'+qaA+'"]');
 const release=workerRow.getByRole('button',{name:'Lokalen Worker freigeben'});
 assert.equal(await release.isDisabled(),true);
 await workerRow.getByRole('button',{name:'Worker-Status abrufen'}).click();
 await workerRow.getByText('Keine Ausführung vorhanden.',{exact:true}).waitFor();
 page.once('dialog',d=>d.accept());await release.click();
 await workerRow.getByText('QA Worker Ergebnis A',{exact:true}).waitFor();
 assert.equal(await release.isDisabled(),true);assert.equal(workerStarts,1);
 const native=workerRow.locator('[data-native-jarvis-order]');
 const sendNative=native.getByRole('button',{name:'Angaben bestätigen und an Jarvis übergeben'});
 await native.getByRole('button',{name:'Jarvis-Verlauf abrufen'}).click();
 await native.locator('[name=topic]').fill('Wareneingang A');
 page.once('dialog',d=>d.accept());await sendNative.click();
 await native.getByText('Wer ist Ihre Zielgruppe?',{exact:true}).waitFor();
 assert.equal(await native.locator('[name=topic]').inputValue(),'Wareneingang A');
 await native.locator('[name=audience]').fill('Lagerleiter');
 page.once('dialog',d=>d.accept());await sendNative.click();
 await native.getByText('QA native Landingpage A',{exact:true}).waitFor();
 assert.equal(await sendNative.isVisible(),false);assert.equal(nativeExchanges.length,2);
 await native.getByLabel('Markenname',{exact:true}).fill('Musterbetrieb A');
 await native.getByLabel('Layout',{exact:true}).selectOption('cinematic-barber');
 const [websiteDownload]=await Promise.all([page.waitForEvent('download'),native.getByRole('button',{name:'HTML-Entwurf herunterladen',exact:true}).click()]);
 const exportedHtml=await readFile(await websiteDownload.path(),'utf8');
 assert.match(exportedHtml,/QA native Landingpage A/);assert.match(exportedHtml,/barber-master/);assert.doesNotMatch(exportedHtml,/<script|<form/);
 const [projectDownload]=await Promise.all([page.waitForEvent('download'),native.getByRole('button',{name:'Builder-Projekt herunterladen',exact:true}).click()]);
 const exportedProject=JSON.parse(await readFile(await projectDownload.path(),'utf8'));
 assert.equal(exportedProject.version,1);assert.equal(exportedProject.page.brand,'Musterbetrieb A');assert.equal(exportedProject.page.layout,'cinematic-barber');
 assert.equal(nativeExchanges.length,2);assert.ok(!JSON.stringify(exportedProject).includes(qaA));
 console.log('V128 native website handoff PASS: confirmed fixture, actual HTML and project downloads, no extra native calls.');

 // Keep the existing history visible while a real async read is deliberately held. Queue actions must not appear operable or be replayed.
 const queueSave=page.locator('#aq-panel').getByRole('button',{name:'Beratungsauftrag dauerhaft speichern'});
 const queueGoal=page.locator('#aq-goal'),queueBusy=page.locator('#aq-lock-controls'),queueNotice=page.locator('#aq-lock-status');
 await queueGoal.fill('Neuer QA-Entwurf');
 let releaseHistory;
 nativeHistoryPause=new Promise(resolve=>{releaseHistory=resolve});
 const historyResponse=page.waitForResponse(r=>r.url()===gateway+'/account/native-jarvis/history'&&r.request().method()==='POST'&&r.status()===200);
 try{
  await Promise.all([page.waitForRequest(r=>r.url()===gateway+'/account/native-jarvis/history'&&r.method()==='POST'),native.getByRole('button',{name:'Jarvis-Verlauf abrufen'}).click()]);
  assert.equal(await page.locator('#tenant').isDisabled(),true);
  assert.equal(await queueSave.isDisabled(),true);assert.equal(await queueGoal.isDisabled(),true);
  assert.equal(await queueBusy.getAttribute('aria-busy'),'true');
  assert.match(await queueNotice.textContent(),/gesperrt/);assert.equal(await queueNotice.getAttribute('role'),'status');
  assert.equal(await queueBusy.locator('button').evaluateAll(nodes=>nodes.every(el=>el.matches(':disabled'))),true);
  assert.equal(await native.getByText('QA native Landingpage A',{exact:true}).isVisible(),true);
  await page.evaluate(()=>document.querySelector('#aq-lock-controls form button[type=submit]').click());
  assert.equal(durable.some(x=>x.id===qaNew),false);assert.equal(nativeExchanges.length,2);
 }finally{nativeHistoryPause=null;releaseHistory()}
 assert.ok((await historyResponse).ok());
 await native.getByText('QA native Landingpage A',{exact:true}).waitFor();
 await page.waitForFunction(()=>!document.getElementById('tenant').disabled);
 assert.equal(await queueSave.isDisabled(),false);assert.equal(await queueGoal.isDisabled(),false);
 assert.equal(await queueBusy.getAttribute('aria-busy'),'false');assert.equal(await queueNotice.textContent(),'');
 assert.equal(await workerRow.getByRole('button',{name:'In Beratungsplanung öffnen'}).isDisabled(),true);
 assert.equal(await queueGoal.inputValue(),'Neuer QA-Entwurf');assert.equal(durable.some(x=>x.id===qaNew),false);
 await queueSave.click();await text('#aq-list','Neuer QA-Entwurf');
 const newOrder=page.locator('[data-queue-order="'+qaNew+'"]');
 page.once('dialog',d=>d.accept());await newOrder.getByRole('button',{name:'Entwurf abbrechen',exact:true}).click();
 await newOrder.getByText('Abgebrochen',{exact:false}).first().waitFor({state:'visible'});
 page.once('dialog',d=>d.accept());await newOrder.getByRole('button',{name:'Abgebrochenen Entwurf entfernen',exact:true}).click();await newOrder.waitFor({state:'detached'});

 await page.locator('#tenant').selectOption(b);assert.equal(await shopList.textContent(),'');assert.equal(await readShop.isVisible(),false);assert.equal(await qualityButton.count(),0);assert.equal(await guide.getByRole('textbox',{name:'Auftragsziel'}).inputValue(),'');await go('projects');await text('#ws-list','Aufgabe B');assert.ok(!(await page.locator('#ws-list').textContent()).includes('Aufgabe A'));
 await go('files');await text('#fm-list','Datei-B.txt');await go('comms');await text('#cm-list','Anfrage B');await go('jarvis');await text('#aq-list','Auftrag B');assert.ok(!(await page.locator('#aq-list').textContent()).includes('Auftrag A'));assert.ok(!(await page.locator('#aq-list').textContent()).includes('QA Worker Ergebnis A'));assert.ok(!(await page.locator('#aq-list').textContent()).includes('QA native Landingpage A'));
 await page.locator('#logout').click();await page.locator('#dashboard').waitFor({state:'hidden'});assert.equal(await page.locator('#ws-list').textContent(),'');assert.equal(await page.locator('#fm-list').textContent(),'');assert.equal(await page.locator('#cm-list').textContent(),'');assert.equal(await page.locator('#jv-output').textContent(),'');assert.equal(await page.locator('#aq-list').textContent(),'');assert.equal(await page.locator('#aq-goal').inputValue(),'');
 await text('#status','Abgemeldet');assert.equal(logout,1);
 await login();await page.locator('#dashboard').waitFor({state:'visible'});
 revoked=true;await page.locator('#check').click();await page.locator('#dashboard').waitFor({state:'hidden'});await text('#status','Unternehmenszugang nicht mehr bestätigt');
 await page.waitForFunction(()=>!document.getElementById('send').disabled);
 assert.equal(logout,2);
 revoked=false;holdMe=true;const observed=new Promise(r=>{meSeen=r});await login();await observed;
 // Simulate page lifecycle invalidation while membership check is pending.
 await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));releaseMe();holdMe=false;
 await page.waitForFunction(()=>!document.getElementById('send').disabled);
 assert.equal(await page.locator('#dashboard').isVisible(),false);
 assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
 await login();await page.locator('#dashboard').waitFor({state:'visible'});
 const leaving=page.waitForResponse(r=>r.url()===provider+'/auth/v1/logout?scope=local'&&r.request().method()==='POST');
 await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
 await leaving;
 assert.equal(await page.locator('#dashboard').isVisible(),false);
 assert.equal(await page.locator('#tenant').textContent(),'');
 assert.equal(logout,4);
 assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
 console.log(JSON.stringify(await checkNordsteg(browser)));
 console.log('BROWSER PILOT PASS: invite-only login, modules, local Jarvis, durable draft creation/cancellation/removal, tenant switch, logout, revocation, stale login, no persisted tokens; mock network only.');
}finally{await browser.close()}
