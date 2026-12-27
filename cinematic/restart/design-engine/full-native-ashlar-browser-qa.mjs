// Actual fixed native Ashlar proof in Chromium. No served route or external customer input.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createHash} from 'node:crypto';
import {renderFullNativeAshlarProof} from './composer/full-native-ashlar-proof.mjs';
const proof=renderFullNativeAshlarProof();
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
   assert.equal(await page.locator('[data-8b-section]').count(),13);
   assert.equal(await page.locator('meta[name=robots]').getAttribute('content'),'noindex, nofollow, noarchive');
   assert.match(await page.locator('#opening').textContent(),/Muster Bau Nord/);
   assert.equal(await page.locator('style[data-8b-part=motion]').count(),1);
   assert.equal(await page.locator('style[data-8b-part=motion]').evaluate(el=>matchMedia(el.media).matches),reducedMotion==='no-preference');
   const media=await page.evaluate(async()=>{
    const imgs=[...document.querySelectorAll('img')];
    for(const img of imgs)img.loading='eager';
    await Promise.all(imgs.map(img=>img.decode()));
    const nativeFonts=[...document.fonts].filter(f=>['Host Grotesk','TikTok Sans'].includes(f.family.replace(/["']/g,'')));
    await Promise.all(nativeFonts.map(f=>f.load()));
    await document.fonts.ready;
    return {images:imgs.map(img=>({embedded:img.src.startsWith('data:image/webp;base64,'),complete:img.complete,width:img.naturalWidth,height:img.naturalHeight})),fonts:nativeFonts.map(f=>({family:f.family.replace(/["']/g,''),status:f.status})),fontSet:document.fonts.status,viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth};
   });
   assert.equal(media.images.length,30);
   assert.ok(media.images.every(i=>i.embedded&&i.complete&&i.width>0&&i.height>0),'all native image nodes must decode');
   assert.deepEqual(media.fonts.map(f=>f.family).sort(),['Host Grotesk','Host Grotesk','TikTok Sans','TikTok Sans','TikTok Sans','TikTok Sans','TikTok Sans','TikTok Sans']);
   assert.ok(media.fonts.every(f=>f.status==='loaded'),'all original font subsets must load from embedded bytes');
   assert.equal(media.fontSet,'loaded');
   assert.ok(media.scrollWidth<=media.viewport+1,'full-native Ashlar horizontal overflow '+width+'/'+reducedMotion);
   assert.equal(await page.locator('[contenteditable],iframe,object,embed,base,video,audio').count(),0);
   const toggle=page.locator('button[popovertarget=index]:not([popovertargetaction])');
   await toggle.click();assert.equal(await page.locator('#index:popover-open').count(),1);
   await page.locator('#index button[popovertargetaction=hide]').click();assert.equal(await page.locator('#index:popover-open').count(),0);
   const faq=page.locator('#faq details');assert.equal(await faq.count(),6);
   await faq.first().locator('summary').click();assert.equal(await faq.first().getAttribute('open'),'');
   assert.match(await faq.first().innerText(),/Tatsächliches Einsatzgebiet vorher erfragen/);
   await faq.first().locator('summary').click();assert.equal(await faq.first().getAttribute('open'),null);
   const form=page.locator('#contact form');
   assert.equal(await page.locator('form').count(),1);assert.equal(await form.count(),1);
   assert.equal(await form.getAttribute('action'),null);assert.equal(await form.getAttribute('method'),null);
   assert.equal(await page.locator('input,textarea').count(),5);
   assert.equal(await form.locator('input:not([readonly]),textarea:not([readonly])').count(),0);
   assert.equal(await form.locator('[name=name]').inputValue(),'Musterperson');
   assert.equal(await form.locator('[name=phone]').inputValue(),'');
   assert.equal(await form.locator('[name=email]').inputValue(),'test@example.invalid');
   assert.equal(await form.locator('[name=address]').inputValue(),'Musterobjekt');
   assert.equal(await form.locator('[name=message]').inputValue(),'');
   assert.equal(await page.locator('select').count(),1);
   assert.deepEqual(await form.locator('select').evaluateAll(nodes=>nodes.map(n=>[n.name,[...n.options].map(o=>o.value)])),[['job',['Küche','Bad','Dachraum','Anbau','Sanierung','Noch offen']]]);
   assert.equal(await page.locator('a:not([href^="#"])').count(),0);
   const initialUrl=page.url();
   await page.evaluate(()=>window.addEventListener('submit',e=>{setTimeout(()=>e.target.dataset.qaSubmitPrevented=String(e.defaultPrevented),0)},{capture:true,once:true}));
   await form.locator('select[name=job]').selectOption({label:'Bad'});
   assert.equal(await form.locator('select[name=job]').inputValue(),'Bad');
   await form.locator('button[type=submit]').click();
   await form.locator('[role=status]').filter({hasText:/no message was sent/i}).waitFor({state:'visible'});
   await page.waitForFunction(()=>document.querySelector('#contact form').dataset.qaSubmitPrevented==='true');
   assert.equal(await form.getAttribute('data-qa-submit-prevented'),'true');
   assert.equal(page.url(),initialUrl,'local test must not navigate or transmit');
   await page.locator('#mos-native-license summary').click();
   assert.equal(await page.locator('#mos-native-license[open]').count(),1);
   assert.match(await page.locator('#mos-native-license pre').innerText(),/SIL OPEN FONT LICENSE/);
   assert.deepEqual(blocked,[]);assert.deepEqual(outgoing,[]);assert.deepEqual(errors,[]);assert.deepEqual(securityErrors,[]);
  }finally{await context.close()}
 }
 console.log(JSON.stringify({check:'full-native-offline-ashlar',html_sha256:proof.receipt.contentHash,viewport_motion_cases:4,sections:13,decodedImages:30,loadedFontSubsets:8,readonly_fields:5,local_quote_test:true,faq:true,form_prevented:true,external_requests:0,external_effects:false,verdict:'pass'}));
}finally{await browser.close()}
