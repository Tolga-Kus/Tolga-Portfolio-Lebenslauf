// Standalone browser acceptance of the candidate page. No native connection.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const allowed={'index.html':'text/html','programs.css':'text/css','programs.mjs':'text/javascript','program-logic.mjs':'text/javascript','chain-recipe-catalog.html':'text/html','chain-recipe-catalog.css':'text/css','chain-recipe-catalog.mjs':'text/javascript','chain-recipe-catalog-ui.mjs':'text/javascript'};
const server=createServer(async(req,res)=>{try{
 const name=new URL(req.url,'http://localhost').pathname.slice(1);
 if(!Object.hasOwn(allowed,name))throw Error();
 const body=await readFile(resolve('public/programs',name));res.writeHead(200,{'Content-Type':allowed[name]});res.end(body);
}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;let browser;
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{})});
 for(const width of [375,1440]){
  const context=await browser.newContext({viewport:{width,height:900},acceptDownloads:true});
  const external=[],errors=[];await context.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():(external.push(r.request().url()),r.abort()));
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  assert.equal((await page.goto(base+'/index.html')).status(),200);
  await page.getByRole('link',{name:'Kettenkatalog öffnen'}).click();
  await page.locator('#results button').first().waitFor();
  assert.match(await page.locator('#catalog-stats').textContent(),/10\.000/);
  assert.match(await page.locator('#catalog-stats').textContent(),/6\.535/);
  assert.match(await page.locator('#catalog-stats').textContent(),/3\.465/);
  assert.match(await page.locator('#catalog-stats').textContent(),/0Live nachgewiesen/);
  assert.equal(await page.locator('#results button').count(),20);await page.locator('#next').click();assert.match(await page.locator('#results-status').textContent(),/21–40/);
  await page.locator('#query').fill('Wareneingang');await page.locator('#outcome').selectOption('process');await page.locator('#strategy').selectOption('review');await page.locator('#status').selectOption('candidate');await page.getByRole('button',{name:'Suchen',exact:true}).click();
  assert.equal(await page.locator('#results button').count(),1);await page.locator('#results button').click();
  assert.equal(await page.locator('.stages li').count(),8);assert.match(await page.locator('#detail-content').textContent(),/nicht live geprüft/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'layout overflow');
  const pending=page.waitForEvent('download');await page.locator('#export').click();const file=await pending;
  const packet=JSON.parse(await readFile(await file.path(),'utf8'));assert.equal(packet.recipe.id,'MOS-CAT-warehouse-inbound--process--review');assert.equal(packet.executionAuthorized,false);assert.equal(packet.externalEffect,false);assert.ok(packet.suggestedNextRecipes.length>=2);
  await page.locator('#query').fill('Praxis-Anmeldung');await page.locator('#outcome').selectOption('social');await page.locator('#status').selectOption('blocked');await page.getByRole('button',{name:'Suchen',exact:true}).click();
  assert.equal(await page.locator('#results button').count(),1);await page.locator('#results button').click();assert.equal(await page.locator('#export').isDisabled(),true);assert.match(await page.locator('#detail-content').textContent(),/Blockierter Entwurf/);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('Catalog browser PASS '+width+'px');
  await context.close();
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}
