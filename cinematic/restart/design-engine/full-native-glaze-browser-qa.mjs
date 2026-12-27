// Actual fixed native Glaze proof in Chromium. No served route or external customer input.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createHash} from 'node:crypto';
import {renderFullNativeGlazeProof} from './composer/full-native-glaze-proof.mjs';
const proof=renderFullNativeGlazeProof();
assert.equal(createHash('sha256').update(proof.html).digest('hex'),proof.receipt.contentHash);
assert.equal(proof.receipt.published,false);
assert.equal(proof.receipt.externalActions,false);
assert.equal(proof.receipt.browserQa,'not_run');
const browser=await chromium.launch();
try{
 for(const width of [390,1440])for(const reducedMotion of ['no-preference','reduce']){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion,serviceWorkers:'block'}),blocked=[],errors=[],securityErrors=[],outgoing=[];
  try{
   await context.route('**/*',async route=>{
    const url=route.request().url();
    if(url.startsWith('data:'))await route.continue();
    else{blocked.push(url);await route.abort();}
   });
   const page=await context.newPage();
   page.on('pageerror',e=>errors.push(e.message));
   page.on('console',m=>{if(m.type()==='error'&&/Content Security Policy|integrity|Failed to decode downloaded font|OTS parsing error/i.test(m.text()))securityErrors.push(m.text())});
   page.on('request',r=>{if(!r.url().startsWith('data:')||r.method()!=='GET')outgoing.push({url:r.url(),method:r.method()})});
   await page.setContent(proof.html,{waitUntil:'load'});
   assert.equal(await page.locator('[data-8b-section]').count(),12);
   assert.equal(await page.locator('meta[name=robots]').getAttribute('content'),'noindex, nofollow, noarchive');
   assert.match(await page.locator('#opening').textContent(),/Muster Nagel Nord/);
   assert.equal(await page.locator('style[data-8b-part=motion]').count(),1);
   assert.equal(await page.locator('style[data-8b-part=motion]').evaluate(el=>matchMedia(el.media).matches),reducedMotion==='no-preference');
   const media=await page.evaluate(async()=>{
    const imgs=[...document.querySelectorAll('img')];
    for(const img of imgs)img.loading='eager';
    await Promise.all(imgs.map(img=>img.decode()));
    const nativeFonts=[...document.fonts].filter(f=>['Gabarito','Onest'].includes(f.family.replace(/["']/g,'')));
    await Promise.all(nativeFonts.map(f=>f.load()));
    await document.fonts.ready;
    return {images:imgs.map(img=>({embedded:img.src.startsWith('data:image/webp;base64,'),complete:img.complete,width:img.naturalWidth,height:img.naturalHeight})),fonts:nativeFonts.map(f=>({family:f.family.replace(/["']/g,''),status:f.status})),fontSet:document.fonts.status,viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth};
   });
   assert.equal(media.images.length,14);
   assert.ok(media.images.every(i=>i.embedded&&i.complete&&i.width>0&&i.height>0),'all native image nodes must decode');
   assert.deepEqual(media.fonts.map(f=>f.family).sort(),['Gabarito','Gabarito','Onest','Onest','Onest','Onest','Onest','Onest','Onest']);
   assert.ok(media.fonts.every(f=>f.status==='loaded'),'all original font subsets must load from embedded bytes');
   assert.equal(media.fontSet,'loaded');
   assert.ok(media.scrollWidth<=media.viewport+1,'full-native Glaze horizontal overflow '+width+'/'+reducedMotion);
   assert.equal(await page.locator('[contenteditable],iframe,object,embed,base,video,audio').count(),0);
   if(width===390){
    const toggle=page.locator('button[popovertarget=site-menu]:not([popovertargetaction])');
    await toggle.click();assert.equal(await page.locator('#site-menu:popover-open').count(),1);
    await page.locator('#site-menu button[popovertargetaction=hide]').click();assert.equal(await page.locator('#site-menu:popover-open').count(),0);
   }
   const form=page.locator('#visit form');
   assert.equal(await page.locator('form').count(),1);assert.equal(await form.count(),1);
   assert.equal(await form.getAttribute('action'),null);assert.equal(await form.getAttribute('method'),null);
   assert.equal(await page.locator('input,textarea').count(),3);
   assert.equal(await form.locator('input:not([readonly]),textarea:not([readonly])').count(),0);
   assert.equal(await form.locator('[name=name]').inputValue(),'Musterperson');
   assert.equal(await form.locator('[name=phone]').inputValue(),'0000');
   assert.equal(await form.locator('[name=note]').inputValue(),'');
   assert.equal(await page.locator('select').count(),2);
   assert.deepEqual(await form.locator('select').evaluateAll(nodes=>nodes.map(n=>[n.name,[...n.options].map(o=>o.value)])),[['finish',['Noch offen','Glass','Chrome','Milk','Bare','Duo','Sculpt','Pediküre']],['day',['Beliebig','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag','Sonntag']]]);
   assert.equal(await page.locator('a:not([href^="#"])').count(),0);
   const initialUrl=page.url();
   // Observe actual form cancellation without changing propagation. Window capture
   // sees the event before the original document guard stops propagation; a later
   // task reads the final defaultPrevented flag after dispatch has completed.
   await page.evaluate(()=>window.addEventListener('submit',e=>{setTimeout(()=>e.target.dataset.qaSubmitPrevented=String(e.defaultPrevented),0)},{capture:true,once:true}));
   await form.locator('select[name=finish]').selectOption({label:'Chrome'});
   await form.locator('select[name=day]').selectOption({label:'Dienstag'});
   assert.equal(await form.locator('select[name=finish]').inputValue(),'Chrome');
   assert.equal(await form.locator('select[name=day]').inputValue(),'Dienstag');
   await form.locator('button[type=submit]').click();
   await form.locator('[role=status]').filter({hasText:/no message was sent/i}).waitFor({state:'visible'});
   await page.waitForFunction(()=>document.querySelector('#visit form').dataset.qaSubmitPrevented==='true');
   assert.equal(await form.getAttribute('data-qa-submit-prevented'),'true');
   assert.equal(page.url(),initialUrl,'local test must not navigate or transmit');
   await page.locator('#mos-native-license summary').click();
   assert.equal(await page.locator('#mos-native-license[open]').count(),1);
   assert.match(await page.locator('#mos-native-license pre').innerText(),/SIL OPEN FONT LICENSE/);
   assert.deepEqual(blocked,[]);assert.deepEqual(outgoing,[]);assert.deepEqual(errors,[]);assert.deepEqual(securityErrors,[]);
  }finally{await context.close()}
 }
 console.log(JSON.stringify({check:'full-native-offline-glaze',html_sha256:proof.receipt.contentHash,viewport_motion_cases:4,sections:12,decodedImages:14,loadedFontSubsets:9,readonly_fields:3,local_appointment_test:true,form_prevented:true,external_requests:0,external_effects:false,verdict:'pass'}));
}finally{await browser.close()}
