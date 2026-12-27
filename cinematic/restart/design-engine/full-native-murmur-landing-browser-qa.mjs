// Mandatory real Chromium test of the bound private local Murmur landing.
// No route, browser upload, external action or user/customer data.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {makeTrustedMurmurLandingPreparer} from '../customer/jarvis-v2-trusted-render-preparer.mjs';
import {pilotInput,pilotPayload} from '../customer/jarvis-v2-landing-validator.fixture.mjs';
import {renderFullNativeOfflineProof} from './composer/full-native-offline-proof.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),t=1900000000000;
const inputBytes=Buffer.from(JSON.stringify(pilotInput,null,1)),p=pilotPayload();
const binding={tenantId:id(1),userId:id(2),sessionId:id(3),orderId:id(4),approvalId:id(5),requestId:id(5),missionId:id(6),resultRef:id(7),intentId:id(8),stepIndex:1,approvedInputHash:hash(inputBytes),coreCommit:'a'.repeat(40),grantEvidenceHash:'b'.repeat(64)};
const outcome={status:'draft_ready',tenantId:binding.tenantId,orderId:binding.orderId,approvalId:binding.approvalId,requestId:binding.requestId,resultRef:binding.resultRef,productionReady:false,reviewRequired:true,payload:p};
const row={binding:{...binding},activeOwner:true,protocolVersion:2,capability:'landing_page.draft.generate',grantEnabled:true,grantCheckedAt:t-1,sessionExpiresAt:t+100,approvalExpiresAt:t+100,grantExpiresAt:t+100,intentExpiresAt:t+100,intentState:'pending_review',inputBytes,outcomeBytes:Buffer.from(JSON.stringify(outcome))};
const prep=makeTrustedMurmurLandingPreparer({readVerifiedSource:async asked=>{assert.deepEqual(asked,binding);return row},now:()=>t});
const proof=prep.inspect(await prep.prepare(binding),binding),html=proof.bytes.toString('utf8');
assert.equal(proof.receipt.contentHash,hash(proof.bytes));assert.equal(proof.renderApprovalIssued,false);assert.equal(proof.receipt.browserQa,'not_run');
assert.equal(proof.receipt.storage,'none');assert.equal(proof.receipt.productionReady,false);assert.equal(proof.receipt.published,false);assert.equal(proof.receipt.externalActions,false);
const fixed=renderFullNativeOfflineProof();
const assets=fixed.receipt.mediaAssets;
assert.deepEqual(proof.receipt.mediaAssets,assets);
// Independent expected field-to-DOM map. Do not rely on renderer slot indices.
const required={
 noise:[['h1.noise__title',p.hero.headline],['.noise__lead',p.hero.subheadline],['.noise__cta a.m-btn',p.cta.label]],
 sources:[['.sources__lead',p.target_audience],...p.benefits.map((v,i)=>['.sources__col:nth-child('+(i+1)+') .sources__text',v])],
 note:[['.note__lead',p.problem]],
 makers:p.how_it_works.map((v,i)=>['.makers__card:nth-child('+(i+1)+') .makers__quote p',v]),
 manifesto:[['.manifesto__after p.m-text-5',p.solution]],
 pricing:[['.pricing__lead',p.offer_text]],
 footer:[['.footer__lead',p.topic_title]]
};
const leaves=(v,path='$')=>v===null||typeof v!=='object'||Array.isArray(v)&&!v.length?[[path,v]]:Object.entries(v).flatMap(([k,x])=>leaves(x,path+'.'+k));
const expected=Object.fromEntries(leaves(p));assert.equal(Object.keys(expected).length,66);
const browser=await chromium.launch();
try{
 for(const width of [390,1440])for(const reducedMotion of ['no-preference','reduce']){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion,serviceWorkers:'block'}),blocked=[],outgoing=[],errors=[],securityErrors=[];
  try{
   await context.route('**/*',async route=>{
    const url=route.request().url();
    if(url.startsWith('data:'))await route.continue();
    else {blocked.push(url);await route.abort()}
   });
   const page=await context.newPage();
   page.on('pageerror',e=>errors.push(e.message));
   page.on('console',m=>{if(m.type()==='error')securityErrors.push(m.text())});
   page.on('request',r=>{if(!r.url().startsWith('data:')||r.method()!=='GET')outgoing.push({url:r.url(),method:r.method()})});
   await page.setContent(html,{waitUntil:'load'});
   assert.equal(await page.locator('[data-8b-section]').count(),12);
   assert.equal(await page.locator('meta[name=robots]').getAttribute('content'),'noindex, nofollow, noarchive');
   await page.evaluate(async()=>{await window.motionReady;await document.fonts.ready});
   const media=await page.evaluate(async()=>{
    const imgs=[...document.querySelectorAll('img')];for(const img of imgs)img.loading='eager';
    await Promise.all(imgs.map(img=>img.decode()));
    const nativeFonts=[...document.fonts].filter(f=>['Gabarito','Rethink Sans'].includes(f.family.replace(/["']/g,'')));
    await Promise.all(nativeFonts.map(f=>f.load()));await document.fonts.ready;
    return {images:imgs.map(img=>({src:img.src,complete:img.complete,w:img.naturalWidth,h:img.naturalHeight})),fonts:nativeFonts.map(f=>({family:f.family.replace(/["']/g,''),status:f.status})),fontSet:document.fonts.status,viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth};
   });
   assert.equal(media.images.length,11);
   const imgHashes=media.images.map(i=>{assert(i.src.startsWith('data:image/webp;base64,')&&i.complete&&i.w>0&&i.h>0);return hash(Buffer.from(i.src.split(',')[1],'base64'))});
   assert.deepEqual(imgHashes.sort(),assets.filter(x=>x.path.endsWith('.webp')).map(x=>x.sha256).sort());
   assert.equal(media.fonts.length,4);assert.deepEqual(media.fonts.map(f=>f.family).sort(),['Gabarito','Gabarito','Rethink Sans','Rethink Sans']);assert(media.fonts.every(x=>x.status==='loaded'));
   assert.equal(media.fontSet,'loaded');assert.ok(media.scrollWidth<=media.viewport+1,'horizontal overflow '+width+'/'+reducedMotion);
   const styles=await page.evaluate(()=>[...document.querySelectorAll('style[data-8b-part^="scene:"]')].map(e=>({part:e.dataset['8bPart']||e.getAttribute('data-8b-part'),matches:matchMedia(e.media).matches})));
   assert(styles.length>0&&styles.every(x=>x.matches===(reducedMotion==='no-preference')));
   const motion=await page.evaluate(()=>{
    const names=['sources-unfold','makers-ride','noise-sort'];
    return {supported:CSS.supports('animation-timeline: view()')&&CSS.supports('order: sibling-index()'),names:[...document.getAnimations()].map(a=>a.animationName).filter(n=>names.includes(n))};
   });
   if(reducedMotion==='no-preference'){assert(motion.supported,'native animation features unsupported');assert(motion.names.includes('sources-unfold')&&motion.names.includes('makers-ride'),'real native scroll animations absent')}
   else assert.deepEqual(motion.names,[]);
   // All sections must themselves fit the viewport; scrollytelling has moving
   // inner elements, so sample its actual scroll positions to prove all
   // approved native primary values can be seen with complete text fragments.
   const sceneGeometry=await page.evaluate(()=>[...document.querySelectorAll('[data-8b-section]')].map(e=>{const r=e.getBoundingClientRect();return {id:e.id,left:r.left,right:r.right,width:r.width,viewport:innerWidth}}));
   for(const g of sceneGeometry)assert(g.width>0&&g.left>=-1&&g.right<=g.viewport+1,JSON.stringify(g));
   // The original navigation hides outside its top scene on scroll. Exercise
   // the real mobile menu while the visitor is at the top, before traversing
   // all twelve scenes and the review ledger; never force an off-screen click.
   if(width===390){
    await page.evaluate(async()=>{scrollTo({top:0,behavior:'instant'});await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))) });
    const toggle=page.locator('button[popovertarget=menu]:not([popovertargetaction])');
    assert.equal(await toggle.count(),1);
    const bounds=await toggle.evaluate(e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height,viewport:innerWidth,screenHeight:innerHeight}});
    assert(bounds.width>0&&bounds.height>0&&bounds.left>=-1&&bounds.right<=bounds.viewport+1&&bounds.top>=-1&&bounds.bottom<=bounds.screenHeight+1,'mobile menu inaccessible at page top '+JSON.stringify(bounds));
    await toggle.click();assert.equal(await page.locator('#menu:popover-open').count(),1);
    await page.locator('#menu button[popovertargetaction=hide]').click();assert.equal(await page.locator('#menu:popover-open').count(),0);
   }
   for(const [anchor,fields] of Object.entries(required)){
    for(const [selector,value]of fields){const el=page.locator('#'+anchor+' '+selector);assert.equal(await el.count(),1,anchor+' '+selector);assert.equal((await el.textContent()).trim(),value)}
    const visible=await page.evaluate(async({anchor,selectors})=>{
     const root=document.getElementById(anchor),bounds=root.getBoundingClientRect(),top=bounds.top+scrollY,bottom=top+bounds.height;
     const seen=new Set(),last=[];
     const testText=el=>{
      const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),rs=[];let n;
      while(n=walker.nextNode()){if(!n.textContent.trim())continue;const range=document.createRange();range.selectNodeContents(n);rs.push(...range.getClientRects())}
      const rects=rs.filter(r=>r.width>0&&r.height>0);
      if(!rects.length||getComputedStyle(el).visibility!=='visible')return false;
      // Real scrollytelling clips moving cards; a value must fit its visible
      // stage and screen at some sampled scroll location, not merely exist.
      for(const r of rects){
       if(r.left< -1||r.right>innerWidth+1||r.top< -1||r.bottom>innerHeight+1)return false;
       for(let p=el;p&&p!==document.body;p=p.parentElement){
        const s=getComputedStyle(p),b=p.getBoundingClientRect();
        if(/hidden|clip|auto|scroll/.test(s.overflowX)&&(r.left<b.left-1||r.right>b.right+1))return false;
        if(/hidden|clip|auto|scroll/.test(s.overflowY)&&(r.top<b.top-1||r.bottom>b.bottom+1))return false;
       }
      }
      return true;
     };
     for(let i=0;i<=24;i++){
      const target=Math.max(0,top-innerHeight*.35+(bottom-top+innerHeight*.35)*i/24);
      scrollTo({top:target,behavior:'instant'});await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      selectors.forEach((s,j)=>{if(testText(root.querySelector(s)))seen.add(j)});
      if(seen.size===selectors.length)break;
     }
     selectors.forEach((s,j)=>{if(!seen.has(j)){const el=root.querySelector(s),r=el.getBoundingClientRect();last.push({selector:s,rect:[r.left,r.top,r.right,r.bottom]})}});
     return {seen:seen.size,last};
    },{anchor,selectors:fields.map(x=>x[0])});
    assert.equal(visible.seen,fields.length,'native field not fully visible '+width+'/'+reducedMotion+'/'+anchor+' '+JSON.stringify(visible.last));
   }
   const ledger=await page.evaluate(()=>[...document.querySelectorAll('#mos-approved-fields [data-mos-approved-field]')].map(e=>{
    const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),rects=[];let n;
    while(n=w.nextNode()){if(!n.textContent.trim())continue;const range=document.createRange();range.selectNodeContents(n);rects.push(...range.getClientRects())}
    return {path:e.dataset.mosApprovedField,value:JSON.parse(e.textContent),fits:rects.length>0&&rects.every(r=>r.left>=-1&&r.right<=innerWidth+1),visible:getComputedStyle(e).visibility==='visible'&&e.getBoundingClientRect().height>0};
   }));
   assert.equal(ledger.length,66);assert.equal(new Set(ledger.map(x=>x.path)).size,66);
   for(const x of ledger){assert(Object.hasOwn(expected,x.path));assert.deepEqual(x.value,expected[x.path]);assert(x.fits&&x.visible,'ledger clipping/invisibility '+x.path)}
   const cta=page.locator('#pricing a[href="#contact"]').first();assert.equal((await cta.textContent()).trim(),p.cta.label);await cta.click();assert(page.url().endsWith('#contact'));
   assert.equal(await page.locator('iframe,object,embed,base,video,audio,a[href^="http"],a[href^="mailto:"],a[href^="tel:"]').count(),0);
   const form=page.locator('#contact form');assert.equal(await form.count(),1);assert.equal(await form.getAttribute('action'),null);assert.equal(await form.getAttribute('method'),null);assert.equal(await form.locator('input,textarea').count(),4);assert.equal(await form.locator('input:not([readonly]),textarea:not([readonly])').count(),0);
   const initialUrl=page.url();await form.locator('button[type=submit]').click();await form.locator('[role=status]').filter({hasText:/no message was sent/i}).waitFor({state:'visible'});assert.equal(page.url(),initialUrl);
   await page.locator('#mos-native-license summary').click();assert.equal(await page.locator('#mos-native-license[open]').count(),1);
   assert.deepEqual(blocked,[]);assert.deepEqual(outgoing,[]);assert.deepEqual(errors,[]);assert.deepEqual(securityErrors,[]);
  }finally{await context.close()}
 }
 console.log(JSON.stringify({check:'full-native-murmur-v2-landing',html_sha256:proof.receipt.contentHash,viewport_motion_cases:4,sections:12,decodedImages:11,loadedFontSubsets:4,approvedFields:66,mappedNativeSlots:14,actualNativeMotion:true,formPrevented:true,externalRequests:0,externalEffects:false,verdict:'pass'}));
}finally{await browser.close()}
