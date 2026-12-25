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
  assert.deepEqual(external,[]);assert.deepEqual(errors,[]);console.log('CRM kickoff PASS '+width+'px');
  await context.close();
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}
