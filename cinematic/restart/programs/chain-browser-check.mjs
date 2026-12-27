// Real built-site acceptance. Synthetic input; external requests are blocked.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {pathToFileURL} from 'node:url';

const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const root=resolve('public'),out=resolve(process.env.CHAIN_EVIDENCE_DIR||'chain-qa');
await mkdir(out,{recursive:true});
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');
  const file=resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
  if(!file.startsWith(root+sep))throw Error('Outside public root');
  const body=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'});res.end(body);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}`;
let browser;
const rows=[];
try{
 browser=await chromium.launch({headless:true,args:process.platform==='linux'?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[],...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{})});
 for(const width of [375,768,1440])for(const mode of ['normal','reduced-motion','no-webgl']){
  const row={width,mode,checks:[],errors:[],externalRequests:[],threeRequests:[]};rows.push(row);
  const context=await browser.newContext({viewport:{width,height:900},hasTouch:width===375,isMobile:width===375,reducedMotion:mode==='reduced-motion'?'reduce':'no-preference',acceptDownloads:true});
  await context.route('**/*',route=>{
   const url=route.request().url();
   if(url.startsWith(base+'/'))return route.continue();
   row.externalRequests.push(url);return route.abort();
  });
  if(mode==='no-webgl')await context.addInitScript(()=>{
   const original=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(type,...args){return /webgl/i.test(type)?null:original.call(this,type,...args);};
  });
  const page=await context.newPage();page.setDefaultTimeout(10000);
  page.on('pageerror',error=>row.errors.push(error.message));
  page.on('request',req=>{if(/three\.(module|core)\.js/.test(req.url()))row.threeRequests.push(req.url());});
  async function fit(label){
   const dimensions=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth,body:document.body.scrollWidth}));
   assert.ok(dimensions.document<=width&&dimensions.body<=width,`${label} overflow: ${JSON.stringify(dimensions)}`);
   row.checks.push(label+' fits');
  }
  // QR touchpoint browser acceptance on the exact built public site at all three widths.
  if(mode==='normal'){
   assert.equal((await page.goto(base+'/programs/')).status(),200);
   await page.getByRole('link',{name:'QR-Aufsteller gestalten'}).click();
   await page.locator('#catalog .idea').last().waitFor();
   assert.equal(await page.locator('#catalog .idea').count(),100);
   await page.selectOption('#sector','Bau, Handwerk & Immobilien');await page.selectOption('#idea','35');
   assert.equal(await page.locator('#headline').inputValue(),'Mängelmeldung');
   await page.fill('#search','Friseur');assert.equal(await page.locator('#catalog .idea').count(),10);
   await page.fill('#search','');assert.equal(await page.locator('#catalog .idea').count(),100);
   await page.fill('#url','javascript:alert(1)');assert.equal(await page.locator('#export').isDisabled(),true);assert.equal(await page.locator('#review-export').isDisabled(),true);
   assert.equal(await page.locator('#qr svg').count(),0);
   await page.fill('#url','https://user:pass@example.com/');assert.equal(await page.locator('#export').isDisabled(),true);assert.equal(await page.locator('#review-export').isDisabled(),true);
   await page.fill('#url','https://example.com/angebot?x=1&y=2');assert.equal(await page.locator('#export').isEnabled(),true);
   assert.ok((await page.locator('#qr svg path').getAttribute('d')).length>400);
   await page.click('#choose');assert.match(await page.locator('#result').textContent(),/nur lokal/);
   await page.click('#feedback');assert.match(await page.locator('#result').textContent(),/keine echte Bewertung/);
   const qrDownload=page.waitForEvent('download');await page.click('#export');
   const qrFile=await qrDownload,qrBody=await readFile(await qrFile.path(),'utf8');
   assert.match(qrBody,/width="90mm" height="150mm"/);assert.match(qrBody,/https:\/\/example\.com\/angebot\?x=1&amp;y=2/);
   const qrProjectDownload=page.waitForEvent('download');await page.click('#project');
   const qrProjectRaw=await readFile(await (await qrProjectDownload).path(),'utf8'),qrProject=JSON.parse(qrProjectRaw);
   assert.equal(qrProject.idea_id,35);assert.equal(qrProject.target_url,'https://example.com/angebot?x=1&y=2');assert.equal(qrProject.external_effect,false);assert.equal(qrProject.publish_authorized,false);
   await fit('touchpoint studio');await page.screenshot({path:out+`/touchpoint-${width}.png`});
   row.checks.push('Touchpoint Studio: 100 ideas, search, HTTPS validation, QR SVG and local project download, no effect');
   // Import a distinct version-bound QR review artifact, not the legacy raw project. Human gates only.
   if(width===1440){
    const packetDownload=page.waitForEvent('download');await page.click('#review-export');
    const packetRaw=await readFile(await (await packetDownload).path(),'utf8'),packet=JSON.parse(packetRaw);
    const digest='sha256:'+createHash('sha256').update(qrProjectRaw).digest('hex');
    assert.equal(packet.source_project_json,qrProjectRaw);assert.equal(packet.source_sha256,digest);assert.equal(packet.execution_authorized,false);
    await page.fill('#headline','Neuer synthetischer QR-Aufsteller');
    const nextDownload=page.waitForEvent('download');await page.click('#review-export');
    const nextPacket=JSON.parse(await readFile(await (await nextDownload).path(),'utf8'));assert.notEqual(nextPacket.source_sha256,digest);
    assert.equal((await page.goto(base+'/programs/automation-studio.html')).status(),200);
    assert.equal(await page.locator('#flow-expert').isHidden(),true);
    const flowName=await page.locator('#flow-name').inputValue();
    await page.locator('#flow-import').setInputFiles({name:'invalid-qr.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...packet,source_project_json:packet.source_project_json+' '}))});
    await page.waitForFunction(()=>document.querySelector('#flow-status').textContent.includes('Import ungültig'));
    assert.equal(await page.locator('#flow-name').inputValue(),flowName);
    page.once('dialog',dialog=>{assert.match(dialog.message(),/QR-Prüfworkflow/);assert.ok(dialog.message().includes(digest));void dialog.accept()});
    await page.locator('#flow-import').setInputFiles({name:'qr-review.json',mimeType:'application/json',buffer:Buffer.from(packetRaw)});
    await page.waitForFunction(()=>document.querySelector('#flow-status').textContent.includes('QR-Prüfworkflow importiert'));
    assert.match(await page.locator('#flow-name').inputValue(),/^QR-Prüfung/);assert.equal(await page.locator('#flow-steps > section').count(),4);
    await page.locator('#flow-run').click();assert.equal(await page.locator('#flow-report').isDisabled(),true);
    for(let i=0;i<3;i++){assert.equal(await page.locator('#flow-print').isDisabled(),true);await page.locator('#flow-approve').waitFor({state:'visible'});page.once('dialog',dialog=>dialog.accept());await page.locator('#flow-approve').click();}
    await page.waitForFunction(()=>!document.querySelector('#flow-report').disabled);
    const reviewReport=page.waitForEvent('download');await page.locator('#flow-report').click();
    const report=JSON.parse(await readFile(await (await reviewReport).path(),'utf8'));
    assert.equal(report.status,'completed');assert.equal(report.results.at(-1).output.externalExecution,false);assert.ok(report.results.at(-1).output.records.every(r=>r.output.note.includes(digest)));
    const qrPrint=page.waitForEvent('download');await page.locator('#flow-print').click();const qrHtml=await readFile(await (await qrPrint).path(),'utf8');
    assert.ok(qrHtml.includes(digest));assert.match(qrHtml,/3 lokale Prüfschritte wurden selbst markiert/);assert.match(qrHtml,/kein Nachweis echter Scans/);assert.doesNotMatch(qrHtml,/<a\b|<script\b|<form\b/);
    await page.locator('#flow-expert-toggle').click();
    page.once('dialog',dialog=>dialog.accept());await page.locator('#flow-demo').click();await page.waitForFunction(()=>document.querySelector('#flow-status').textContent.includes('Beispiel geladen'));
    row.checks.push('QR exact source SHA-bound local import rejects byte changes; three manual gates and report without external effect; changed QR creates new digest');
   }
  }
  assert.equal((await page.goto(base+'/')).status(),200);
  await page.waitForFunction(()=>document.documentElement.dataset.funnelReady==='true');
  await page.waitForFunction(()=>{
   const heading=document.querySelector('.hero h1');
   if(!heading)return false;
   return [heading,...heading.querySelectorAll('*'),document.querySelector('.hero-copy'),document.querySelector('header')].every(e=>e&&Number(getComputedStyle(e).opacity)>=.95);
  });
  row.checks.push('hero headline and navigation visible after entrance');
  // Goal-first home entry must preserve the real Lumen scene and its explicit fallback.
  await page.waitForFunction(()=>['ready','fallback','static'].includes(document.documentElement.dataset.lumenScene),null,{timeout:45000});
  const sceneMode=await page.locator('html').getAttribute('data-lumen-scene');
  assert.equal(sceneMode,width<=760||mode==='reduced-motion'?'static':mode==='no-webgl'?'fallback':'ready');
  assert.equal(await page.locator('canvas#gl').count(),1);
  if(sceneMode==='ready')assert.ok(await page.locator('canvas#gl').evaluate(c=>{const gl=c.getContext('webgl2');return !!gl&&!gl.isContextLost()&&c.width>0&&c.height>0;}),'Lumen WebGL context available and rendered size');
  row.checks.push('Lumen scene '+sceneMode+' preserved');
  await fit('homepage');
  await page.screenshot({path:out+`/home-${width}-${mode}.png`});
  const quick=page.locator('#direkt-starten'),cards=quick.locator('.mos-quickstart-grid a');
  assert.equal(await cards.count(),4);
  assert.deepEqual(await cards.evaluateAll(links=>links.map(a=>a.getAttribute('href'))),['./business/#wirtschaftlichkeit','./programs/touchpoint-studio.html','./programs/website-builder.html','./programs/logistics-workbench.html']);
  const cols=await quick.locator('.mos-quickstart-grid').evaluate(grid=>getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length);
  assert.equal(cols,width<=520?1:width<=950?2:4);
  const primary=page.locator('.hero a[href="#direkt-starten"]');
  assert.equal(await primary.count(),1);
  await primary.focus();await page.keyboard.press('Enter');
  await page.waitForFunction(()=>{const r=document.getElementById('direkt-starten').getBoundingClientRect();return r.top>=-1&&r.top<innerHeight/2;});
  await cards.first().focus();await page.keyboard.press('Tab');
  assert.equal(await cards.nth(1).evaluate(a=>document.activeElement===a),true);
  row.checks.push('goal shortcut keyboard navigation and '+cols+'-column responsive cards');
  await fit('quickstart');
  await page.screenshot({path:out+`/goal-${width}-${mode}.png`});
  await page.locator('header a[href="#kontakt"]').first().click();
  // The current homepage uses smooth scrolling without changing the URL hash.
  await page.waitForFunction(()=>{
   const rect=document.getElementById('kontakt').getBoundingClientRect();
   return rect.top>=-1&&rect.top<innerHeight/2;
  });
  const form=page.locator('#home-contact-form');
  // Never send: exercise the configured transport with an intercepted response.
  const endpoint=await form.getAttribute('data-endpoint');
  let submissions=0;
  if(endpoint)await page.route(new URL(endpoint,base).href,route=>{submissions++;return route.fulfill({status:200,contentType:'application/json',body:'{"success":true}'});});
  await form.locator('[name=email]').fill('invalid');
  await form.locator('button[type=submit]').click();
  assert.equal(submissions,0);
  assert.equal(await form.locator('[name=email]').evaluate(e=>e.validity.valid),false);
  await form.locator('[name=email]').fill('qa@example.invalid');
  await form.locator('[name=name]').fill('Synthetische Browserprüfung');
  await form.locator('[name=message]').fill('Wareneingang als Pilot prüfen.');
  await form.locator('button[type=submit]').click();
  if(endpoint){assert.equal(submissions,1);assert.match(await page.locator('#home-form-status').textContent(),/angenommen/);}
  else{
   await page.locator('#home-mail-draft').waitFor({state:'visible'});
   const href=await page.locator('#home-mail-draft').getAttribute('href');
   assert.match(href,/^mailto:kustolga46@gmail\.com\?/);
   assert.ok(decodeURIComponent(href).includes('qa@example.invalid'));
   assert.ok(decodeURIComponent(href).includes('Wareneingang als Pilot prüfen.'));
   assert.match(await page.locator('#home-form-status').textContent(),/noch nichts übermittelt/);
  }
  row.checks.push('contact CTA, validation and draft/mock transport');
  await fit('contact');
  await page.screenshot({path:out+`/contact-${width}-${mode}.png`});
  // Four real destinations across normal and reduced-motion viewports, without
  // sending data. Native keyboard activation verifies the actual shortcut.
  const goalIndex=mode==='normal'?({375:1,768:0,1440:2}[width]):mode==='reduced-motion'&&width===768?3:null;
  if(goalIndex!==null){
   const dest=['/business/#wirtschaftlichkeit','/programs/touchpoint-studio.html','/programs/website-builder.html','/programs/logistics-workbench.html'][goalIndex];
   const expected=new URL(dest,base);await cards.nth(goalIndex).focus();await page.keyboard.press('Enter');
   await page.waitForURL(u=>u.pathname===expected.pathname&&(!expected.hash||u.hash===expected.hash));
   const target=['#wirtschaftlichkeit','#catalog','#page-form','#shift-form'][goalIndex];
   await page.locator(target).waitFor({state:'attached'});
   row.checks.push('homepage shortcut opens '+expected.pathname+' by keyboard');
  }
  assert.equal((await page.goto(base+'/design/logistics-experience.html')).status(),200);
  await page.waitForFunction(()=>document.getElementById('count').textContent==='3');
  await fit('logistics');
  assert.equal(row.threeRequests.filter(url=>url.startsWith(base+'/cinematic-assets/vendor/')).length,0,'The warehouse Three.js vendor must remain opt-in');
  const open=page.locator('#open-3d');
  if(process.env.CHAIN_EXPECT_HALL==='1')assert.equal(await open.count(),1,'Expected the warehouse opt-in on this branch');
  if(await open.count()){
   await open.click();
   if(mode==='no-webgl'){
    await page.waitForFunction(()=>document.getElementById('hall-status').textContent.includes('nicht verfügbar'));
    assert.equal(await page.locator('#hall-3d').isVisible(),false);
    row.checks.push('no-WebGL fallback');
   }else{
    await page.waitForFunction(()=>document.getElementById('hall-status').textContent.includes('geladen'));
    assert.equal(await page.locator('#hall-3d').isVisible(),true);
    assert.equal(await open.getAttribute('aria-expanded'),'true');
    row.checks.push('opt-in WebGL renders');
    const canvas=page.locator('#hall-3d');await canvas.scrollIntoViewIfNeeded();
    const rect=await canvas.boundingBox(),picked=new Set();
    for(let y=2;y<=8;y++)for(let x=1;x<=9;x++){
     const px=rect.x+rect.width*x/10,py=rect.y+rect.height*y/10;
     if(width===375)await page.touchscreen.tap(px,py);else await page.mouse.click(px,py);
     picked.add(await page.locator('#delivery-id').textContent());
    }
    assert.deepEqual([...picked].sort(),['DEMO-001','DEMO-002','DEMO-003'],'All three trucks must select the same deliveries as the HTML controls');
    await open.click();assert.equal(await canvas.isVisible(),false);
    await open.click();assert.equal(await canvas.isVisible(),true);
    row.checks.push('all three truck hit targets, close and reopen');
   }
  }else row.checks.push('2D logistics baseline');
  await page.locator('[data-dock="1"]').focus();await page.keyboard.press('Enter');
  assert.equal(await page.locator('#delivery-id').textContent(),'DEMO-002');
  assert.equal(await page.locator('[data-dock="1"]').getAttribute('aria-pressed'),'true');
  await page.locator('#target').focus();await page.keyboard.press('Home');
  assert.match(await page.locator('#gain').textContent(),/\d+ Min\./);
  const download=page.waitForEvent('download');await page.locator('#export').click();
  const csv=await download;assert.equal(csv.suggestedFilename(),'rampencontrol-erlebnisdemo.csv');
  assert.match(await readFile(await csv.path(),'utf8'),/DEMO-001/);
  await page.locator('#leitstand').scrollIntoViewIfNeeded();
  await page.screenshot({path:out+`/logistics-${width}-${mode}.png`});
  await fit('logistics interaction');
  if(await open.count()&&mode!=='no-webgl'){
   await page.locator('#hall-3d').evaluate(canvas=>{
    const gl=canvas.getContext('webgl2');
    const extension=gl?.getExtension('WEBGL_lose_context');
    if(!extension)throw Error('Context-loss fixture requires WEBGL_lose_context');
    extension.loseContext();
   });
   await page.waitForFunction(()=>document.getElementById('hall-status').textContent.includes('unterbrochen'));
   assert.equal(await page.locator('#hall-3d').isVisible(),false);
   await page.locator('[data-dock="2"]').click();
   assert.equal(await page.locator('#delivery-id').textContent(),'DEMO-003');
   row.checks.push('real WebGL context loss retains HTML controls');
  }
  await page.getByRole('link',{name:'RampenControl öffnen',exact:true}).click();
  await page.waitForURL(base+'/programs/ramp-register.html');
  assert.equal(new URL(page.url()).pathname,'/programs/ramp-register.html');
  assert.equal((await page.request.get(page.url())).status(),200);
  await page.goto(base+'/design/logistics-experience.html');
  await page.getByRole('link',{name:'Pilot anfragen',exact:true}).click();
  await page.waitForURL(base+'/#kontakt');
  assert.equal(new URL(page.url()).hash,'#kontakt');
  await page.locator('#home-contact-form').waitFor({state:'visible'});
  row.checks.push('keyboard selection, CSV export, RampenControl and contact navigation');
  // Product -> campaign -> landing: cents and identity must remain bound in the real built site.
  if((width===375||width===1440)&&mode==='normal'){
   assert.equal((await page.goto(base+'/saas/')).status(),200);
   await page.waitForFunction(()=>document.documentElement.dataset.journeyReady==='true');
   const moneyProof=await page.evaluate(async()=>{
    const {shopMargin,formatShopCents}=await import('/saas/app.mjs');
    const margins=['0.06','0.07','0.08'].map(price=>String(shopMargin({price,cost:'0.01',fees:'0.06',units:'50'}).total));
    let subCentRejected=false;try{shopMargin({price:'0.001',cost:'0',fees:'0',units:'1'})}catch{subCentRejected=true}
    return {margins,subCentRejected,negativeCent:formatShopCents(-1n)};
   });
   assert.deepEqual(moneyProof,{margins:['-50','0','50'],subCentRejected:true,negativeCent:'-0,01\u00a0€'});
   await page.locator('[data-chain=commerce]').click();
   const jf=page.locator('#journey-form'), jfField=name=>jf.locator('[name='+name+']');
   for(const [name,value] of Object.entries({product:'Musterprodukt Browser A',price:'0.07',cost:'0.01',fees:'0.06',units:'50'}))await jfField(name).fill(value);
   await jf.locator('button[type=submit]').click();
   assert.match(await page.locator('#journey-result').textContent(),/Produkt: Musterprodukt Browser A/);
   assert.match(await page.locator('#journey-result').textContent(),/Deckungsbeitrag je Einheit: 0,00/);
   await page.locator('#journey-next').click();
   assert.match(await jf.textContent(),/Wirtschaftlichkeitswarnung.*Deckungsbeitrag ist nicht positiv/);
   assert.equal(await jfField('product').inputValue(),'Musterprodukt Browser A');
   assert.equal(await jfField('product').evaluate(e=>e.readOnly),true);
   await jf.getByRole('button',{name:'Onlineshop-Produkt laden',exact:true}).click();
   assert.equal(await jfField('product').inputValue(),'Musterprodukt Browser A');
   await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.journeyReady==='true');
   assert.equal(await jfField('product').inputValue(),'Musterprodukt Browser A');
   assert.match(await jf.textContent(),/Wirtschaftlichkeitswarnung/);
   await jf.locator('button[type=submit]').click();await page.locator('#journey-next').click();
   assert.equal(await jfField('offer').inputValue(),'Musterprodukt Browser A');
   assert.equal(await jfField('offer').evaluate(e=>e.readOnly),true);
   assert.match(await jf.textContent(),/Wirtschaftlichkeitswarnung/);
   await jf.locator('button[type=submit]').click();await page.locator('#journey-next').click();
   assert.match(await page.locator('#journey-report').textContent(),/STOPP für reale Kampagnenfreigabe: nichtpositiver Deckungsbeitrag/);
   const zeroExport=page.waitForEvent('download');await page.locator('#journey-export').click();
   const zeroText=await readFile(await (await zeroExport).path(),'utf8');
   assert.match(zeroText,/Produkt: Musterprodukt Browser A/);assert.match(zeroText,/STOPP.*nichtpositiver Deckungsbeitrag/);
   assert.match(zeroText,/Briefing: Musterprodukt Browser A/);assert.match(zeroText,/Landingpage: Musterprodukt Browser A/);
   assert.match(zeroText,/Keine reale Ausführung/);
   // Test fixture only: restore an older unbound local state; never infer identity from a later draft.
   await page.evaluate(()=>localStorage.setItem('mos.saas.journey.checkpoint.v1',JSON.stringify({version:1,chain:'commerce',parts:[{values:{price:'35',cost:'12',fees:'5',units:'100'}},{values:{product:'Altes Musterprodukt',audience:'Muster',channel:'Test',goal:'Test'}},{values:{offer:'Altes Musterprodukt',problem:'Test',benefit:'Test'}}],draft:null,saved:true,assignments:{}})));
   await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.journeyReady==='true');
   assert.match(await page.locator('#journey-report').textContent(),/Produkt: nicht zugeordnet/);
   assert.match(await page.locator('#journey-report').textContent(),/STOPP.*Produktzuordnung/);
   assert.equal(await page.locator('#journey-save').isDisabled(),true);
   row.checks.push('product identity remains bound; zero-cent margin blocks real campaign; old unbound checkpoint remains clearly stopped');
   // Exact previously reproduced mismatch: the video and website must use the original campaign identity.
   await page.locator('[data-chain=creative]').click();
   for(const [name,value] of Object.entries({product:'Muster Browser Bestandsplaner',audience:'Muster Lagerleitung',channel:'YouTube',goal:'Testanfragen'}))await jfField(name).fill(value);
   await jf.locator('button[type=submit]').click();await page.locator('#journey-next').click();
   assert.equal(await jfField('topic').inputValue(),'Muster Browser Bestandsplaner');
   assert.equal(await jfField('audience').inputValue(),'Muster Lagerleitung');
   assert.equal(await jfField('topic').evaluate(e=>e.readOnly),true);
   assert.equal(await jfField('audience').evaluate(e=>e.readOnly),true);
   await jf.getByRole('button',{name:'60-Sekunden-Produktvorstellung laden',exact:true}).click();
   assert.equal(await jfField('topic').inputValue(),'Muster Browser Bestandsplaner');
   assert.equal(await jfField('audience').inputValue(),'Muster Lagerleitung');
   await jfField('duration').fill('37');
   await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.journeyReady==='true');
   assert.equal(await jfField('duration').inputValue(),'37');assert.equal(await jfField('topic').inputValue(),'Muster Browser Bestandsplaner');
   await jf.locator('button[type=submit]').click();await page.locator('#journey-next').click();
   assert.equal(await jfField('offer').inputValue(),'Muster Browser Bestandsplaner');assert.equal(await jfField('offer').evaluate(e=>e.readOnly),true);
   await jfField('benefit').fill('Muster: Bestandsabweichungen sichtbar machen');await jf.locator('button[type=submit]').click();await page.locator('#journey-next').click();
   const mediaExport=page.waitForEvent('download');await page.locator('#journey-export').click();
   const mediaText=await readFile(await (await mediaExport).path(),'utf8');
   for(const expected of ['Briefing: Muster Browser Bestandsplaner','Storyboard: Muster Browser Bestandsplaner','Landingpage: Muster Browser Bestandsplaner','Zielgruppe: Muster Lagerleitung','26–37 s','Keine reale Ausführung'])assert.ok(mediaText.includes(expected),expected);
   assert.doesNotMatch(mediaText,/STOPP/);
   await page.evaluate(()=>localStorage.setItem('mos.saas.journey.checkpoint.v1',JSON.stringify({version:1,chain:'creative',parts:[{values:{product:'Original A',audience:'Original B',channel:'YouTube',goal:'Test'}},{values:{topic:'Widerspruch',audience:'Falsche Gruppe',duration:'37'}},{values:{offer:'Anderes Angebot',problem:'Test',benefit:'Test'}}],draft:null,saved:true,assignments:{}})));
   await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.journeyReady==='true');
   assert.match(await page.locator('#journey-report').textContent(),/STOPP.*Briefing/);assert.match(await page.locator('#journey-report').textContent(),/Widerspruch/);
   assert.match(await page.locator('#journey-pilot').textContent(),/STOPP.*Briefing/);
   assert.equal(await page.locator('#journey-save').isDisabled(),true);
   row.checks.push('creative briefing identity and audience bound through storyboard and website; legacy contradictory drafts explicitly stopped');
   // Advisor -> pilot preserves exact reviewed inputs once, without exposing problem/goal in the URL.
   assert.equal((await page.goto(base+'/jarvis/')).status(),200);
   await page.getByRole('button',{name:'Unternehmensberatung',exact:true}).click();
   const advisor=page.locator('#advisor[data-ready=true]');await advisor.waitFor({state:'visible'});
   const af=name=>advisor.locator('[name='+name+']');
   await af('sector').selectOption('industrie');await af('service').selectOption('logistik');
   await af('problem').fill('Muster Browser doppelte Lieferscheine');
   await af('goal').fill('Muster Browser weniger Nacharbeit');
   await advisor.locator('details summary').click();
   for(const [name,value] of [['volume','900'],['current','8.25'],['target','5'],['rate','32']])await af(name).fill(value);
   await advisor.locator('#advisor-run').click();
   assert.match(await advisor.locator('#advisor-brief').inputValue(),/48,75 Std/);
   await page.getByRole('link',{name:'Pilot konfigurieren ↗',exact:true}).click();
   await page.getByRole('button',{name:'Beratungsdaten übernehmen',exact:true}).waitFor();
   assert.ok(!page.url().includes('Lieferscheine'));assert.ok(!page.url().includes('Nacharbeit'));
   const pilotForm=page.locator('#pilot-form'),pf=name=>pilotForm.locator('[name='+name+']');
   assert.equal(await pf('problem').inputValue(),'');assert.equal(await pf('volumen').inputValue(),'');
   assert.equal(await page.evaluate(()=>sessionStorage.getItem('mos.advisor.pilot.v1')),null);
   await page.getByRole('button',{name:'Beratungsdaten übernehmen',exact:true}).click();
   assert.equal(await pf('problem').inputValue(),'Muster Browser doppelte Lieferscheine');assert.equal(await pf('ziel').inputValue(),'Muster Browser weniger Nacharbeit');
   assert.equal(await pf('volumen').inputValue(),'900');assert.equal(await pf('minuten').inputValue(),'8.25');
   await page.getByRole('button',{name:'Projektbrief erstellen',exact:true}).click();assert.match(await page.locator('#brief').inputValue(),/48,75 Std/);
   const advDownload=page.waitForEvent('download');await page.getByRole('button',{name:'Als Textdatei speichern',exact:true}).click();
   const advText=await readFile(await (await advDownload).path(),'utf8');assert.match(advText,/Muster Browser doppelte Lieferscheine/);assert.match(advText,/48,75 Std/);
   await pf('ziel').fill('Muster Browser Ziel korrigiert');assert.equal(await page.locator('#brief-download').isDisabled(),true);
   await page.getByRole('button',{name:'Projektbrief erstellen',exact:true}).click();assert.doesNotMatch(await page.locator('#brief').inputValue(),/48,75 Std/);
   await page.reload();await page.getByRole('button',{name:'Beratungsdaten übernehmen',exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Beratungsdaten übernehmen',exact:true}).isDisabled(),true);
   row.checks.push('advisor same-tab transfer: review, precise fields, exact export, edit invalidation, one-time receipt and no data in URL');
  }
  assert.equal((await page.goto(base+'/lab/learning-pilot.html')).status(),200);
  await fit('learning pilot');
  await page.locator('[data-station="formats"]').focus();await page.keyboard.press('Enter');
  assert.match(await page.locator('#station-title').textContent(),/passenden Format/);
  await page.locator('[data-station="consultation"]').click();
  assert.equal(await page.locator('#journey-progress').getAttribute('max'),'3');
  assert.equal(await page.locator('#journey-progress').evaluate(e=>e.value),3);
  assert.equal(await page.locator('#journey-progress').textContent(),'3 von 3');
  assert.equal(await page.locator('#journey-progress').getAttribute('aria-valuetext'),'3 von 3 Stationen besucht');
  await page.locator('#pilot-brand').fill('Browser Test Akademie');
  await page.locator('#pilot-form button[type=submit]').click();
  await page.locator('#pilot-preview').waitFor({state:'visible'});
  assert.match(await page.locator('#pilot-preview').getAttribute('srcdoc'),/Browser Test Akademie/);
  assert.equal(await page.locator('#pilot-preview').getAttribute('sandbox'),'');
  // srcdoc inherits the parent CSP. Check rendered CSS, not just generated markup.
  const previewMain=page.frameLocator('#pilot-preview').locator('main');
  await previewMain.waitFor({state:'visible'});
  assert.equal(await previewMain.evaluate(e=>getComputedStyle(e).maxWidth),'1000px','Generated preview styling must actually render');
  const htmlDownload=page.waitForEvent('download');await page.locator('#pilot-download').click();
  const exported=await htmlDownload;assert.equal(exported.suggestedFilename(),'maschine-os-lernraum-entwurf.html');
  assert.match(await readFile(await exported.path(),'utf8'),/Browser Test Akademie/);
  const learningProjectDownload=page.waitForEvent('download');await page.locator('#pilot-project-download').click();
  const learningProjectFile=await learningProjectDownload;
  assert.equal(learningProjectFile.suggestedFilename(),'maschine-os-lernraum-projekt.json');
  const learningProjectText=await readFile(await learningProjectFile.path(),'utf8');
  const learningProject=JSON.parse(learningProjectText);
  assert.equal(learningProject.version,1);assert.equal(learningProject.page.layout,'funnel');
  assert.equal(learningProject.page.brand,'Browser Test Akademie');
  assert.equal(learningProject.page.audience,'Bildungsträger und Weiterbildungseinrichtungen');
  assert.equal(Object.hasOwn(learningProject.page,'minorsInvolved'),false);

  await page.locator('#pilot-brand').fill('Andere Akademie');
  assert.equal(await page.locator('#pilot-download').isDisabled(),true);
  assert.equal(await page.locator('#pilot-project-download').isDisabled(),true);
  assert.equal(await page.locator('#pilot-preview').isVisible(),false);
  await fit('learning pilot interaction');await page.screenshot({path:out+`/learning-pilot-${width}-${mode}.png`});
  row.checks.push('learning stations accessible progress, local generator, isolated preview, HTML/project export, invalidation');
  assert.equal((await page.goto(base+'/business/#wirtschaftlichkeit')).status(),200);
  await page.waitForFunction(()=>document.documentElement.dataset.businessReady==='true');
  const roi=page.locator('#roi'), values={volume:'900',before:'12',after:'9',rate:'32',monthly:'120',setup:'2640'};
  for(const [key,value] of Object.entries(values))await roi.locator('[name="'+key+'"]').fill(value);
  assert.match(await page.locator('#hours').textContent(),/45 Std/);
  assert.match(await page.locator('#net').textContent(),/1\.320,00/);
  assert.equal(await page.locator('#payback').textContent(),'2 Monate');
  await roi.locator('[name=after]').fill('15');
  assert.match(await page.locator('#hours').textContent(),/-45 Std/);
  assert.match(await page.locator('#net').textContent(),/-1\.560,00/);
  assert.match(await page.locator('#payback').textContent(),/Kein positiver/);
  await roi.locator('[name=volume]').fill('');
  assert.equal(await page.locator('#hours').textContent(),'–');
  assert.equal(await roi.locator('[name=volume]').getAttribute('aria-invalid'),'true');
  await roi.locator('[name=volume]').fill('900');
  await roi.locator('[name=monthly]').fill('-120');
  assert.equal(await page.locator('#net').textContent(),'–');
  assert.equal(await roi.locator('[name=monthly]').getAttribute('aria-invalid'),'true');
  assert.match(await page.locator('#payback').textContent(),/gültigen/);
  await roi.locator('[name=monthly]').fill('120.25');
  assert.equal(await roi.locator('[name=monthly]').getAttribute('aria-invalid'),null);
  assert.match(await page.locator('#net').textContent(),/-1\.560,25/);
  await roi.locator('[name=after]').fill('9');
  await roi.locator('[name=monthly]').fill('120');
  const roiDownload=page.waitForEvent('download');await page.locator('#roi-brief-download').click();
  const roiFile=await roiDownload;
  assert.equal(roiFile.suggestedFilename(),'MASCHINE-OS-Wirtschaftlichkeit.json');
  const roiBody=JSON.parse(await readFile(await roiFile.path(),'utf8'));
  assert.deepEqual(roiBody,{protocol:'mos_roi_briefing_v1',authority:'none',effect:'none',input:{volume:900,before:12,after:9,rate:32,monthly:120,setup:2640}});
  await roi.locator('[name=volume]').fill('');
  assert.equal(await page.locator('#roi-brief-download').isDisabled(),true);
  await roi.locator('[name=volume]').fill('900');
  await roi.scrollIntoViewIfNeeded();
  await page.screenshot({path:out+`/roi-${width}-${mode}.png`});
  row.checks.push('ROI valid, slower pilot, missing and negative inputs, recovery with decimal currency');
  assert.equal((await page.goto(base+'/business/pilot.html')).status(),200);
  const pilotForm=page.locator('#pilot-form');
  assert.equal(await pilotForm.getAttribute('method'),'dialog');
  await pilotForm.locator('[name=branche]').selectOption({label:'Industrie & Logistik'});
  await pilotForm.locator('[name=projekt]').selectOption({label:'Logistik & Warenfluss'});
  assert.equal(await page.locator('#pilot-scope-options input[type=checkbox]').count(),3);
  await page.locator('[data-pilot-test=wareneingang]').check();await page.locator('[data-pilot-test=uebergabe]').check();
  assert.match(await page.locator('#pilot-scope-status').textContent(),/2 Prüfschritte ausgewählt – noch nicht durchgeführt/);
  await pilotForm.locator('[name=volumen]').fill('300');
  await pilotForm.locator('[name=minuten]').fill('7');
  await page.locator('#pilot-roi-file').setInputFiles(await roiFile.path());
  await page.waitForFunction(()=>!document.querySelector('#pilot-roi-apply').disabled);
  assert.equal(await pilotForm.locator('[name=volumen]').inputValue(),'300');
  assert.match(await page.locator('#pilot-roi-review').textContent(),/1\.320,00/);
  await page.locator('#pilot-roi-apply').click();
  assert.equal(await pilotForm.locator('[name=volumen]').inputValue(),'900');
  assert.equal(await pilotForm.locator('[name=minuten]').inputValue(),'12');

  await pilotForm.locator('[name=problem]').fill('Synthetische Prüfung');
  await pilotForm.locator('[name=ziel]').fill('Soll-Ist-Abgleich');
  await pilotForm.locator('button[type=submit]').click();
  await page.locator('#pilot-result').waitFor({state:'visible'});
  assert.match(await page.locator('#brief').inputValue(),/Vorgänge\/Monat: 900/);
  assert.match(await page.locator('#brief').inputValue(),/Modellrechnung[\s\S]*1\.320,00/);
  await pilotForm.locator('[name=volumen]').fill('1200');
  assert.equal(await page.locator('#pilot-result').isVisible(),false);
  assert.equal(await page.locator('#brief-copy').isDisabled(),true);
  assert.equal(await page.locator('#brief-download').isDisabled(),true);assert.equal(await page.locator('#brief-crm-transfer').isDisabled(),true);
  assert.equal(await page.locator('#brief').inputValue(),'');
  assert.match(await page.locator('#brief-status').textContent(),/Eingaben geändert/);
  await pilotForm.locator('button[type=submit]').click();
  assert.match(await page.locator('#brief').inputValue(),/Vorgänge\/Monat: 1200/);
  assert.doesNotMatch(await page.locator('#brief').inputValue(),/1\.320,00/);
  const briefDownload=page.waitForEvent('download');await page.locator('#brief-download').click();
  const briefFile=await briefDownload;
  assert.equal(briefFile.suggestedFilename(),'MASCHINE-OS-Pilotbrief.txt');
  assert.equal(await readFile(await briefFile.path(),'utf8'),await page.locator('#brief').inputValue());
  row.checks.push('ROI local file export, reviewed import, recomputed pilot brief, stale invalidation, exact regenerated download');
  // Actual reviewed QR receipt from the existing built Studio library, not a
  // fabricated input schema. The original source stays local and is not imported.
  const qrRaw=await page.evaluate(async()=>{
   const qr=await import('/programs/touchpoint-review.mjs'),web=await import('/programs/website-handoff.mjs');
   const source=JSON.stringify({schema:'mos-qr-touchpoint-v1',status:'local_draft',idea_id:71,brand:'Musterlager Nord',headline:'Rampen-Anmeldung vorbereiten',target_url:'https://example.invalid/rampen-anmeldung',theme:'dark',external_effect:false,publish_authorized:false},null,2);
   const idea={id:71,category:'Lager, Logistik & Industrie',title:'Rampen-Anmeldung',format:'Tor-Schild',experience:'Anlieferart und Slot sicher anfragen, keine Buchung ohne Prüfung',measure:'Vollständige Rampenanfragen'};
   const packet=await qr.buildTouchpointWebsite(source,()=>idea);
   return JSON.stringify(await web.createQrFunnelReviewReceipt(JSON.stringify(packet,null,2),packet.page,'Lagerleitung',false,true),null,2);
  });
  const qrPacket=JSON.parse(qrRaw),qrFile=raw=>({name:'qr-funnel-quellnachweis.json',mimeType:'application/json',buffer:Buffer.from(raw)});
  assert.equal(qrPacket.integrity_sha256,'sha256:d34e7b653a2864d86f0aa74d68fab70319d21dba02ac0d8f7c649ce1c5c98d42','real built Studio receipt must match the source-stage golden fixture');
  assert.equal(await page.locator('#pilot-qr-apply').isDisabled(),true);
  await page.locator('#pilot-qr-file').setInputFiles(qrFile(JSON.stringify({...qrPacket,execution_authorized:true},null,2)));
  await page.waitForFunction(()=>document.querySelector('#pilot-qr-status').textContent.includes('ungültig'));
  assert.equal(await page.locator('#pilot-qr-apply').isDisabled(),true);assert.equal(await page.locator('#brief').inputValue(),await readFile(await briefFile.path(),'utf8'));
  await page.evaluate(()=>{const original=crypto.subtle.digest.bind(crypto.subtle);crypto.subtle.digest=(...args)=>new Promise(resolve=>{window.releaseQrPilot=async()=>{crypto.subtle.digest=original;resolve(await original(...args));};});});
  await page.locator('#pilot-qr-file').setInputFiles(qrFile(qrRaw));await page.waitForFunction(()=>typeof window.releaseQrPilot==='function');
  await pilotForm.locator('[name=problem]').fill('Synthetische Prüfung ergänzt');await page.evaluate(async()=>{await window.releaseQrPilot();await new Promise(r=>setTimeout(r,60));});
  assert.equal(await page.locator('#pilot-qr-apply').isDisabled(),true);assert.match(await page.locator('#pilot-qr-status').textContent(),/Eingaben geändert/);
  await page.locator('#pilot-qr-file').setInputFiles(qrFile(qrRaw));await page.waitForFunction(()=>!document.querySelector('#pilot-qr-apply').disabled);
  assert.match(await page.locator('#pilot-qr-review').textContent(),/Lagerleitung/);
  // Exercise an unchanged deferred commit explicitly, then retain the real
  // focused-field -> Apply click sequence that exposed the browser defect.
  await pilotForm.locator('[name=problem]').evaluate(el=>el.dispatchEvent(new Event('change',{bubbles:true})));
  assert.equal(await page.locator('#pilot-qr-apply').isEnabled(),true,'unchanged deferred field commit must preserve reviewed QR file');
  await page.locator('#pilot-qr-apply').click();
  assert.match(await page.locator('#pilot-qr-status').textContent(),/QR-Konzept lokal übernommen/);assert.equal(await page.locator('#brief-download').isDisabled(),true);
  assert.equal(await pilotForm.locator('[name=volumen]').inputValue(),'1200');assert.equal(await pilotForm.locator('[name=minuten]').inputValue(),'12');
  await pilotForm.locator('button[type=submit]').click();await page.locator('#pilot-result').waitFor({state:'visible'});
  const qrBrief=await page.locator('#brief').inputValue();assert.match(qrBrief,/QR-Konzept – getrennte/);assert.match(qrBrief,/Vollständige Rampenanfragen/);assert.match(qrBrief,/Keine gemessene Wirkung/);
  assert.ok(qrBrief.includes(qrPacket.source_project_sha256));assert.ok(qrBrief.includes(qrPacket.integrity_sha256));assert.doesNotMatch(qrBrief,/example\.invalid|1\.320,00/);
  const qrBriefDownload=page.waitForEvent('download');await page.locator('#brief-download').click();assert.equal(await readFile(await(await qrBriefDownload).path(),'utf8'),qrBrief);
  assert.equal(await page.locator('#brief-report').isEnabled(),true);
  const reportDownload=page.waitForEvent('download');await page.locator('#brief-report').click();const reportFile=await reportDownload,reportHtml=await readFile(await reportFile.path(),'utf8');
  assert.equal(reportFile.suggestedFilename(),'MASCHINE-OS-Kunden-Pilotbrief.html');assert.doesNotMatch(reportHtml,/example\.invalid|https?:\/\/|<script\b|<form\b|<iframe\b/);
  const reportPage=await context.newPage(),reportRequests=[];reportPage.on('pageerror',e=>row.errors.push(e.message));reportPage.on('request',r=>{if(/^https?:/.test(r.url()))reportRequests.push(r.url())});
  await reportPage.setContent(reportHtml);await reportPage.getByRole('heading',{name:'Logistik & Warenfluss',exact:true}).waitFor();assert.match(await reportPage.locator('main').textContent(),/Vollständige Rampenanfragen/);assert.match(await reportPage.locator('main').textContent(),/1200|1\.200/);
  assert.match(await reportPage.locator('main').textContent(),/Ausgewählte Pilotprüfungen · noch nicht durchgeführt/);
  assert.match(await reportPage.locator('main').textContent(),/Wareneingang abstimmen/);assert.match(await reportPage.locator('main').textContent(),/Schichtübergabe strukturieren/);assert.doesNotMatch(await reportPage.locator('main').textContent(),/Bestandsabweichung prüfen/);
  assert.match(qrBrief,/Vorgeschlagene Pilotprüfungen – ausgewählt, noch nicht durchgeführt/);
  assert.match(await reportPage.locator('main').textContent(),/Keine validierten Messwerte/);assert.doesNotMatch(await reportPage.locator('main').textContent(),/1\.320,00/);
  assert.ok(await reportPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'pilot customer brief overflows viewport');
  if(mode==='normal'){const pdf=await reportPage.pdf({preferCSSPageSize:true,printBackground:true});assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1,'pilot customer A4 should fit one page');await reportPage.emulateMedia({media:'print'});assert.equal(await reportPage.locator('.provenance').isHidden(),true);}
  assert.deepEqual(reportRequests,[]);await reportPage.close();
  // Current reviewed source invalidates an asynchronous report when the
  // manual fields change during local proof hashing.
  await page.evaluate(()=>{delete window.releaseQrPilot;const original=crypto.subtle.digest.bind(crypto.subtle);crypto.subtle.digest=(...args)=>new Promise(resolve=>{window.releaseQrPilot=async()=>{crypto.subtle.digest=original;resolve(await original(...args));};});});
  const oldReports=[],trackReport=d=>oldReports.push(d);page.on('download',trackReport);await page.locator('#brief-report').click();await page.waitForFunction(()=>typeof window.releaseQrPilot==='function');
  await page.locator('[data-pilot-test=wareneingang]').uncheck();await page.evaluate(async()=>{await window.releaseQrPilot();await new Promise(r=>setTimeout(r,60));});
  assert.equal(oldReports.length,0);page.off('download',trackReport);assert.equal(await page.locator('#brief-report').isDisabled(),true);
  await pilotForm.locator('button[type=submit]').click();assert.equal(await page.locator('#brief-report').isEnabled(),true);
  assert.doesNotMatch(await page.locator('#brief').inputValue(),/Wareneingang abstimmen/);assert.match(await page.locator('#brief').inputValue(),/Schichtübergabe strukturieren/);
  await pilotForm.locator('[name=projekt]').selectOption({label:'Webseiten & Funnel'});assert.equal(await page.locator('#brief-report').isDisabled(),true);assert.equal(await page.locator('#pilot-scope-options input:checked').count(),0);assert.equal(await page.locator('[data-pilot-test=ansicht]').count(),1);
  await pilotForm.locator('[name=projekt]').selectOption({label:'Logistik & Warenfluss'});assert.equal(await page.locator('#pilot-scope-options input:checked').count(),0);await page.locator('[data-pilot-test=wareneingang]').check();await page.locator('[data-pilot-test=uebergabe]').check();await pilotForm.locator('button[type=submit]').click();
  await page.locator('[data-pilot-test=wareneingang]').evaluate(el=>{el.checked=false;});await page.locator('#brief-report').click();assert.equal(await page.locator('#brief-report').isDisabled(),true);assert.equal(await page.locator('#pilot-result').isVisible(),false);
  await page.locator('[data-pilot-test=wareneingang]').check();await pilotForm.locator('button[type=submit]').click();assert.equal(await page.locator('#brief-report').isEnabled(),true);

  const obs=page.locator('#pilot-observations'),obsButton=page.locator('#pilot-observation-download');
  assert.equal(await obs.isVisible(),true);assert.equal(await obs.locator('fieldset').count(),2);
  assert.equal(await obs.locator('[data-pilot-observation-status=wareneingang]').inputValue(),'unchecked');
  await obs.locator('[data-pilot-observation-status=wareneingang]').selectOption('pass');assert.equal(await obsButton.isDisabled(),true);
  await obs.locator('[data-pilot-observation-note=wareneingang]').fill('24 erwartet, 22 erhalten; sichtbare Differenz.');
  assert.equal(await obsButton.isEnabled(),true);
  const observationDownload=page.waitForEvent('download');await obsButton.click();const observationFile=await observationDownload,receipt=JSON.parse(await readFile(await observationFile.path(),'utf8'));
  assert.equal(observationFile.suggestedFilename(),'MASCHINE-OS-Pilotbeobachtungen.json');assert.equal(receipt.rows.length,2);
  assert.equal(receipt.rows[0].status,'pass');assert.equal(receipt.rows[1].status,'unchecked');assert.equal(receipt.independent_execution_verified,false);assert.equal(receipt.customer_acceptance,false);assert.equal(receipt.external_effect,false);
  assert.match(receipt.source_sha256,/^[a-f0-9]{64}$/);assert.doesNotMatch(JSON.stringify(receipt),/example\.invalid|Vollständige Rampenanfragen/);
  assert.doesNotMatch(await page.locator('#brief').inputValue(),/sichtbare Differenz/);
  const observationReportButton=page.locator('#pilot-observation-report');assert.equal(await observationReportButton.isEnabled(),true);
  const ownReportDownload=page.waitForEvent('download');await observationReportButton.click();const ownReportFile=await ownReportDownload,ownReport=await readFile(await ownReportFile.path(),'utf8');
  assert.equal(ownReportFile.suggestedFilename(),'MASCHINE-OS-Pilotbeobachtungen.html');
  assert.match(ownReport,/Bestanden · eigene Beobachtung/);assert.match(ownReport,/Noch nicht geprüft/);
  assert.match(ownReport,/24 erwartet, 22 erhalten; sichtbare Differenz\./);assert.match(ownReport,/nicht unabhängig geprüft/);assert.match(ownReport,new RegExp(receipt.source_sha256));
  assert.doesNotMatch(ownReport,/Bestandsabweichung prüfen|example\.invalid|Vollständige Rampenanfragen|<script\b|<form\b|<iframe\b|https?:\/\//);
  const ownReportPage=await context.newPage(),ownRequests=[];ownReportPage.on('request',req=>{if(/^https?:/.test(req.url()))ownRequests.push(req.url());});
  await ownReportPage.setContent(ownReport);assert.equal(await ownReportPage.locator('article').count(),2);assert.equal(await ownReportPage.locator('h1').textContent(),'Eigene Pilotbeobachtungen');
  const nextWork=ownReportPage.locator('.followup li');
  assert.equal(await nextWork.count(),2);assert.equal(await nextWork.nth(0).getAttribute('data-status'),'unchecked');assert.equal(await nextWork.nth(1).getAttribute('data-status'),'pass');
  assert.match(await nextWork.nth(0).textContent(),/Schichtübergabe strukturieren[\s\S]*Testdaten und Freigabe klären/);assert.match(await nextWork.nth(1).textContent(),/Wareneingang abstimmen[\s\S]*Nachweis gegenprüfen/);
  assert.match(await ownReportPage.locator('.followup').textContent(),/keine Aufgaben erstellt oder abgeschlossen/);
  const ownPdf=await ownReportPage.pdf({preferCSSPageSize:true,printBackground:true});
  assert.equal((ownPdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1,'representative two-row observation report fits one A4 page');
  await ownReportPage.emulateMedia({media:'print'});assert.equal(await ownReportPage.locator('.provenance').isVisible(),false);assert.equal(ownRequests.length,0);await ownReportPage.close();

  await page.evaluate(()=>{delete window.releaseObservation;const original=crypto.subtle.digest.bind(crypto.subtle);crypto.subtle.digest=(...args)=>new Promise(resolve=>{window.releaseObservation=async()=>{crypto.subtle.digest=original;resolve(await original(...args));};});});
  const oldObservationFiles=[],trackObservation=d=>oldObservationFiles.push(d);page.on('download',trackObservation);await obsButton.click();await page.waitForFunction(()=>typeof window.releaseObservation==='function');
  await obs.locator('[data-pilot-observation-note=wareneingang]').fill('Andere Beobachtung.');await page.evaluate(async()=>{await window.releaseObservation();await new Promise(r=>setTimeout(r,60));});
  assert.equal(oldObservationFiles.length,0);page.off('download',trackObservation);
  await page.evaluate(()=>{delete window.releaseObservation;const original=crypto.subtle.digest.bind(crypto.subtle);crypto.subtle.digest=(...args)=>new Promise(resolve=>{window.releaseObservation=async()=>{crypto.subtle.digest=original;resolve(await original(...args));};});});
  page.on('download',trackObservation);await observationReportButton.click();await page.waitForFunction(()=>typeof window.releaseObservation==='function');
  await obs.locator('[data-pilot-observation-note=wareneingang]').fill('Nochmals geänderte Beobachtung.');await page.evaluate(async()=>{await window.releaseObservation();await new Promise(r=>setTimeout(r,60));});
  assert.equal(oldObservationFiles.length,0);page.off('download',trackObservation);

  await page.locator('[data-pilot-test=wareneingang]').uncheck();assert.equal(await obs.isVisible(),false);await page.locator('[data-pilot-test=wareneingang]').check();await pilotForm.locator('button[type=submit]').click();
  assert.equal(await obs.locator('[data-pilot-observation-status=wareneingang]').inputValue(),'unchecked');assert.equal(await obs.locator('[data-pilot-observation-note=wareneingang]').inputValue(),'');
  row.checks.push('Manual pilot observation export exact; no automatic pass; stale and changed scope invalidate');
  await fit('QR pilot review and brief');
  await page.locator('#pilot-qr-remove').click();assert.equal(await page.locator('#brief-download').isDisabled(),true);await pilotForm.locator('button[type=submit]').click();assert.doesNotMatch(await page.locator('#brief').inputValue(),/QR-Konzept – getrennte/);
  // A real changed field even without an input/change event must revoke the
  // pending review when Apply rechecks the captured state.
  await page.locator('#pilot-qr-file').setInputFiles(qrFile(qrRaw));await page.waitForFunction(()=>!document.querySelector('#pilot-qr-apply').disabled);
  await pilotForm.locator('[name=problem]').evaluate(el=>{el.value='Synthetische Prüfung neu';});
  await page.locator('#pilot-qr-apply').click();assert.equal(await page.locator('#pilot-qr-apply').isDisabled(),true);assert.match(await page.locator('#pilot-qr-status').textContent(),/Eingaben geändert/);
  assert.equal(await page.locator('#pilot-qr-applied').textContent(),'');
  // Keep the accepted QR context when checking the original CRM handoff below;
  // source free text and target never cross into the CRM draft.
  await page.locator('#pilot-qr-file').setInputFiles(qrFile(qrRaw));await page.waitForFunction(()=>!document.querySelector('#pilot-qr-apply').disabled);await page.locator('#pilot-qr-apply').click();
  row.checks.push('QR receipt verified, explicit reference, stale/tamper rejection, exact pilot file, no invented values');

  if(width===1440&&mode==='normal'){
   // Actual ROI file is reviewed and re-applied, not inferred from the text.
   await page.locator('#pilot-roi-file').setInputFiles(await roiFile.path());await page.waitForFunction(()=>!document.querySelector('#pilot-roi-apply').disabled);
   await page.locator('#pilot-roi-apply').click();await pilotForm.locator('button[type=submit]').click();
   assert.equal(await page.locator('#brief-crm-transfer').isDisabled(),false);
   const modelReportDownload=page.waitForEvent('download');await page.locator('#brief-report').click();const modelReport=await readFile(await(await modelReportDownload).path(),'utf8');
   assert.match(modelReport,/Optionale Modellrechnung/);assert.match(modelReport,/1\.320,00/);assert.match(modelReport,/Vollständige Rampenanfragen/);assert.match(modelReport,/Modell, keine gemessene Wirkung/);
   const modelReportPage=await context.newPage();await modelReportPage.setContent(modelReport);const modelPdf=await modelReportPage.pdf({preferCSSPageSize:true,printBackground:true});assert.equal((modelPdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1,'pilot customer A4 with QR and model should fit one page');await modelReportPage.close();
   const prior=await page.evaluate(()=>localStorage.getItem('mos.program.crm.v1'));
   if(prior===null){
    const samplePage=await context.newPage();samplePage.on('pageerror',e=>row.errors.push(e.message));assert.equal((await samplePage.goto(base+'/programs/crm.html')).status(),200);await samplePage.locator('#crm-demo').click();await samplePage.close();
   }
   const crmBefore=await page.evaluate(()=>localStorage.getItem('mos.program.crm.v1'));
   const urlWait=page.waitForURL(u=>u.pathname==='/programs/crm.html');await page.locator('#brief-crm-transfer').click();await urlWait;
   await page.locator('#crm-pilot-apply').waitFor({state:'visible'});await page.waitForFunction(()=>!document.querySelector('#crm-pilot-apply').disabled);
   const pilotPreview=await page.locator('#crm-pilot-preview').textContent();
   assert.match(pilotPreview,/45 Std/);assert.match(pilotPreview,/1\.320,00/);assert.doesNotMatch(pilotPreview,/Synthetische Prüfung|Soll-Ist-Abgleich|Lagerleitung|QR-Konzept|Rampen-Anmeldung|Wareneingang abstimmen|Schichtübergabe strukturieren/);
   assert.equal(await page.locator('#crm-form [name=service]').inputValue(),'');
   assert.equal(await page.evaluate(()=>localStorage.getItem('mos.program.crm.v1')),crmBefore);
   const sourceSha=pilotPreview.match(/sha256:[a-f0-9]{64}/)?.[0];assert.ok(sourceSha);
   await page.locator('#crm-pilot-apply').click();await page.waitForFunction(()=>document.querySelector('#crm-form [name=service]').value==='Logistik & Warenfluss');
   assert.equal(await page.locator('#crm-form [name=company]').inputValue(),'');assert.equal(await page.locator('#crm-form [name=netCents]').inputValue(),'');assert.equal(await page.locator('#crm-form [name=costCents]').inputValue(),'');
   assert.equal(await page.locator('#crm-form [name=stage]').inputValue(),'lead');assert.match(await page.locator('#crm-form [name=note]').inputValue(),new RegExp(sourceSha));
   assert.equal(await page.evaluate(()=>localStorage.getItem('mos.program.crm.v1')),crmBefore);assert.equal(await page.evaluate(()=>sessionStorage.getItem('mos.pilot.crm.v1')),null);
   assert.equal(new URL(page.url()).searchParams.has('pilot'),false);
   await page.reload();assert.equal(await page.locator('#crm-pilot-review').isHidden(),true);assert.equal(await page.locator('#crm-form [name=service]').inputValue(),'');assert.equal(await page.evaluate(()=>localStorage.getItem('mos.program.crm.v1')),crmBefore);
   if(prior===null){page.once('dialog',d=>d.accept());await page.locator('#crm-clear').click();}
   row.checks.push('Reviewed ROI-to-pilot exact projection transfers one time to a blank, unsaved CRM lead; existing rows preserved, no private text or price');
  }
  assert.equal((await page.goto(base+'/programs/website-builder.html')).status(),200);
  if(width===1440&&mode==='normal'){
   page.once('dialog',dialog=>dialog.accept()); // replace only the isolated demonstration editor
   await page.locator('#import-project').setInputFiles(await learningProjectFile.path());
   await page.waitForFunction(()=>document.querySelector('#page-form [name=brand]').value==='Browser Test Akademie'&&!document.querySelector('#download-project').disabled);
   assert.equal(await page.locator('#page-form [name=audience]').inputValue(),'Bildungsträger und Weiterbildungseinrichtungen');
   assert.equal(await page.locator('#page-form [name=layout]').inputValue(),'funnel');
   assert.equal(await page.locator('#funnel-minors').inputValue(),'');
   assert.equal(await page.locator('#download-funnel-brief').isDisabled(),true);
   const recreated=page.waitForEvent('download');await page.locator('#download-html').click();
   assert.equal(await readFile(await (await recreated).path(),'utf8'),await readFile(await exported.path(),'utf8'));
   // A previous file read may finish only after a newer local edit. It must not be applied or ask to replace.
   const race=await page.evaluate(async(raw)=>{
    const picker=document.querySelector('#import-project'),brand=document.querySelector('#page-form [name=brand]');
    let release,prompts=0;const oldConfirm=window.confirm;window.confirm=()=>{prompts++;return true;};
    try{
     Object.defineProperty(picker,'files',{configurable:true,value:[{size:raw.length,text:()=>new Promise(r=>release=r)}]});
     picker.dispatchEvent(new Event('change',{bubbles:true}));
     brand.value='Neuere synthetische Eingabe';brand.dispatchEvent(new Event('input',{bubbles:true}));
     release(raw);await Promise.resolve();await Promise.resolve();
     return {brand:brand.value,prompts,status:document.querySelector('#builder-status').textContent};
    }finally{delete picker.files;window.confirm=oldConfirm;}
   },learningProjectText);
   assert.equal(race.brand,'Neuere synthetische Eingabe');assert.equal(race.prompts,0);assert.match(race.status,/Daten geändert.*nicht übernommen/);
   page.once('dialog',dialog=>dialog.accept());await page.locator('#load-page-demo').click();
   row.checks.push('learning editable file imported to website editor, HTML byte parity, minors choice remains explicit, delayed import rejected after newer edit');
  }
  const handoff=page.locator('#mos-handoff'),handoffSave=page.locator('#mos-handoff-download'),handoffMake=page.locator('#mos-handoff-build');
  await handoffMake.click();
  await page.waitForFunction(()=>!document.querySelector('#mos-handoff-download').disabled);
  assert.match(await handoff.textContent(),/nur lokal vorbereitet/);
  const titleField=page.getByRole('textbox',{name:'Überschrift',exact:true});
  await titleField.fill('Synthetischer neuer Testentwurf');
  await page.waitForFunction(()=>document.querySelector('#mos-handoff-download').disabled&&document.querySelector('#mos-handoff').dataset.state==='stale');
  assert.match(await handoff.textContent(),/neu vorbereiten/);
  const audienceField=page.getByRole('textbox',{name:'Zielgruppe für Übergabe (optional)',exact:true});
  await audienceField.fill('Muster Lagerleitung');
  await page.getByRole('button',{name:'HTML-Entwurf erzeugen',exact:true}).click();
  await handoffMake.click();
  await page.waitForFunction(()=>!document.querySelector('#mos-handoff-download').disabled);
  const handoffDownload=page.waitForEvent('download');await handoffSave.click();
  const handoffFile=await handoffDownload;
  const envelope=JSON.parse(await readFile(await handoffFile.path(),'utf8'));
  assert.equal(envelope.mode,'draft_only');assert.equal(envelope.effect,'none');
  assert.equal(envelope.input.landingDraft.topic,'Synthetischer neuer Testentwurf');
  assert.equal(envelope.input.landingDraft.audience,'Muster Lagerleitung');
  assert.match(envelope.integrity,/^sha256:[a-f0-9]{64}$/);
  row.checks.push('website handoff snapshot invalidation and exact locally regenerated draft-only envelope');
  const pageLayout=page.locator('#page-form [name=layout]');
  await pageLayout.selectOption('funnel');
  await page.waitForFunction(()=>document.querySelector('#mos-handoff-download').disabled);
  await page.getByRole('button',{name:'HTML-Entwurf erzeugen',exact:true}).click();
  const funnelFourth=page.frameLocator('#preview').getByText('Schritt 4 von 4',{exact:true});
  await funnelFourth.waitFor({state:'visible'});
  assert.equal(await funnelFourth.count(),1);
  await handoffMake.click();
  await page.waitForFunction(()=>document.querySelector('#mos-handoff').dataset.state==='error');
  assert.match(await handoff.textContent(),/Funnel.*lokal/);
  assert.equal(await handoffSave.isDisabled(),true);
  const localFunnel=page.waitForEvent('download');await page.locator('#download-html').click();
  const localFunnelFile=await localFunnel;
  assert.equal(localFunnelFile.suggestedFilename(),'funnel-entwurf.html');
  assert.match(await readFile(await localFunnelFile.path(),'utf8'),/Schritt 4 von 4/);
  const localProject=page.waitForEvent('download');await page.locator('#download-project').click();
  const localProjectFile=await localProject;
  assert.equal(localProjectFile.suggestedFilename(),'funnel-projekt.json');
  assert.equal(JSON.parse(await readFile(await localProjectFile.path(),'utf8')).page.layout,'funnel');
  const funnelBrief=page.locator('#download-funnel-brief');
  assert.equal(await funnelBrief.isDisabled(),true);
  await page.locator('#funnel-minors').selectOption('no');
  assert.equal(await funnelBrief.isDisabled(),false);
  const funnelData=page.waitForEvent('download');await funnelBrief.click();
  const funnelDataFile=await funnelData;
  assert.equal(funnelDataFile.suggestedFilename(),'funnel-briefing.json');
  const funnelPacket=JSON.parse(await readFile(await funnelDataFile.path(),'utf8'));
  assert.equal(funnelPacket.protocol,'customer_funnel_preview_v1');
  assert.equal(funnelPacket.capabilityId,'funnel.draft.generate');
  assert.equal(funnelPacket.executionAuthorized,false);
  assert.equal(funnelPacket.authority,'none');assert.equal(funnelPacket.effect,'none');
  assert.equal(funnelPacket.input.minorsInvolved,false);
  assert.equal(funnelPacket.input.audience,'Muster Lagerleitung');
  assert.deepEqual(funnelPacket.input.steps.map(s=>s.stage),['problem','solution','benefits','offer']);
  for(const key of ['requestId','signature','approvalId','jobId'])assert.equal(Object.hasOwn(funnelPacket,key),false);

  await pageLayout.selectOption('service');
  await page.getByRole('button',{name:'HTML-Entwurf erzeugen',exact:true}).click();
  await handoffMake.click();
  await page.waitForFunction(()=>!document.querySelector('#mos-handoff-download').disabled);
  row.checks.push('four-step funnel exports locally and cannot masquerade as landing draft; switching back restores valid handoff');

  const offerForm=page.locator('#factory-form');
  await offerForm.locator('[name=brand]').fill('Muster Nord Logistik');
  await offerForm.locator('[name=sector]').selectOption('moving');
  await offerForm.locator('[name=audience]').fill('Lagerleitung und Disposition');
  await offerForm.locator('[name=service]').fill('Wareneingang digital dokumentieren');
  await offerForm.locator('[name=problem]').fill('Synthetisches Testbriefing');
  await offerForm.locator('[name=benefits]').fill('Soll-Ist-Abgleich\nKlärfälle sichtbar machen\nSchichtübergaben dokumentieren');
  await page.getByRole('button',{name:'Drei Konzepte und Angebot erzeugen',exact:true}).click();
  page.once('dialog',dialog=>dialog.accept()); // replace only the synthetic local editor
  await page.getByRole('button',{name:'Design im Editor öffnen',exact:true}).click();
  assert.equal(await audienceField.inputValue(),'Lagerleitung und Disposition');
  await handoffMake.click();
  await page.waitForFunction(()=>!document.querySelector('#mos-handoff-download').disabled);
  const factoryHandoffDownload=page.waitForEvent('download');await handoffSave.click();
  const factoryHandoff=JSON.parse(await readFile(await (await factoryHandoffDownload).path(),'utf8'));
  assert.equal(factoryHandoff.input.landingDraft.audience,'Lagerleitung und Disposition');
  assert.equal(factoryHandoff.input.landingDraft.topic,'Wareneingang digital dokumentieren');
  assert.equal(factoryHandoff.mode,'draft_only');assert.equal(factoryHandoff.effect,'none');
  page.once('dialog',dialog=>dialog.accept()); // reset to the built-in synthetic legacy example
  await page.getByRole('button',{name:'Beispiel laden',exact:true}).click();
  assert.equal(await audienceField.inputValue(),'');
  await page.waitForFunction(()=>document.querySelector('#mos-handoff-download').disabled);
  row.checks.push('website offer audience transfers to editor and local draft envelope; legacy reset clears audience');

  if(width===1440&&mode==='normal'){
  assert.equal((await page.goto(base+'/design/media-studio.html')).status(),200);
  await page.getByRole('combobox',{name:'Studio'}).selectOption('architecture');
  const mediaSubject='Fiktive helle Produktionshalle mit Teststationen',mediaStyle='Helles Tageslicht, warme neutrale Materialien, keine Nachtaufnahme';
  await page.getByRole('textbox',{name:'Motiv'}).fill(mediaSubject);
  await page.getByRole('textbox',{name:'Art Direction'}).fill(mediaStyle);
  await page.getByRole('button',{name:'Bildaufträge vorbereiten'}).click();
  const plan=JSON.parse(await page.locator('#media-plan-output').textContent());
  assert.equal(plan.version,2);assert.equal(plan.assets.length,3);assert.equal(plan.executionAuthorized,false);assert.equal(plan.provider,null);
  assert.ok(plan.assets.every(a=>a.prompt.includes(mediaSubject)&&a.prompt.includes(mediaStyle)&&!a.prompt.includes('blue-hour city lighting')&&a.status==='not_generated'));
  const mediaDownload=page.waitForEvent('download');await page.locator('#media-plan-download').click();
  assert.deepEqual(JSON.parse(await readFile(await (await mediaDownload).path(),'utf8')),plan);
  await page.getByRole('textbox',{name:'Motiv'}).fill('Neue synthetische Eingabe');
  assert.equal(await page.locator('#media-plan-download').isDisabled(),true);
  row.checks.push('media studio follows explicit light direction, exports exact local plan and invalidates stale export');
  assert.equal((await page.goto(base+'/programs/crm.html')).status(),200);
  if(await page.locator('#crm-rows tr').count())page.once('dialog',dialog=>dialog.accept()); // isolated synthetic context
  await page.locator('#crm-demo').click();
  // Follow-ups should use the current browser-local calendar date by default.
  const crmDate=page.locator('#crm-date');
  const crmToday=await page.evaluate(()=>new Date().toLocaleDateString('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit'}));
  const defaultDue=['2026-12-15','2026-12-20'].filter(date=>date<=crmToday).length;
  const dueText=page.locator('#crm-kpis');
  assert.equal(await crmDate.inputValue(),crmToday);
  assert.match(await dueText.textContent(),new RegExp('Fällige Wiedervorlagen: '+defaultDue+'$'));
  await crmDate.fill('2026-12-15');
  assert.equal(await crmDate.inputValue(),'2026-12-15');
  assert.match(await dueText.textContent(),/Fällige Wiedervorlagen: 1$/);
  await crmDate.fill('2026-12-25');
  assert.match(await dueText.textContent(),/Fällige Wiedervorlagen: 2$/);
  await crmDate.fill('');
  assert.equal(await crmDate.inputValue(),crmToday);
  assert.match(await dueText.textContent(),new RegExp('Fällige Wiedervorlagen: '+defaultDue+'$'));
  row.checks.push('CRM default and blank-reset follow-up date use local today; explicit historical dates remain effective');
  const crmData=page.waitForEvent('download');await page.locator('#crm-export').click();
  const crmFile=await crmData;assert.equal(JSON.parse(await readFile(await crmFile.path(),'utf8')).records.length,3);
  assert.equal((await page.goto(base+'/programs/controlling.html')).status(),200);
  await page.locator('#import-crm').setInputFiles(await crmFile.path());
  await page.waitForFunction(()=>document.querySelector('#control-sources').textContent.includes('1 von 3'));
  await page.locator('#control-date').fill('2026-12-25');
  await page.locator('#mos-handoff-build').click();
  await page.waitForFunction(()=>!document.querySelector('#mos-handoff-download').disabled);
  const controlData=page.waitForEvent('download');await page.locator('#mos-handoff-download').click();
  const controlPacket=JSON.parse(await readFile(await (await controlData).path(),'utf8'));
  assert.equal(controlPacket.capabilityId,'budget.plan.save');assert.equal(controlPacket.effect,'none');
  const ci=controlPacket.input;
  assert.equal(ci.scope,'all_imported_records');assert.equal(ci.asOfAppliesTo,'crm_followup_only');
  assert.deepEqual(ci.sourceOrigins,{ramp:'missing',logistics:'missing',crm:'imported_unverified'});
  assert.equal(ci.crm.openNetCents,199000);assert.equal(ci.crm.wonNetCents,50000);assert.equal(ci.crm.dueCount,2);
  assert.equal(ci.verifiedRevenue,false);assert.equal(ci.fundingVerified,false);assert.equal(ci.availableBudgetCents,null);
  const management=page.waitForEvent('download');await page.locator('#control-print').click();const managementHtml=await readFile(await(await management).path(),'utf8');
  assert.match(managementHtml,/1 von 3 Quellen/);assert.match(managementHtml,/Importiert \(nicht extern verifiziert\)/);assert.match(managementHtml,/1\.990,00/);assert.match(managementHtml,/2 fällige Wiedervorlagen/);assert.doesNotMatch(managementHtml,/Musterlogistik|Gesamtwartezeit.*115 min/);
  assert.equal(await page.locator('#control-next li').count(),2);
  await page.locator('#clear-crm').click();assert.equal(await page.locator('#control-export').isDisabled(),true);assert.equal(await page.locator('#control-print').isDisabled(),true);
  await page.waitForFunction(()=>document.querySelector('#mos-handoff-download').disabled);
  row.checks.push('CRM actual exported file to controlling, partial provenance, follow-up-only date and no inferred budget');

 // Dedicated isolated browser context with a simulated quota failure. No real user data.
 const faultContext=await browser.newContext({viewport:{width:1024,height:900}});
 await faultContext.route('**/*',route=>{const url=route.request().url();if(url.startsWith(base+'/'))return route.continue();row.externalRequests.push(url);return route.abort();});
 await faultContext.addInitScript(()=>{
  const original=Storage.prototype.setItem;
  window.testStorageBlocked=true;
  Storage.prototype.setItem=function(key,value){if(window.testStorageBlocked)throw new DOMException('test quota','QuotaExceededError');return original.call(this,key,value);};
 });
 const faultPage=await faultContext.newPage();faultPage.on('pageerror',error=>row.errors.push(error.message));
 for(const [name,trigger,status,list] of [['ramp-register','load-demo','register-status','delivery-rows'],['logistics-workbench','load-workbench-demo','workbench-status','shift-rows'],['crm','crm-demo','crm-status','crm-rows']]){
  assert.equal((await faultPage.goto(base+'/programs/'+name+'.html')).status(),200);
  assert.match(await faultPage.locator('header').textContent(),/Browserspeicher/);
  await faultPage.locator('#'+trigger).click();
  assert.match(await faultPage.locator('#'+status).textContent(),/Lokales Speichern fehlgeschlagen.*nur in diesem Tab/);
  assert.ok(await faultPage.locator('#'+list+' tr').count()>0);
  await faultPage.evaluate(()=>{window.testStorageBlocked=false;});
  faultPage.once('dialog',dialog=>dialog.accept());
  await faultPage.locator('#'+trigger).click();
  assert.doesNotMatch(await faultPage.locator('#'+status).textContent(),/Lokales Speichern fehlgeschlagen/);
  await faultPage.reload();assert.match(await faultPage.locator('#'+status).textContent(),/Lokal gespeicherte/);
  row.checks.push(name+' discloses persistent browser storage, reports quota failure, recovers, and reloads saved data');
 }
 assert.equal((await faultPage.goto(base+'/programs/automation-studio.html')).status(),200);
 await faultPage.locator('#flow-expert-toggle').click();
 await faultPage.locator('#flow-name').fill('Synthetische Speicherprüfung');
 assert.match(await faultPage.locator('#flow-status').textContent(),/Lokales Speichern fehlgeschlagen.*nur in diesem Tab/);
 assert.equal(await faultPage.evaluate(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true}))),false);
 await faultPage.evaluate(()=>{window.testStorageBlocked=false;});
 await faultPage.locator('#flow-name').fill('Synthetische Speicherprüfung gültig');
 assert.doesNotMatch(await faultPage.locator('#flow-status').textContent(),/Lokales Speichern fehlgeschlagen/);
 assert.equal(await faultPage.evaluate(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true}))),true);
 const dirtyField=faultPage.getByRole('textbox',{name:'Eingaben grenze'});
 await dirtyField.fill('{"source":"lieferung","field":"averageWait","operator":"gte","value":45}');
 assert.equal(await faultPage.locator('#flow-save').isDisabled(),true);
 assert.equal(await faultPage.evaluate(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true}))),false);
 await faultPage.locator('.flow-step').filter({has:dirtyField}).getByRole('button',{name:'Änderung verwerfen'}).click();
 assert.equal(await faultPage.evaluate(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true}))),true);
 await faultPage.reload();await faultPage.locator('#flow-expert-toggle').click();assert.equal(await faultPage.locator('#flow-name').inputValue(),'Synthetische Speicherprüfung gültig');
 const race=await faultPage.evaluate(async()=>{
  window.testStorageBlocked=false;
  const field=document.querySelector('#flow-name'),picker=document.querySelector('#flow-import');
  const base=JSON.parse(localStorage.getItem('mos.program.automation-studio.v1'));
  let release;
  const raw=JSON.stringify({...base,name:'Ältere Testdatei'});
  Object.defineProperty(picker,'files',{configurable:true,value:[{size:raw.length,text:()=>new Promise(r=>{release=r;})}]});
  picker.dispatchEvent(new Event('change',{bubbles:true}));
  field.value='Neuere synthetische Eingabe';field.dispatchEvent(new Event('input',{bubbles:true}));
  release(raw);await Promise.resolve();await Promise.resolve();
  return {name:field.value,status:document.querySelector('#flow-status').textContent};
 });
 assert.equal(race.name,'Neuere synthetische Eingabe');assert.match(race.status,/Daten geändert – Datei nicht übernommen/);
 row.checks.push('automation studio warns on quota and unapplied JSON, recovers, and reloads last valid workflow');
 row.checks.push('automation studio refuses delayed import after newer local edit');
 await faultContext.close();
  }
  assert.deepEqual(row.errors,[]);
  row.result='PASS';console.log(JSON.stringify(row));await context.close();
 }

}finally{
 await writeFile(out+'/results.json',JSON.stringify(rows,null,2)+'\n');
 await browser?.close();await new Promise(r=>server.close(r));
}

