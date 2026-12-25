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
 // Independent browser check of the actual newly rendered Sillage fixture. This is HTML-only,
 // not evidence of a stored ZIP or a real customer's consent/QA. Preserve the existing ZIP check above.
 const sillageDesign={id:'sillage',registryVersion:1,commit:'87a71f0886b10cd090e8caf43d8f53c9a1d3c2dd',kind:'native-8b',origin:'8bsite/creative-agency-website-template',license:'MIT',registryReviewCommit:prospectDesign.registryReviewCommit};
 const canon=v=>Array.isArray(v)?'['+v.map(canon).join(',')+']':v!==null&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}':JSON.stringify(v);
 const data={...prospectSource,brief:{...prospectSource.brief,template:'sillage'}};delete data.sourceBriefHash;
 const sillageSource={...data,sourceBriefHash:'sha256:'+sha256(canon(data))};
 const study=await renderPrivateSourcedProspect({schemaVersion:1,context:prospectScope,design:sillageDesign,sourceBriefHash:sillageSource.sourceBriefHash},prospectScope,sillageSource.conversation,async()=>sillageSource);
 assert.equal(sha256(study.html),study.contentHash);
 for(const width of [375,768,1440])for(const reducedMotion of ['no-preference','reduce']){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion,serviceWorkers:'block'}),requests=[],errors=[];
  try{
   await context.route('**/*',async route=>{requests.push(route.request().url());await route.abort()});
   const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.setContent(study.html,{waitUntil:'load'});
   await page.locator('h1').waitFor({state:'visible'});
   assert.equal(await page.locator('h1 .u-hidden').textContent(),'Muster Studio Nord');
   assert.deepEqual(await page.locator('h1 .m-mark__ink').allTextContents(),[...'DESIGN·']);
   assert.deepEqual(await page.locator('h1 .m-mark__ink').evaluateAll(nodes=>nodes.map(e=>e.getAttribute('data-glyph'))),[...'DESIGN·']);
   assert.equal(await page.locator('meta[name=mos-prospect-source-brief-hash]').getAttribute('content'),sillageSource.sourceBriefHash);
   const bounds=await page.evaluate(()=>({width:window.innerWidth,scrollWidth:document.documentElement.scrollWidth}));
   assert.ok(bounds.scrollWidth<=bounds.width,`Sillage overflow ${width}/${reducedMotion}: ${JSON.stringify(bounds)}`);
   assert.equal(await page.locator('form,iframe,object,embed').count(),0);
   await page.getByText('Kontaktablauf mit Testwerten öffnen',{exact:true}).click();
   await page.getByLabel('Leistung für den Test').selectOption({label:'Damenhaarschnitt'});
   assert.equal(await page.getByRole('button',{name:'Anfrage senden (deaktiviert)'}).isDisabled(),true);
   await page.getByRole('button',{name:'Testfall lokal prüfen'}).click();
   assert.match(await page.locator('[data-mos-result]').innerText(),/Keine Buchung, kein Versand; fachliche Freigabe offen/);
   assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }
 console.log(JSON.stringify({check:'sillage-sourced-prospect-render-browser',html_sha256:study.contentHash,sourceBriefHash:sillageSource.sourceBriefHash,viewport_motion_cases:6,verdict:'pass',scope:'synthetic-fixture-only',render_only:true,network_requests:0,external_actions:false,published:false}));
 console.log(JSON.stringify({check:'private-sourced-prospect-archive-browser',artifact_sha256:archiveHash,html_sha256:metadata.contentHash,sourceBriefHash:prospectSource.sourceBriefHash,viewport_motion_cases:6,verdict:'pass',scope:'synthetic-fixture-only',network_requests:0,external_actions:false,published:false}));

 // Actual render of the independently authored direct-link previews with synthetic inputs only.
 for(const width of [375,768,1440])for(const reducedMotion of ['no-preference','reduce']){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion,serviceWorkers:'block'}),requests=[],errors=[];
  try{
   await context.route('**/*',async route=>{requests.push(route.request().url());await route.abort()});
   for(const name of ['multiplexo-preview.html','multiplexo-invoice-preview.html','kuwezu-preview.html','alpine-preview.html','ceogpt-preview.html','europamaut-preview.html','cesarz-preview.html','contective-preview.html','webstra-preview.html','genup-preview.html','westermann-preview.html','sherpa-preview.html','erfolgsazubi-preview.html','onedot-preview.html','synatix-preview.html','nextstrategy-preview.html','welo-preview.html']){
    const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
    await page.setContent(readFileSync(new URL('./studio/'+name,import.meta.url),'utf8'),{waitUntil:'load'});
    assert.match(await page.locator('meta[name=robots]').getAttribute('content'),/^noindex, nofollow(?:, noarchive)?$/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflow '+width+'/'+reducedMotion);
    if(name==='multiplexo-preview.html'){
     await page.getByText('Kontaktablauf mit Testwerten öffnen',{exact:true}).click();
     const selects=page.locator('#mos-kontakt details select');
     await selects.nth(0).selectOption({label:'KI-Automatisierung'});
     await selects.nth(1).selectOption({label:'Backoffice: wiederkehrenden Vorgang prüfen'});
     await page.locator('[data-mos-check]').click();
     assert.match(await page.locator('[data-mos-result]').innerText(),/Backoffice/);
     await selects.nth(1).selectOption({label:'Marketing: Themenbriefing vorbereiten'});
     assert.doesNotMatch(await page.locator('[data-mos-result]').innerText(),/Backoffice/);
     assert.equal(await page.getByRole('button',{name:'Anfrage senden (deaktiviert)'}).isDisabled(),true);
    }else if(name==='multiplexo-invoice-preview.html'){
     await page.locator('#reviewed').check();await page.locator('#approve').click();
     assert.equal(await page.locator('#approved-count').innerText(),'1');
     await page.locator('button[data-key=B]').click();await page.locator('#reviewed').check();
     assert.equal(await page.locator('#approve').isDisabled(),true);
     await page.locator('#gross').fill('95.20');assert.equal(await page.locator('#reviewed').isChecked(),false);
    }else if(name==='kuwezu-preview.html'){
     await page.locator('#generate').click();assert.match(await page.locator('#entry-info').innerText(),/Zeitfenster/);
     await page.locator('#timeline').selectOption({value:'4-6 Wochen'});await page.locator('#scope').fill('Drei Hauptseiten, eine Kontaktstrecke, kein Versand.');
     await page.locator('#generate').click();assert.match(await page.locator('#sheet-data').innerText(),/Webentwicklung/);
     assert.equal(await page.locator('#export').isDisabled(),true);await page.locator('#reviewed').check();await page.locator('#approve').click();
     assert.equal(await page.locator('#export').isDisabled(),false);await page.locator('#scope').fill('Geänderter Testumfang');
     assert.equal(await page.locator('#export').isDisabled(),true);assert.equal(await page.locator('#reviewed').isDisabled(),true);
    }else if(name==='alpine-preview.html'){
     assert.equal(await page.locator('#export').isDisabled(),true);await page.locator('#validate').click();
     assert.equal(await page.locator('#missing').innerText(),'7');assert.equal(await page.locator('#damaged').innerText(),'3');
     assert.equal(await page.locator('#coverage').innerText(),'88,6 %');assert.equal(await page.locator('#export').isDisabled(),true);
     await page.locator('#review').check();assert.equal(await page.locator('#export').isDisabled(),false);
     await page.locator('[data-index="0"][data-key="actual"]').fill('23');assert.equal(await page.locator('#export').isDisabled(),true);
     await page.locator('#errorDemo').click();assert.equal(await page.locator('#review').isDisabled(),true);
     assert.ok(await page.locator('[aria-invalid=true]').count()>0);await page.locator('#reset').click();await page.locator('#validate').click();
     assert.equal(await page.locator('#missing').innerText(),'7');
    }else if(name==='ceogpt-preview.html'){
     assert.equal(await page.locator('#export').innerText(),'JSON lokal herunterladen');
     assert.equal(await page.locator('#runTests').isDisabled(),true);for(const key of ['wissen','mail','kalender','crm'])await page.locator('#src-'+key).selectOption('ready');
     await page.locator('#runTests').click();assert.equal(await page.locator('#testCount').innerText(),'4/4');assert.equal(await page.locator('#makeHandoff').isDisabled(),true);
     for(const box of await page.locator('input[type=checkbox]').all())await box.check();await page.locator('#makeHandoff').click();assert.equal(await page.locator('#export').isDisabled(),false);
     await page.locator('#src-mail').selectOption('blocked');assert.equal(await page.locator('#export').isDisabled(),true);await page.locator('#reset').click();assert.equal(await page.locator('#sourceCount').innerText(),'0/4');
    }else if(name==='europamaut-preview.html'){
     assert.equal(await page.locator('#export').isDisabled(),true);await page.locator('#analyze').click();assert.equal(await page.locator('#flagged').innerText(),'3');assert.equal(await page.locator('#review').isDisabled(),true);
     for(const select of await page.locator('#dispositions select').all())await select.selectOption('INTERNAL_CORRECTION');await page.locator('#review').check();assert.equal(await page.locator('#export').isDisabled(),false);
     await page.locator('#rows [data-key=ref]').first().fill('DEMO-99');assert.equal(await page.locator('#export').isDisabled(),true);
     await page.locator('#clean').click();await page.locator('#analyze').click();assert.equal(await page.locator('#flagged').innerText(),'0');
    }else if(name==='cesarz-preview.html'){
     assert.equal(await page.locator('#score').innerText(),'100/100');assert.equal(await page.locator('#draft').isDisabled(),true);await page.locator('#reviewed').check();await page.locator('#draft').click();assert.equal(await page.locator('#count-drafts').innerText(),'1');assert.equal(await page.locator('#count-sent').innerText(),'0');
     await page.locator('button[data-key=D]').click();assert.equal(await page.locator('#score').innerText(),'100/100');assert.equal(await page.locator('#draft').isDisabled(),true);assert.equal(await page.locator('#reviewed').isDisabled(),true);
     await page.locator('#reset-all').click();assert.equal(await page.locator('#export').isDisabled(),true);
    }else if(name==='webstra-preview.html'){
     assert.equal(await page.locator('#download').innerText(),'JSON lokal herunterladen');
     assert.equal(await page.locator('#review').isDisabled(),true);assert.equal(await page.locator('#download').isDisabled(),true);
     await page.locator('#variant').focus();await page.keyboard.press('ArrowDown');assert.equal(await page.locator('#variant').inputValue(),'vase-terracotta');
     await page.locator('#quantity').fill('2');await page.locator('#add').focus();await page.keyboard.press('Enter');assert.match(await page.locator('#total').innerText(),/84,00/);
     await page.locator('#quantity').fill('2');await page.locator('#add').click();assert.match(await page.locator('#status').innerText(),/Testbestand/);assert.match(await page.locator('#total').innerText(),/84,00/);
     await page.locator('#quantity').fill('1.5');await page.locator('#add').click();assert.match(await page.locator('#status').innerText(),/ganze Stückzahl/);
     await page.locator('#variant').selectOption('vase-moss');assert.equal(await page.locator('#add').isDisabled(),true);
     await page.locator('#variant').selectOption('tray-moss');await page.locator('#quantity').fill('2');await page.locator('#add').click();assert.match(await page.locator('#total').innerText(),/146,00/);
     await page.locator('#review').click();assert.equal(await page.locator('#download').isDisabled(),false);
     const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#download').click()]);
     assert.equal(download.suggestedFilename(),'MASCHINE_OS_Webstra_Warenkorb_Pruefbericht.json');
     const report=JSON.parse(readFileSync(await download.path(),'utf8'));assert.equal(report.total_cents,14600);assert.equal(report.items.length,2);
     assert.equal(report.checkout,false);assert.equal(report.external_effects,false);assert.equal(report.synthetic,true);
     assert.equal(report.items.reduce((sum,item)=>sum+item.quantity*item.unit_price_cents,0),report.total_cents);
     const minus=page.getByRole('button',{name:'Ein Stück Atelier Vase · Terrakotta entfernen',exact:true});await minus.focus();await page.keyboard.press('Enter');
     assert.equal(await page.locator('#download').isDisabled(),true);assert.match(await page.locator('#total').innerText(),/104,00/);
     assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('aria-label')),'Ein Stück Atelier Vase · Terrakotta entfernen');
     await page.locator('#runQA').click();assert.match(await page.locator('#qaCount').innerText(),/7\/7/);assert.match(await page.locator('#total').innerText(),/104,00/);
     await page.locator('#clear').click();assert.equal(await page.locator('#review').isDisabled(),true);
    }else if(name==='contective-preview.html'){
     assert.equal(await page.locator('#export').isDisabled(),true);await page.locator('#briefing button[type=submit]').click();assert.equal(await page.locator('#count').innerText(),'0 / 3');
     for(let i=0;i<3;i++){await page.locator('#variants button').nth(i).click();await page.locator('#review').check();if(i<2)assert.equal(await page.locator('#export').isDisabled(),true);}
     assert.equal(await page.locator('#count').innerText(),'3 / 3');assert.equal(await page.locator('#export').isDisabled(),false);
     await page.locator('#product').fill('Geändertes Testprodukt');assert.equal(await page.locator('#export').isDisabled(),true);assert.equal(await page.locator('#review').isDisabled(),true);
    }else if(name==='genup-preview.html'){
     assert.equal(await page.locator('#export').isDisabled(),true);
     for(const [key,value] of Object.entries({campaign:'focus',audience:'young',channel:'social',objective:'interest'}))await page.locator('#'+key).selectOption(value);
     await page.locator('#days').fill('7');await page.locator('#build').click();await page.locator('#cta').click();assert.match(await page.locator('#mockResult').innerText(),/Kein Formular/);
     await page.locator('#qaButton').click();assert.equal(await page.locator('#qaList .pass').count(),5);
     for(const checkbox of await page.locator('input[type=checkbox]').all())await checkbox.check();await page.locator('#review').click();
     const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
     const report=JSON.parse(readFileSync(await download.path(),'utf8'));assert.equal(report.synthetic,true);assert.equal(report.public_release,false);assert.equal(report.external_effects,false);assert.equal(report.qa.length,5);
     await page.locator('#days').fill('8');assert.equal(await page.locator('#export').isDisabled(),true);
    }else if(name==='westermann-preview.html'){
     for(const [i,v] of ['-2','3','0'].entries())await page.locator('#diff'+i).fill(v);
     await page.locator('#check').click();assert.match(await page.locator('#feedback').innerText(),/3 von 3/);
     await page.locator('#level').selectOption('advanced');for(const [i,v] of ['-4','4','0','-4'].entries())await page.locator('#diff'+i).fill(v);
     await page.locator('#check').click();assert.match(await page.locator('#feedback').innerText(),/4 von 4/);
     await page.locator('#teacherMode').click();assert.equal(await page.locator('#teacher').isVisible(),true);
     const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#download').click()]);
     assert.equal(download.suggestedFilename(),'Inventur_Lernblatt_und_Loesung_advanced.html');
     const packet=readFileSync(await download.path(),'utf8');assert.match(packet,/Lagerbehälter/);assert.doesNotMatch(packet,/<script\\b/i);
    }else if(name==='sherpa-preview.html'){
     assert.equal(await page.locator('#export').isDisabled(),true);
     await page.locator('#theme').selectOption('night');await page.locator('#viewport').selectOption('mobile');await page.locator('#run-qa').click();
     assert.match(await page.locator('#notice').innerText(),/6 von 6/);assert.equal(await page.locator('#export').isDisabled(),true);
     await page.locator('#reviewed').check();await page.locator('#approve').click();
     const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
     const report=JSON.parse(readFileSync(await download.path(),'utf8'));assert.equal(report.synthetic,true);assert.equal(report.externalEffects,false);assert.equal(report.published,false);assert.equal(report.checks.length,6);assert.ok(report.notVerified.includes('actual_browser_visual'));
     await page.locator('#layout').selectOption('stacked');assert.equal(await page.locator('#export').isDisabled(),true);
    }else if(name==='erfolgsazubi-preview.html'){
     assert.equal(await page.locator('#download').isDisabled(),true);
     await page.locator('#options input').nth(0).check();await page.locator('#check').click();assert.match(await page.locator('#feedback').innerText(),/Noch nicht richtig/);assert.equal(await page.locator('#next').isDisabled(),true);
     for(const i of [1,0,2,1]){await page.locator('#options input').nth(i).check();await page.locator('#check').click();await page.locator('#next').click();}
     const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#download').click()]);
     const report=JSON.parse(readFileSync(await download.path(),'utf8'));assert.equal(report.caseId,'A');assert.equal(report.completed,4);assert.equal(report.firstTryCorrect,3);assert.equal(report.personalDataCollected,false);assert.equal(report.externalEffects,false);
     await page.locator('#practice').click();assert.equal(await page.locator('#case-title').innerText(),'Wareneingang B');assert.equal(await page.locator('#download').isDisabled(),true);
    }else if(name==='onedot-preview.html'){
     assert.equal(await page.locator('#download').isDisabled(),true);await page.locator('#validate').click();
     await page.locator('#add').click();await page.locator('#plus').click();await page.locator('#overstock').click();
     assert.equal(await page.locator('#quantity').innerText(),'2');assert.match(await page.locator('#cartStatus').innerText(),/Abgelehnt/);
     await page.locator('#reviewProduct').check();await page.locator('#reviewCart').check();await page.locator('#review').click();
     const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#download').click()]);
     assert.equal(download.suggestedFilename(),'MASCHINE_OS_Commerce_QA_Report.json');
     const report=JSON.parse(readFileSync(await download.path(),'utf8'));assert.equal(report.cart.subtotalMinor,5980);assert.equal(report.checkout,false);assert.equal(report.externalEffects,false);assert.equal(report.cart.attempts.at(-1).allowed,false);
     await page.locator('#price').fill('0.999');assert.equal(await page.locator('#download').isDisabled(),true);await page.locator('#validate').click();assert.match(await page.locator('#validation').innerText(),/Preis/);
     await page.locator('#reset').click();assert.equal(await page.locator('#download').isDisabled(),true);
    }else if(name==='synatix-preview.html'){
     assert.equal(await page.locator('#export').isDisabled(),true);await page.locator('#normalize').click();await page.locator('#reviewed').check();await page.locator('#approve').click();
     const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
     const csv=readFileSync(await download.path(),'utf8');assert.match(csv,/"A";"Musterportal";"TEST-1001"/);assert.match(csv,/"synthetic_local_human_review";"false"/);
     await page.locator('button[data-key=B]').click();await page.locator('#normalize').click();assert.match(await page.locator('#notice').innerText(),/Dringlichkeit fehlt/);assert.equal(await page.locator('#approve').isDisabled(),true);
     await page.locator('#urgency').selectOption('high');await page.locator('#normalize').click();await page.locator('#reviewed').check();await page.locator('#approve').click();
     await page.locator('button[data-key=C]').click();await page.locator('#normalize').click();assert.match(await page.locator('#notice').innerText(),/Dublettenverdacht/);assert.equal(await page.locator('#approve').isDisabled(),true);
     await page.locator('#reset-all').click();assert.equal(await page.locator('#export').isDisabled(),true);
    }else if(name==='nextstrategy-preview.html'){
     assert.equal(await page.locator('#export').isDisabled(),true);await page.locator('#analyze').focus();await page.keyboard.press('Enter');
     assert.equal(await page.locator('#intact').innerText(),'21');assert.match(await page.locator('#proof').innerText(),/Zeile 2: Soll: 24 Stück/);
     assert.equal(await page.locator('#approve').isDisabled(),true);await page.locator('#review').check();await page.locator('#approve').click();
     const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
     assert.equal(download.suggestedFilename(),'MASCHINE_OS_Evidence_Desk_Pruefbericht.json');
     const report=JSON.parse(readFileSync(await download.path(),'utf8'));assert.equal(report.totals.missing,2);assert.equal(report.totals.intact,21);assert.equal(report.modelUsed,false);assert.equal(report.bookingAuthorized,false);assert.equal(report.externalEffects,false);
     await page.locator('#review').uncheck();assert.equal(await page.locator('#export').isDisabled(),true);
     await page.locator('[data-case=B]').click();await page.locator('#analyze').click();assert.match(await page.locator('#issues').innerText(),/Soll fehlt/);assert.equal(await page.locator('#approve').isDisabled(),true);
     await page.locator('[data-case=C]').click();await page.locator('#analyze').click();assert.match(await page.locator('#issues').innerText(),/mehrfach/);assert.equal(await page.locator('#export').isDisabled(),true);
     await page.locator('#reset').click();assert.equal(await page.locator('#expected').innerText(),'–');
    }else if(name==='welo-preview.html'){
     assert.equal(await page.locator('#download').isDisabled(),true);await page.locator('#scan').click();assert.equal(await page.locator('#results .pass').count(),4);
     for(const key of ['fact','recency','evidence','scope'])await page.locator('#'+key).selectOption('Stimmig');
     await page.locator('#decision').selectOption('Akzeptieren');await page.locator('#reason').fill('Bestätigte Quelle S2 und Lagerplatz A geprüft.');await page.locator('#ref-S2').check();
     await page.locator('#review').click();const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#download').click()]);
     assert.equal(download.suggestedFilename(),'MASCHINE_OS_German_Search_Quality_Report.json');const report=JSON.parse(readFileSync(await download.path(),'utf8'));assert.equal(report.expectedSource,'S2');assert.equal(report.variant.claim.quantity,21);assert.equal(report.externalEffects,false);assert.ok(report.rules.every(r=>r.pass));
     await page.locator('#reason').fill('Geänderte Prüfanmerkung');assert.equal(await page.locator('#download').isDisabled(),true);
     for(const variant of ['stale','wrong','scope']){await page.locator('#variant').selectOption(variant);await page.locator('#scan').click();assert.ok(await page.locator('#results .fail').count()>0);for(const key of ['fact','recency','evidence','scope'])await page.locator('#'+key).selectOption('Stimmig');await page.locator('#decision').selectOption('Akzeptieren');await page.locator('#reason').fill('Bestätigte Quelle S2 und Lagerplatz A geprüft.');await page.locator('#ref-S2').check();assert.equal(await page.locator('#review').isDisabled(),true);await page.locator('#decision').selectOption('Überarbeiten');assert.equal(await page.locator('#review').isDisabled(),false);}
     await page.locator('#reset').click();assert.equal(await page.locator('#download').isDisabled(),true);
    }
    await page.close();
   }
   assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }
 console.log(JSON.stringify({check:'direct-work-sample-preview-browser',viewport_motion_cases:102,network_requests:0,external_actions:false,verdict:'pass'}));

 // Actual built-site multi-page acceptance: only the eight exact local assets may load.
 const aveluneRoot='http://127.0.0.1:8080/frontend-studio/prospect/avelune/';
 const allowedAssets=new Set(['index.html','leistungen.html','beratung.html','ergebnis.html','style.css','app.js','motion.js','crew.js','portrait.svg']);
 // Build pipeline integrity: generic menu/scroll/skin passes must never modify these manifest assets.
 for(const name of allowedAssets){
  const source=readFileSync(new URL('./studio/avelune/'+name,import.meta.url));
  const built=readFileSync(new URL('../../../public/frontend-studio/prospect/avelune/'+name,import.meta.url));
  assert.deepEqual(built,source,'Avelune built asset differs from reviewed source: '+name);
 }
 for(const width of [375,768,1440])for(const reducedMotion of ['no-preference','reduce']){
  const mobile=width===375;
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion,serviceWorkers:'block',hasTouch:mobile,isMobile:mobile}),blocked=[],errors=[];
  try{
   await context.route('**/*',async route=>{
    const url=new URL(route.request().url()),root=new URL(aveluneRoot);
    if(url.origin===root.origin&&url.pathname.startsWith(root.pathname)&&allowedAssets.has(url.pathname.slice(root.pathname.length)))await route.continue();
    else {blocked.push(url.href);await route.abort();}
   });
   const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
   const errorsCsp=[];page.on('console',m=>{if(m.type()==='error'&&/Content Security Policy|integrity/i.test(m.text()))errorsCsp.push(m.text())});
   const shape=async name=>{
    assert.equal(new URL(page.url()).pathname,new URL(name,aveluneRoot).pathname);
    assert.equal(await page.locator('meta[name=robots]').getAttribute('content'),'noindex, nofollow, noarchive');
    assert.equal(await page.locator('nav a[aria-current=page]').count(),1);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' overflow '+width+'/'+reducedMotion);
    assert.equal(await page.locator('form,iframe,object,embed').count(),0);
    if(reducedMotion==='reduce'){assert.equal(await page.locator('.motion-legend').isVisible(),false);assert.equal(await page.locator('body.motion-enabled').count(),0);}
    else assert.equal(await page.locator('.motion-legend').isVisible(),true);
   };
   await page.goto(aveluneRoot+'index.html');await shape('index.html');
   assert.equal(await page.locator('img[src="portrait.svg"]').evaluate(e=>e.complete&&e.naturalWidth>0),true);
   await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('href')),'#main-content');
   if(!mobile&&reducedMotion==='no-preference'){await page.locator('nav a[href="leistungen.html"]').hover();assert.equal(await page.locator('.role-cue').getAttribute('data-role'),'Navigation');}
   assert.equal(await page.locator('#crewOrbit .crew-pointer').count(),20);
   if(reducedMotion==='reduce'){assert.equal(await page.locator('#crewOrbit').isVisible(),false);assert.equal(await page.locator('#crewMobile').isVisible(),false);assert.equal(await page.locator('#crewControls').isVisible(),false);assert.equal(await page.getByText('Alle 20 Rollennamen',{exact:true}).isVisible(),true);}
   else if(width>=900){assert.equal(await page.locator('#crewOrbit').isVisible(),true);assert.equal(await page.locator('#crewMobile').isVisible(),false);await page.locator('#crewToggle').click();assert.equal(await page.locator('#crewToggle').getAttribute('aria-pressed'),'true');await page.locator('#crewToggle').click();assert.equal(await page.locator('#crewToggle').getAttribute('aria-pressed'),'false');}
   else {assert.equal(await page.locator('#crewMobile').isVisible(),true);assert.equal(await page.locator('#crewOrbit').isVisible(),false);await page.locator('#crewToggle').click();const crewNames=new Set();for(let i=0;i<5;i++){assert.equal(await page.locator('#crewMobileList .crew-pointer').count(),4);for(const name of await page.locator('#crewMobileList .crew-pointer').evaluateAll(nodes=>nodes.map(n=>n.dataset.role)))crewNames.add(name);await page.locator('#crewNext').click();}assert.equal(crewNames.size,20);}
   await page.locator('nav a[href="leistungen.html"]').click();await shape('leistungen.html');
   await page.locator('[data-filter=color]').click();assert.equal(await page.locator('[data-category]:visible').count(),1);
   if(reducedMotion==='no-preference')assert.equal(await page.locator('.motion-state').textContent(),'Leistungen gefiltert');
   await page.locator('[data-filter=all]').click();assert.equal(await page.locator('[data-category]:visible').count(),3);
   await page.locator('[data-category=color] a[href="beratung.html?service=color"]').click();await shape('beratung.html');
   assert.equal(await page.locator('#bookService').innerText(),'Nuance & Color');assert.equal(await page.locator('#confirmBooking').isDisabled(),true);assert.match(await page.locator('#checkSlot').innerText(),/offen/);
   if(mobile)await page.locator('[data-goal][data-value=soft]').tap();else await page.locator('[data-goal][data-value=soft]').click();
   await page.locator('[data-day][data-value=d2]').click();await page.locator('[data-slot][data-value="13:30"]').click();
   await page.locator('#confirmBooking').click();assert.match(await page.locator('#confirmation').innerText(),/Nichts wurde gesendet oder gebucht/);assert.match(await page.locator('#checkConfirmation').innerText(),/erzeugt/);
   if(reducedMotion==='no-preference')assert.equal(await page.locator('.motion-state').textContent(),'Testreservierung simuliert');
   await page.locator('[data-day][data-value=d3]').click();assert.equal(await page.locator('#confirmBooking').isDisabled(),true);assert.equal(await page.locator('#resultLink').isVisible(),false);assert.match(await page.locator('#checkSlot').innerText(),/offen/);
   await page.locator('[data-day][data-value=d2]').click();await page.locator('[data-slot][data-value="13:30"]').click();await page.locator('#confirmBooking').click();
   await page.locator('#resultLink').click();await shape('ergebnis.html');assert.equal(await page.getByRole('heading',{name:'Vom Testablauf zum Salon-Pilot.'}).isVisible(),true);assert.match(await page.locator('#bookingReadback').innerText(),/Nuance & Color.*Muster-Donnerstag.*13:30/);
   await page.locator('#calculate').click();assert.equal(await page.locator('#hours').innerText(),'6 h');assert.equal(await page.locator('#net').innerText(),'147 €');assert.equal(await page.locator('#export').isDisabled(),true);
   if(reducedMotion==='no-preference')assert.equal(await page.locator('.motion-state').textContent(),'Szenario berechnet');
   await page.locator('#approve').click();const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
   assert.equal(download.suggestedFilename(),'salon-szenario.json');const report=JSON.parse(readFileSync(await download.path(),'utf8'));assert.deepEqual(report.results,{hours:6,value:192,net:147,payback:450/147});assert.equal(report.synthetic,true);assert.equal(report.externalEffects,false);assert.equal(report.reviewedLocally,true);
   if(reducedMotion==='no-preference')assert.equal(await page.locator('.motion-state').textContent(),'Download angefordert');
   await page.locator('#after').fill('9');assert.equal(await page.locator('#export').isDisabled(),true);await page.locator('#calculate').click();assert.match(await page.locator('#calcStatus').innerText(),/Ungültiger Bereich/);assert.equal(await page.locator('#approve').isDisabled(),true);
   await page.locator('#resetCalc').click();assert.equal(await page.locator('#metrics').isVisible(),false);
   for(const invalid of ['service=color&goal=soft&day=d2&slot=13%3A30&slot=16%3A00','service=color&goal=soft&day=d2&slot=bad','service=color&goal=soft&day=d2&slot=13%3A30&extra=foo']){
    await page.goto(aveluneRoot+'ergebnis.html?'+invalid);assert.match(await page.locator('#bookingReadback').innerText(),/Keine gültige/);
   }
   assert.deepEqual(blocked,[]);assert.deepEqual(errors,[]);assert.deepEqual(errorsCsp,[]);
  }finally{await context.close()}
 }
 console.log(JSON.stringify({check:'avelune-four-page-built-site',viewport_motion_cases:6,pages:4,external_requests:0,external_effects:false,verdict:'pass'}));
 // Actual built-site Searchfield multi-page acceptance; only the eight closed assets may load.
 const camediaRoot='http://127.0.0.1:8080/frontend-studio/prospect/camedia/';
 const camediaAssets=new Set(['index.html','audit.html','intent.html','report.html','app.js','crew.js','style.css','search-art.svg']);
 for(const name of camediaAssets){
  const source=readFileSync(new URL('./studio/camedia/'+name,import.meta.url));
  const built=readFileSync(new URL('../../../public/frontend-studio/prospect/camedia/'+name,import.meta.url));
  assert.deepEqual(built,source,'exact built Camedia asset: '+name);
 }
 for(const width of [375,768,1440])for(const reducedMotion of ['no-preference','reduce']){
  const mobile=width===375;
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion,serviceWorkers:'block',hasTouch:mobile,isMobile:mobile}),blocked=[],errors=[];
  try{
   await context.route('**/*',async route=>{
    const url=new URL(route.request().url()),root=new URL(camediaRoot);
    if(url.origin===root.origin&&url.pathname.startsWith(root.pathname)&&camediaAssets.has(url.pathname.slice(root.pathname.length)))await route.continue();
    else {blocked.push(url.href);await route.abort();}
   });
   const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));const errorsCsp=[];
   page.on('console',m=>{if(m.type()==='error'&&/Content Security Policy|integrity/i.test(m.text()))errorsCsp.push(m.text())});
   const shape=async name=>{
    assert.equal(new URL(page.url()).pathname,new URL(name,camediaRoot).pathname);assert.equal(await page.locator('meta[name=robots]').getAttribute('content'),'noindex, nofollow, noarchive');
    assert.equal(await page.locator('nav a[aria-current=page]').count(),1);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' Camedia overflow '+width+'/'+reducedMotion);assert.equal(await page.locator('form,iframe,object,embed').count(),0);
   };
   await page.goto(camediaRoot+'index.html');await shape('index.html');assert.equal(await page.locator('img[src="search-art.svg"]').evaluate(e=>e.complete&&e.naturalWidth>0),true);
   await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('href')),'#main-content');assert.equal(await page.locator('#crewOrbit .crew-pointer').count(),20);
   if(reducedMotion==='reduce'){assert.equal(await page.locator('#crewControls').isVisible(),false);assert.equal(await page.locator('#crewOrbit').isVisible(),false);assert.equal(await page.locator('#crewMobile').isVisible(),false);}
   else if(width>=900){assert.equal(await page.locator('#crewOrbit').isVisible(),true);await page.locator('#crewToggle').click();assert.equal(await page.locator('#crewToggle').getAttribute('aria-pressed'),'true');}
   else{assert.equal(await page.locator('#crewMobile').isVisible(),true);await page.locator('#crewToggle').click();const crewNames=new Set();for(let i=0;i<5;i++){assert.equal(await page.locator('#crewMobileList .crew-pointer').count(),4);for(const n of await page.locator('#crewMobileList .crew-pointer').evaluateAll(nodes=>nodes.map(e=>e.dataset.role)))crewNames.add(n);await page.locator('#crewNext').click();}assert.equal(crewNames.size,20);}
   await page.locator('nav a[href="audit.html"]').click();await shape('audit.html');await page.locator('#runAudit').click();assert.equal(await page.locator('#auditResults .fail').count(),7);
   await page.locator('[data-audit=after]').click();assert.equal(await page.locator('#auditNext').isVisible(),false);await page.locator('#runAudit').click();assert.equal(await page.locator('#auditResults .pass').count(),7);
   await page.locator('#auditNext').click();await shape('intent.html');assert.match(await page.locator('#auditReadback').innerText(),/nach Bearbeitung/);
   for(const topic of ['duration','material','cost']){await page.locator('#topic').selectOption(topic);await page.locator('#answerSelect').selectOption('invalid');await page.locator('#sourceCheck').check();await page.locator('#reviewFaq').click();assert.match(await page.locator('#intentStatus').innerText(),/Nicht freigabefähig/);assert.equal(await page.locator('#intentNext').isVisible(),false);await page.locator('#answerSelect').selectOption('valid');await page.locator('#reviewFaq').click();assert.equal(await page.locator('#intentNext').isVisible(),true);}
   await page.locator('#intentNext').click();await shape('report.html');await page.locator('#calculate').click();assert.equal(await page.locator('#approveReport').isDisabled(),true);
   for(const id of ['reviewAudit','reviewEditorial','reviewScope'])await page.locator('#'+id).check();await page.locator('#approveReport').click();
   const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#exportReport').click()]);assert.equal(download.suggestedFilename(),'Search_Studio_QA_Bericht.json');
   const report=JSON.parse(readFileSync(await download.path(),'utf8'));assert.equal(report.synthetic,true);assert.equal(report.externalEffects,false);assert.equal(report.acceptance.open,0);assert.equal(report.model.basis,'hypothetische Annahmen');assert.equal(report.model.results.hours,40*7/60);assert.equal(report.model.results.value,40*7/60*32);
   await page.locator('#afterMinutes').fill('15');assert.equal(await page.locator('#exportReport').isDisabled(),true);await page.locator('#calculate').click();assert.match(await page.locator('#modelStatus').innerText(),/Ungültiger Bereich/);await page.locator('#resetCalc').click();assert.equal(await page.locator('#metrics').isVisible(),false);
   await page.goto(camediaRoot+'report.html?audit=before&topic=duration&answer=valid');await page.locator('#calculate').click();for(const id of ['reviewAudit','reviewEditorial','reviewScope'])await page.locator('#'+id).check();await page.locator('#approveReport').click();
   const [openDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#exportReport').click()]);const open=JSON.parse(readFileSync(await openDownload.path(),'utf8'));assert.equal(open.acceptance.open,7);assert.match(open.acceptance.status,/offene/);
   for(const invalid of ['audit=after&topic=duration&answer=valid&answer=valid','audit=after&topic=duration&answer=invalid','audit=after&topic=duration&answer=valid&foo=bar']){
    await page.goto(camediaRoot+'report.html?'+invalid);assert.match(await page.locator('#handoffStatus').innerText(),/Kein gültiger/);await page.locator('#calculate').click();for(const id of ['reviewAudit','reviewEditorial','reviewScope'])await page.locator('#'+id).check();assert.equal(await page.locator('#approveReport').isDisabled(),true);
   }
   await page.goto(camediaRoot+'intent.html?audit=after&audit=before');assert.match(await page.locator('#auditReadback').innerText(),/Kein gültiges/);await page.locator('#answerSelect').selectOption('valid');await page.locator('#sourceCheck').check();assert.equal(await page.locator('#reviewFaq').isDisabled(),true);
   assert.deepEqual(blocked,[]);assert.deepEqual(errors,[]);assert.deepEqual(errorsCsp,[]);
  }finally{await context.close()}
 }
 console.log(JSON.stringify({check:'camedia-four-page-built-site',viewport_motion_cases:6,pages:4,external_requests:0,external_effects:false,verdict:'pass'}));
}finally{await browser.close()}
