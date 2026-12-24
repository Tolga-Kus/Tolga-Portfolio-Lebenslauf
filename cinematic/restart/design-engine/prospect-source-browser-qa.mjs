// Actual bound native synthetic prospect render; no public upload, paid model or contact.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {renderPrivateSourcedProspect,sha256} from './composer/private-renderer.mjs';
import {prospectSource,prospectScope,prospectDesign} from './composer/prospect-source-fixture.mjs';
const r=await renderPrivateSourcedProspect({schemaVersion:1,context:prospectScope,design:prospectDesign,sourceBriefHash:prospectSource.sourceBriefHash},prospectScope,prospectSource.conversation,async()=>prospectSource);
assert.equal(sha256(r.html),r.contentHash);
// Independent QA of the exact synthetic ZIP written and re-read by the Core private worker.
// This fixed fixture is test-only under .github, not copied into public or a customer upload.
const zip=gunzipSync(readFileSync(new URL('../../../.github/fixtures/mos-synthetic-private-prospect.zip.gz',import.meta.url)),{maxOutputLength:200_000});
const archiveHash='7c79eb663c5c995324219ae4358bd7b9a847a634d529f754da6b385f37c02e3a';
assert.equal(zip.byteLength,121084);assert.equal(sha256(zip),archiveHash);
let offset=0;
function fixedEntry(name){
 assert.equal(zip.readUInt32LE(offset),0x04034b50);assert.equal(zip.readUInt16LE(offset+6),0);assert.equal(zip.readUInt16LE(offset+8),0);
 const n=zip.readUInt16LE(offset+26),len=zip.readUInt32LE(offset+18);assert.equal(zip.readUInt16LE(offset+28),0);assert.equal(zip.readUInt32LE(offset+22),len);
 assert.equal(zip.subarray(offset+30,offset+30+n).toString('utf8'),name);const start=offset+30+n;offset=start+len;assert.ok(offset<=zip.length);return zip.subarray(start,offset);
}
const htmlBytes=fixedEntry('preview.html'),metadata=JSON.parse(fixedEntry('receipt.json').toString('utf8'));
assert.equal(zip.readUInt32LE(offset),0x02014b50);assert.equal(sha256(htmlBytes),r.contentHash);assert.equal(htmlBytes.toString('utf8'),r.html);
assert.deepEqual(metadata,{schemaVersion:r.schemaVersion,context:r.context,design:r.design,contentHash:r.contentHash,receipt:r.receipt});
assert.equal(metadata.receipt.browserQa,'not_run');assert.equal(metadata.receipt.published,false);
const storedHtml=htmlBytes.toString('utf8');
const browser=await chromium.launch();
try{
 for(const width of [375,768,1440])for(const reducedMotion of ['no-preference','reduce']){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion}),requests=[],errors=[];
  try{
   await context.route('**/*',async route=>{requests.push(route.request().url());await route.abort()});const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.setContent(storedHtml,{waitUntil:'load'});
   await page.locator('h1').waitFor({state:'visible'});assert.equal(await page.locator('h1').textContent(),'Muster Studio Nord');assert.equal(await page.locator('meta[name=mos-prospect-source-brief-hash]').getAttribute('content'),prospectSource.sourceBriefHash);assert.equal(await page.locator('form,iframe,object,embed').count(),0);
   const bounds=await page.evaluate(()=>({width:window.innerWidth,scrollWidth:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('body *')].map(e=>({tag:e.tagName,id:e.id,cls:String(e.className).slice(0,100),left:Math.round(e.getBoundingClientRect().left),right:Math.round(e.getBoundingClientRect().right)})).filter(e=>e.right>window.innerWidth+1&&e.left>=0).slice(0,15)}));assert.ok(bounds.scrollWidth<=bounds.width,`Horizontal overflow ${width}/${reducedMotion}: ${JSON.stringify(bounds)}`);
   await page.getByText('Kontaktablauf mit Testwerten öffnen',{exact:true}).click();await page.getByLabel('Leistung für den Test').selectOption({label:'Damenhaarschnitt'});
   assert.equal(await page.getByRole('button',{name:'Anfrage senden (deaktiviert)'}).isDisabled(),true);await page.getByRole('button',{name:'Testfall lokal prüfen'}).click();assert.match(await page.locator('[data-mos-result]').innerText(),/Keine Buchung, kein Versand; fachliche Freigabe offen/);
   assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }
 console.log(JSON.stringify({check:'private-sourced-prospect-archive-browser',artifact_sha256:archiveHash,html_sha256:metadata.contentHash,sourceBriefHash:prospectSource.sourceBriefHash,viewport_motion_cases:6,verdict:'pass',scope:'synthetic-fixture-only',network_requests:0,external_actions:false,published:false}));
}finally{await browser.close()}
