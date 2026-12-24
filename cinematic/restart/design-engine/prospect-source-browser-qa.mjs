// Actual bound native synthetic prospect render; no public upload, paid model or contact.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {renderPrivateSourcedProspect,sha256} from './composer/private-renderer.mjs';
import {prospectSource,prospectScope,prospectDesign} from './composer/prospect-source-fixture.mjs';
const r=await renderPrivateSourcedProspect({schemaVersion:1,context:prospectScope,design:prospectDesign,sourceBriefHash:prospectSource.sourceBriefHash},prospectScope,prospectSource.conversation,async()=>prospectSource);
assert.equal(sha256(r.html),r.contentHash);
const browser=await chromium.launch();
try{
 for(const width of [375,768,1440])for(const reducedMotion of ['no-preference','reduce']){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion}),requests=[],errors=[];
  try{
   await context.route('**/*',async route=>{requests.push(route.request().url());await route.abort()});const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.setContent(r.html,{waitUntil:'load'});
   await page.locator('h1').waitFor({state:'visible'});assert.equal(await page.locator('h1').textContent(),'Muster Studio Nord');assert.equal(await page.locator('meta[name=mos-prospect-source-brief-hash]').getAttribute('content'),prospectSource.sourceBriefHash);assert.equal(await page.locator('form,iframe,object,embed').count(),0);
   const bounds=await page.evaluate(()=>({width:window.innerWidth,scrollWidth:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('body *')].map(e=>({tag:e.tagName,id:e.id,cls:String(e.className).slice(0,100),left:Math.round(e.getBoundingClientRect().left),right:Math.round(e.getBoundingClientRect().right)})).filter(e=>e.right>window.innerWidth+1&&e.left>=0).slice(0,15)}));assert.ok(bounds.scrollWidth<=bounds.width,`Horizontal overflow ${width}/${reducedMotion}: ${JSON.stringify(bounds)}`);
   await page.getByText('Kontaktablauf mit Testwerten öffnen',{exact:true}).click();await page.getByLabel('Leistung für den Test').selectOption({label:'Damenhaarschnitt'});
   assert.equal(await page.getByRole('button',{name:'Anfrage senden (deaktiviert)'}).isDisabled(),true);await page.getByRole('button',{name:'Testfall lokal prüfen'}).click();assert.match(await page.locator('[data-mos-result]').innerText(),/Keine Buchung, kein Versand; fachliche Freigabe offen/);
   assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }
 console.log('Private sourced prospect: exact hashed source, six viewport/motion cases, local mock contact, no request or external action.');
}finally{await browser.close()}
