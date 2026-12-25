// Built CRM browser acceptance: isolated synthetic data, zero external requests.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const root=resolve('public'),types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.avif':'image/avif','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{try{
 const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 const path=resolve(root,'.'+pathname+(pathname.endsWith('/')?'index.html':''));
 if(!path.startsWith(root+sep))throw Error('Outside fixture public root');
 // Read before committing HTTP status; a missing file must produce one 404, never ERR_HTTP_HEADERS_SENT.
 const body=await readFile(path);res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream'});res.end(body);
}catch{if(!res.headersSent)res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;let browser;
try{
 assert.equal((await fetch(base+'/programs/__missing-crm-fixture__.mjs')).status,404);
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{})});
 for(const width of [375,1440]){
  const context=await browser.newContext({viewport:{width,height:900},acceptDownloads:true});
  const external=[],errors=[];await context.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():(external.push(r.request().url()),r.abort()));
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  assert.equal((await page.goto(base+'/programs/crm.html')).status(),200);
  await page.locator('#crm-demo').click();
  assert.equal(await page.getByRole('button',{name:'Projektübergabe CRM-001'}).count(),0);
  assert.equal(await page.getByRole('button',{name:'Projektübergabe CRM-002'}).count(),0);
  await page.getByRole('button',{name:'Projektübergabe CRM-003'}).click();
  assert.match(await page.locator('#crm-kickoff-source').textContent(),/CRM-003.*Musterbetrieb C.*Prozessanalyse/);
  assert.equal(await page.locator('#crm-kickoff-gates input').count(),4);
  await page.locator('#crm-kickoff-gates input').first().check();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'CRM overflows viewport');
  // Delay the exact hashing operation and change a review mark before it returns.
  await page.evaluate(()=>{const original=crypto.subtle.digest.bind(crypto.subtle);
   crypto.subtle.digest=(...args)=>new Promise(resolve=>{window.releaseKickoffDigest=async()=>{crypto.subtle.digest=original;resolve(await original(...args));};});
  });
  const staleDownloads=[];const track=d=>staleDownloads.push(d);page.on('download',track);
  await page.locator('#crm-kickoff-export').click();await page.waitForFunction(()=>typeof window.releaseKickoffDigest==='function');
  await page.locator('#crm-kickoff-gates input').nth(1).check();
  await page.evaluate(async()=>{await window.releaseKickoffDigest();await new Promise(r=>setTimeout(r,50));});
  assert.equal(staleDownloads.length,0);page.off('download',track);
  await page.locator('#crm-kickoff-gates input').nth(1).uncheck();
  const first=page.waitForEvent('download');await page.locator('#crm-kickoff-export').click();
  const download=await first;const packet=JSON.parse(await readFile(await download.path(),'utf8'));
  assert.equal(download.suggestedFilename(),'CRM-003-projektuebergabe.json');assert.equal(JSON.parse(packet.sourceRecordJson).id,'CRM-003');
  assert.equal(packet.sourceSha256,'sha256:'+createHash('sha256').update(packet.sourceRecordJson).digest('hex'));
  assert.deepEqual(packet.readiness.map(x=>x.operatorReviewed),[true,false,false,false]);assert.equal(packet.executionAuthorized,false);assert.equal(packet.allChecksMarked,false);

  // An actionable selection, not another all-gates status report; only unmarked gates.
  assert.equal(await page.locator('#crm-task-items [data-task-id]').count(),3);
  assert.equal(await page.locator('#crm-task-items [data-task-id="scope"]').count(),0);
  await page.locator('[data-task-id="access"] [data-priority]').selectOption('high');
  await page.locator('[data-task-id="access"] [data-status]').selectOption('clarify');
  await page.locator('[data-task-id="delivery"] [data-status]').selectOption('waiting');
  await page.locator('[data-task-id="commercial"] input').uncheck();
  assert.equal(await page.locator('[data-task-id="commercial"] [data-status]').isDisabled(),true);
  assert.match(await page.locator('#crm-task-summary').textContent(),/2 ausgewählt von 3/);
  const listDownload=page.waitForEvent('download');await page.locator('#crm-task-download').click();
  const taskFile=await listDownload,taskHtml=await readFile(await taskFile.path(),'utf8');
  assert.equal(taskFile.suggestedFilename(),'CRM-003-arbeitsliste.html');
  assert.ok(taskHtml.includes(packet.sourceSha256));assert.match(taskHtml,/2 ausgewählt von 3 offenen Punkten/);assert.match(taskHtml,/In Klärung/);assert.match(taskHtml,/Wartet auf Rückmeldung/);
  assert.doesNotMatch(taskHtml,/Auftrag, Konditionen und Freigabe|Synthetischer Status, kein Umsatznachweis|<script\b|<form\b/);
  const taskPage=await context.newPage();taskPage.on('pageerror',e=>errors.push(e.message));await taskPage.setContent(taskHtml);
  await taskPage.getByRole('heading',{name:'Arbeitsliste für Musterbetrieb C'}).waitFor();
  assert.equal(await taskPage.locator('ol li').count(),2);assert.match(await taskPage.locator('ol li').first().textContent(),/Zugänge.*Hoch.*In Klärung/);
  await taskPage.emulateMedia({media:'print'});assert.ok(await taskPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'task sheet overflows viewport');await taskPage.close();
  // A changed status while a digest is pending must suppress the superseded download.
  await page.evaluate(()=>{delete window.releaseTaskDigest;const original=crypto.subtle.digest.bind(crypto.subtle);
   crypto.subtle.digest=(...args)=>new Promise(resolve=>{window.releaseTaskDigest=async()=>{crypto.subtle.digest=original;resolve(await original(...args));};});
  });
  const oldTasks=[],trackTasks=d=>oldTasks.push(d);page.on('download',trackTasks);
  await page.locator('#crm-task-download').click();await page.waitForFunction(()=>typeof window.releaseTaskDigest==='function');
  await page.locator('[data-task-id="access"] [data-status]').selectOption('waiting');
  await page.evaluate(async()=>{await window.releaseTaskDigest();await new Promise(r=>setTimeout(r,50));});
  assert.equal(oldTasks.length,0);page.off('download',trackTasks);
  for(const input of await page.locator('#crm-task-items input').all())await input.uncheck();
  assert.equal(await page.locator('#crm-task-download').isDisabled(),true);
  assert.match(await page.locator('#crm-task-summary').textContent(),/0 ausgewählt von 3/);
  await page.locator('[data-task-id="access"] input').check();
  await page.locator('#crm-kickoff-gates input').nth(1).check();
  assert.equal(await page.locator('[data-task-id="access"]').count(),0);assert.equal(await page.locator('#crm-task-download').isDisabled(),true);
  await page.locator('#crm-kickoff-gates input').nth(1).uncheck();
  assert.equal(await page.locator('[data-task-id="access"] input').isChecked(),true);
  // Actual partial report is a printable document, not a JSON dump or a false acceptance.
  const printable=page.waitForEvent('download');await page.locator('#crm-kickoff-print').click();
  const reportFile=await printable,reportHtml=await readFile(await reportFile.path(),'utf8');
  assert.equal(reportFile.suggestedFilename(),'CRM-003-projektuebergabe.html');
  assert.match(reportHtml,/Unvollständige lokale Prüfung/);assert.ok(reportHtml.includes(packet.sourceSha256));
  assert.doesNotMatch(reportHtml,/<script\b|<form\b|<iframe\b/);
  const reportPage=await context.newPage();reportPage.on('pageerror',e=>errors.push(e.message));await reportPage.setContent(reportHtml);
  await reportPage.getByRole('heading',{name:'Projektübergabe – Musterbetrieb C'}).waitFor();
  assert.equal(await reportPage.getByText('Als geprüft markiert',{exact:true}).count(),1);
  assert.equal(await reportPage.getByText('Offen',{exact:true}).count(),3);
  assert.match(await reportPage.getByRole('heading',{name:'Kaufmännische Annahmen (intern)'}).textContent(),/intern/);
  assert.match(await reportPage.locator('header').innerText(),/Keine Rechnung, keine Zahlung, kein Projektstart/);
  await reportPage.emulateMedia({media:'print'});
  assert.ok(await reportPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'printable report overflows viewport');
  await reportPage.close();
  // Delay second digest (report packet revalidation), then start editing. No
  // stale download, and the old record cannot be reopened while unsaved.
  await page.evaluate(()=>{delete window.releaseKickoffDigest;const original=crypto.subtle.digest.bind(crypto.subtle);let calls=0;
   crypto.subtle.digest=(...args)=>{if(++calls===1)return original(...args);return new Promise(resolve=>{window.releaseKickoffDigest=async()=>{crypto.subtle.digest=original;resolve(await original(...args));};});};
  });
  const oldPrintable=[];const trackOld=d=>oldPrintable.push(d);page.on('download',trackOld);
  await page.locator('#crm-kickoff-print').click();await page.waitForFunction(()=>typeof window.releaseKickoffDigest==='function');
  await page.getByRole('button',{name:'Bearbeiten CRM-003'}).click();assert.equal(await page.locator('#crm-kickoff').isHidden(),true);
  await page.getByRole('button',{name:'Projektübergabe CRM-003'}).click();assert.equal(await page.locator('#crm-kickoff').isHidden(),true);
  assert.match(await page.locator('#crm-status').textContent(),/Bearbeitung speichern oder abbrechen/);
  await page.evaluate(async()=>{await window.releaseKickoffDigest();await new Promise(r=>setTimeout(r,50));});
  assert.equal(oldPrintable.length,0);page.off('download',trackOld);
  await page.locator('#crm-cancel').click();await page.getByRole('button',{name:'Projektübergabe CRM-003'}).click();
  for(const input of await page.locator('#crm-kickoff-gates input').all())await input.check();
  assert.equal(await page.locator('#crm-task-items [data-task-id]').count(),0);assert.equal(await page.locator('#crm-task-download').isDisabled(),true);
  const next=page.waitForEvent('download');await page.locator('#crm-kickoff-export').click();
  const all=JSON.parse(await readFile(await (await next).path(),'utf8'));assert.equal(all.sourceSha256,packet.sourceSha256);assert.equal(all.allChecksMarked,true);assert.equal(all.executionAuthorized,false);assert.ok(Object.values(all.effects).every(x=>x===false));
  const completePrint=page.waitForEvent('download');await page.locator('#crm-kickoff-print').click();
  const completeHtml=await readFile(await (await completePrint).path(),'utf8');assert.match(completeHtml,/Alle Punkte lokal markiert – kein Freigabenachweis/);assert.ok(completeHtml.includes(all.sourceSha256));
  // Editing or removing the source invalidates the displayed review instead of reusing its checks.
  await page.getByRole('button',{name:'Bearbeiten CRM-003'}).click();await page.locator('input[name="netCents"]').fill('501.00');await page.locator('#crm-submit').click();
  assert.equal(await page.locator('#crm-kickoff').isHidden(),true);
  await page.getByRole('button',{name:'Projektübergabe CRM-003'}).click();
  assert.equal(await page.locator('#crm-kickoff-gates input:checked').count(),0);
  const updated=page.waitForEvent('download');await page.locator('#crm-kickoff-export').click();const after=JSON.parse(await readFile(await(await updated).path(),'utf8'));
  assert.notEqual(after.sourceSha256,packet.sourceSha256);assert.equal(JSON.parse(after.sourceRecordJson).netCents,50100);
  const updatedPrint=page.waitForEvent('download');await page.locator('#crm-kickoff-print').click();const updatedHtml=await readFile(await(await updatedPrint).path(),'utf8');assert.ok(updatedHtml.includes(after.sourceSha256));assert.doesNotMatch(updatedHtml,new RegExp(packet.sourceSha256));assert.match(updatedHtml,/501,00/);
  await page.getByRole('button',{name:'Bearbeiten CRM-003'}).click();await page.locator('select[name="stage"]').selectOption('lost');await page.locator('#crm-submit').click();
  assert.equal(await page.locator('#crm-kickoff').isHidden(),true);assert.equal(await page.getByRole('button',{name:'Projektübergabe CRM-003'}).count(),0);
  // Print offer from an exact open CRM row, not a fictional customer's claims.
  assert.equal(await page.getByRole('button',{name:'Druckangebot CRM-003'}).count(),0);
  assert.equal(await page.getByRole('button',{name:'Druckangebot CRM-002'}).count(),1);
  const crmBackup=page.waitForEvent('download');await page.locator('#crm-export').click();
  const savedRecords=JSON.parse(await readFile(await (await crmBackup).path(),'utf8')).records;
  const sourceRow=savedRecords.find(r=>r.id==='CRM-001');
  const expectedSource='sha256:'+createHash('sha256').update(JSON.stringify(sourceRow,null,2)).digest('hex');
  await page.getByRole('button',{name:'Druckangebot CRM-001'}).click();
  assert.match(await page.locator('#crm-offer-source').textContent(),/CRM-001.*790,00/);
  assert.equal(await page.locator('#crm-offer-download').isDisabled(),true);
  await page.locator('#crm-offer-scope').fill('Gemeinsamen Pilotumfang abstimmen.');await page.locator('#crm-offer-reviewed').check();
  const draftFile=page.waitForEvent('download');await page.locator('#crm-offer-download').click();const draftDownload=await draftFile;
  const offerHtml=await readFile(await draftDownload.path(),'utf8');assert.equal(draftDownload.suggestedFilename(),'CRM-001-angebotsentwurf.html');
  assert.match(offerHtml,/790,00/);assert.match(offerHtml,/Preis noch nicht bestätigt/);assert.ok(offerHtml.includes(expectedSource));assert.match(offerHtml,/Gemeinsamen Pilotumfang abstimmen/);
  assert.doesNotMatch(offerHtml,/Pilotumfang klären|Deckungsbeitrag|variable Kosten|<script\b|<form\b/i);
  const offerPage=await context.newPage();offerPage.on('pageerror',e=>errors.push(e.message));await offerPage.setContent(offerHtml);
  await offerPage.getByRole('heading',{name:'Unverbindlicher Angebotsentwurf'}).waitFor();
  assert.match(await offerPage.locator('.warning').textContent(),/Kein Vertrag/);
  await offerPage.emulateMedia({media:'print'});const pdf=await offerPage.pdf({preferCSSPageSize:true,printBackground:true});
  assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1,'A4 offer draft should fit one page');
  await offerPage.close();
  // Delay the revalidation digest, then change text. Old review cannot escape.
  await page.evaluate(()=>{delete window.releaseOfferDigest;const original=crypto.subtle.digest.bind(crypto.subtle);let calls=0;
   crypto.subtle.digest=(...args)=>{if(++calls<=2)return original(...args);return new Promise(resolve=>{window.releaseOfferDigest=async()=>{crypto.subtle.digest=original;resolve(await original(...args));};});};
  });
  const staleOffers=[],trackOffer=d=>staleOffers.push(d);page.on('download',trackOffer);
  await page.locator('#crm-offer-download').click();await page.waitForFunction(()=>typeof window.releaseOfferDigest==='function');
  await page.locator('#crm-offer-scope').fill('Neu zu prüfen');assert.equal(await page.locator('#crm-offer-reviewed').isChecked(),false);assert.equal(await page.locator('#crm-offer-download').isDisabled(),true);
  await page.evaluate(async()=>{await window.releaseOfferDigest();await new Promise(r=>setTimeout(r,50));});assert.equal(staleOffers.length,0);page.off('download',trackOffer);
  await page.getByRole('button',{name:'Bearbeiten CRM-001'}).click();assert.equal(await page.locator('#crm-offer-print').isHidden(),true);
  await page.getByRole('button',{name:'Druckangebot CRM-001'}).click();assert.equal(await page.locator('#crm-offer-print').isHidden(),true);
  await page.locator('input[name="netCents"]').fill('791.00');await page.locator('#crm-submit').click();
  await page.getByRole('button',{name:'Druckangebot CRM-001'}).click();assert.equal(await page.locator('#crm-offer-scope').inputValue(),'');assert.equal(await page.locator('#crm-offer-reviewed').isChecked(),false);
  await page.locator('#crm-offer-reviewed').check();const changedOffer=page.waitForEvent('download');await page.locator('#crm-offer-download').click();
  const changedHtml=await readFile(await(await changedOffer).path(),'utf8');assert.match(changedHtml,/791,00/);assert.match(changedHtml,/Leistungsumfang noch abzustimmen/);assert.doesNotMatch(changedHtml,new RegExp(expectedSource));
  assert.deepEqual(external,[]);assert.deepEqual(errors,[]);console.log('CRM kickoff, actionable task sheet and printable offer PASS '+width+'px');
  await context.close();
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}
