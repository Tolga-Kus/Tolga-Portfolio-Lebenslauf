// Actual fixed native Onda proof in Chromium. No served route or external customer input.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {renderFullNativeOndaProof} from './composer/full-native-onda-proof.mjs';
const proof=renderFullNativeOndaProof();
assert.equal(createHash('sha256').update(proof.html).digest('hex'),proof.receipt.contentHash);
assert.equal(proof.receipt.published,false);
assert.equal(proof.receipt.externalActions,false);
assert.equal(proof.receipt.browserQa,'not_run');
// The original hero and footer reuse one image. Preserve the exact source order
// and multiplicity. Onda has no native decorative copy marker.
const original=readFileSync(new URL('./vendor/templates/onda/index.html',import.meta.url),'utf8');
const originalImagePaths=[...original.matchAll(/<img\b[^>]*\bsrc="(img\/[^"\s]+\.webp)"/g)].map(m=>m[1]);
assert.equal(originalImagePaths.length,27);assert.equal(new Set(originalImagePaths).size,26);
assert.equal(originalImagePaths[0],originalImagePaths.at(-1));assert.doesNotMatch(original,/<[^>]+\sdata-8b-copies=/);
const sourceUris=new Map(originalImagePaths.map(path=>{
 const bytes=readFileSync(new URL('./vendor/templates/onda/'+path,import.meta.url));
 const entry=proof.receipt.mediaAssets.find(a=>a.path==='templates/onda/'+path);
 assert.ok(entry);assert.equal(bytes.length,entry.bytes);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256);
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),entry.gitBlob);
 return [path,'data:image/webp;base64,'+bytes.toString('base64')];
}));
assert.equal(new Set(sourceUris.values()).size,26);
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
   assert.match(await page.locator('#hero').textContent(),/Muster Designstudio Nord/);
   assert.equal(await page.locator('style[data-8b-part=motion]').count(),1);
   assert.equal(await page.locator('style[data-8b-part=motion]').evaluate(el=>matchMedia(el.media).matches),reducedMotion==='no-preference');
   const media=await page.evaluate(async()=>{
    const imgs=[...document.querySelectorAll('img')];
    for(const img of imgs)img.loading='eager';
    await Promise.all(imgs.map(img=>img.decode()));
    const nativeFonts=[...document.fonts].filter(f=>['Gabarito','Onest'].includes(f.family.replace(/["']/g,'')));
    await Promise.all(nativeFonts.map(f=>f.load()));
    await document.fonts.ready;
    return {images:imgs.map(img=>{const copy=img.closest('.is-copy');return {src:img.src,embedded:img.src.startsWith('data:image/webp;base64,'),complete:img.complete,width:img.naturalWidth,height:img.naturalHeight,copy:!!copy,copyInReel:!!copy&&copy.matches('#hero .is-copy'),copyInert:!!copy&&copy.hasAttribute('inert'),copyHidden:!!copy&&copy.getAttribute('aria-hidden')==='true',alt:img.alt}}),fonts:nativeFonts.map(f=>({family:f.family.replace(/["']/g,''),status:f.status})),fontSet:document.fonts.status,viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth};
   });
   const motionEnabled=reducedMotion==='no-preference';
   if(motionEnabled)assert.equal(await page.evaluate(()=>CSS.supports('animation-timeline: view()')&&CSS.supports('order: sibling-index()')),true,'required native motion feature support');
   const expectedOriginalUris=originalImagePaths.map(p=>sourceUris.get(p));
   assert.equal(media.images.length,27);
   assert.equal(new Set(media.images.map(i=>i.src)).size,26);
   assert.deepEqual(media.images.filter(i=>!i.copy).map(i=>i.src),expectedOriginalUris);
   assert.equal(media.images.filter(i=>i.copy).length,0);
   assert.deepEqual(media.images.map(i=>i.src),expectedOriginalUris);
   const expectedMultiplicities=originalImagePaths.map(p=>originalImagePaths.filter(x=>x===p).length);
   assert.deepEqual(expectedOriginalUris.map(src=>media.images.filter(i=>i.src===src).length),expectedMultiplicities);
   assert.ok(media.images.every(i=>i.embedded&&i.complete&&i.width>0&&i.height>0),'all native image nodes must decode');
   assert.deepEqual(media.fonts.map(f=>f.family).sort(),[...Array(2).fill('Gabarito'),...Array(7).fill('Onest')]);
   assert.ok(media.fonts.every(f=>f.status==='loaded'),'all original font subsets must load from embedded bytes');
   assert.equal(media.fontSet,'loaded');
   const sectionBoxes=await page.locator('[data-8b-section]').evaluateAll(nodes=>nodes.map(el=>{const r=el.getBoundingClientRect();return {name:el.getAttribute('data-8b-section'),left:r.left,right:r.right,width:r.width,height:r.height}}));
   assert.ok(sectionBoxes.every(x=>x.left>=-1&&x.right<=media.viewport+1&&x.width>0&&x.height>0),'original section geometry '+JSON.stringify(sectionBoxes));
   assert.ok(media.scrollWidth<=media.viewport+1,'full-native Onda horizontal overflow '+width+'/'+reducedMotion);
   assert.equal(await page.locator('[contenteditable],iframe,object,embed,base,video,audio').count(),0);
   if(width===390){
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await page.waitForFunction(()=>window.scrollY===0);
    const toggle=page.locator('button[popovertarget=menu]:not([popovertargetaction])');
    await toggle.click();assert.equal(await page.locator('#menu:popover-open').count(),1);
    await page.locator('#menu button[popovertargetaction=hide]').click();assert.equal(await page.locator('#menu:popover-open').count(),0);
   }
   const faq=page.locator('#faq details').first();await faq.locator('summary').click();assert.equal(await faq.evaluate(x=>x.open),true);await faq.locator('summary').click();assert.equal(await faq.evaluate(x=>x.open),false);
   const form=page.locator('#contact form'),news=page.locator('#footer form');
   assert.equal(await page.locator('form').count(),2);assert.equal(await form.count(),1);
   assert.equal(await form.getAttribute('action'),null);assert.equal(await form.getAttribute('method'),null);
   assert.equal(await page.locator('input,textarea').count(),5);
   assert.equal(await page.locator('input:not([readonly]),textarea:not([readonly])').count(),0);
   assert.equal(await form.locator('[name=name]').inputValue(),'Musterperson');
   assert.equal(await form.locator('[name=email]').inputValue(),'demo@example.invalid');
   assert.equal(await form.locator('[name=message]').inputValue(),'');
   assert.equal(await page.locator('select').count(),1);
   assert.deepEqual(await form.locator('select').evaluateAll(nodes=>nodes.map(n=>[n.name,[...n.options].map(o=>o.value)])),[['topic',['Eine Marke','Ein Produkt','Eine Kampagne','Noch offen']]]);
   assert.equal(await page.locator('a:not([href^="#"])').count(),0);
   const initialUrl=page.url();
   await page.evaluate(()=>window.addEventListener('submit',e=>{setTimeout(()=>e.target.dataset.qaSubmitPrevented=String(e.defaultPrevented),0)},{capture:true,once:true}));
   await form.locator('select[name=topic]').selectOption({label:'Ein Produkt'});
   assert.equal(await form.locator('select[name=topic]').inputValue(),'Ein Produkt');
   await form.locator('button[type=submit]').click();
   await form.locator('[role=status]').filter({hasText:/no message was sent/i}).waitFor({state:'visible'});
   await page.waitForFunction(()=>document.querySelector('#contact form').dataset.qaSubmitPrevented==='true');
   assert.equal(await form.getAttribute('data-qa-submit-prevented'),'true');
   assert.equal(page.url(),initialUrl,'local test must not navigate or transmit');
   assert.equal(await form.locator('[name=company]').inputValue(),'Musterfirma');
   assert.equal(await news.getAttribute('action'),null);assert.equal(await news.getAttribute('method'),null);
   assert.equal(await news.locator('[name=email]').inputValue(),'news@example.invalid');
   await page.evaluate(()=>window.addEventListener('submit',e=>{setTimeout(()=>e.target.dataset.qaSubmitPrevented=String(e.defaultPrevented),0)},{capture:true,once:true}));
   await news.locator('button[type=submit]').click();await news.locator('[role=status]').filter({hasText:/no message was sent/i}).waitFor({state:'visible'});
   await page.waitForFunction(()=>document.querySelector('#footer form').dataset.qaSubmitPrevented==='true');
   assert.equal(page.url(),initialUrl,'newsletter local test must not navigate or transmit');
   await page.locator('#mos-native-license summary').click();
   assert.equal(await page.locator('#mos-native-license[open]').count(),1);
   assert.match(await page.locator('#mos-native-license pre').innerText(),/SIL OPEN FONT LICENSE/);
   assert.deepEqual(blocked,[]);assert.deepEqual(outgoing,[]);assert.deepEqual(errors,[]);assert.deepEqual(securityErrors,[]);
  }finally{await context.close()}
 }
 console.log(JSON.stringify({check:'full-native-offline-onda',html_sha256:proof.receipt.contentHash,viewport_motion_cases:4,sections:12,uniqueDecodedImages:26,decodedImageNodesNormalMotion:27,decodedImageNodesReducedMotion:27,loadedFontSubsets:9,readonly_fields:5,local_project_test:true,local_newsletter_test:true,form_prevented:true,external_requests:0,external_effects:false,verdict:'pass'}));
}finally{await browser.close()}
