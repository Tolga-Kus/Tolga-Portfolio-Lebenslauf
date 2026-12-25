// Standalone browser acceptance of the candidate page. No native connection.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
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
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;let browser;
try{
 assert.equal((await fetch(base+'/programs/__missing-catalog-fixture__.mjs')).status,404);
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{})});
 for(const width of [375,1440]){
  const context=await browser.newContext({viewport:{width,height:900},acceptDownloads:true});
  const external=[],errors=[];await context.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():(external.push(r.request().url()),r.abort()));
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  assert.equal((await page.goto(base+'/programs/')).status(),200);
  await page.getByRole('link',{name:'Kettenkatalog öffnen'}).click();
  await page.locator('#results button').first().waitFor();
  assert.match(await page.locator('#catalog-stats').textContent(),/10\.000/);
  assert.match(await page.locator('#catalog-stats').textContent(),/6\.535/);
  assert.match(await page.locator('#catalog-stats').textContent(),/3\.465/);
  assert.match(await page.locator('#catalog-stats').textContent(),/0Live nachgewiesen/);
  assert.equal(await page.locator('#results button').count(),20);await page.locator('#next').click();assert.match(await page.locator('#results-status').textContent(),/21–40/);
  await page.locator('[data-goal="process"]').click();
  assert.equal(await page.locator('#outcome').inputValue(),'process');assert.equal(await page.locator('#strategy').inputValue(),'review');assert.equal(await page.locator('#status').inputValue(),'candidate');
  await page.locator('#query').fill('Wareneingang');await page.locator('#outcome').selectOption('process');await page.locator('#strategy').selectOption('review');await page.locator('#status').selectOption('candidate');await page.getByRole('button',{name:'Suchen',exact:true}).click();
  assert.equal(await page.locator('#results button').count(),1);await page.locator('#results button').click();
  assert.equal(await page.locator('.stages li').count(),8);assert.match(await page.locator('#detail-content').textContent(),/nicht live geprüft/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'layout overflow');
  const pending=page.waitForEvent('download');await page.locator('#export').click();const file=await pending;
  const packet=JSON.parse(await readFile(await file.path(),'utf8'));assert.equal(packet.recipe.id,'MOS-CAT-warehouse-inbound--process--review');assert.equal(packet.executionAuthorized,false);assert.equal(packet.externalEffect,false);assert.ok(packet.suggestedNextRecipes.length>=2);
  const link=page.getByRole('link',{name:/Passende Teilvorlage öffnen: Wareneingang/});
  assert.equal(await link.count(),1);await link.click();
  await page.locator('#flow-guide-title').waitFor({state:'visible'});
  assert.match(await page.locator('#flow-guide-title').textContent(),/Wareneingang prüfen/);
  assert.equal(await page.locator('#flow-run').isDisabled(),true);assert.equal(await page.locator('#flow-results > section').count(),0);
  page.once('dialog',d=>d.accept());await page.locator('#flow-guide-form button[type=submit]').click();
  await page.locator('#flow-run').click();assert.match(await page.locator('#flow-results').innerText(),/Durchschnittliche Wartezeit \(Min\.\): 30/);
  assert.equal(await page.locator('#flow-report').isDisabled(),true);
  await page.goto(base+'/programs/chain-recipe-catalog.html');await page.locator('#query').fill('Wareneingang');
  await page.locator('#outcome').selectOption('process');await page.locator('#strategy').selectOption('batch');await page.locator('#status').selectOption('candidate');await page.getByRole('button',{name:'Suchen',exact:true}).click();
  assert.equal(await page.locator('#results button').count(),1);await page.locator('#results button').click();
  assert.equal(await page.getByRole('link',{name:/Passende Teilvorlage öffnen/}).count(),0);assert.match(await page.locator('#detail-content').textContent(),/Nur Plan ansehen/);
  await page.locator('#query').fill('Praxis-Anmeldung');await page.locator('#strategy').selectOption('review');await page.locator('#outcome').selectOption('social');await page.locator('#status').selectOption('blocked');await page.getByRole('button',{name:'Suchen',exact:true}).click();
  assert.equal(await page.locator('#results button').count(),1);await page.locator('#results button').click();assert.equal(await page.locator('#export').isDisabled(),true);assert.match(await page.locator('#detail-content').textContent(),/Blockierter Entwurf/);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('Catalog browser PASS '+width+'px');
  await context.close();
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}
