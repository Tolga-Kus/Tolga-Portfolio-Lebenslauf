// Actual fixed native Sillage proof in Chromium. No served route or external customer input.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createHash} from 'node:crypto';
import {renderFullNativeSillageProof} from './composer/full-native-sillage-proof.mjs';
const proof=renderFullNativeSillageProof();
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
   assert.equal(await page.locator('h1 .u-hidden').textContent(),'Unabhängige Arbeitsprobe für Muster Agentur Nord: fiktive Produktgestaltung, Webdesign und Datenqualität');
   assert.deepEqual(await page.locator('h1 .m-mark__ink').allTextContents(),[...'MUSTER·']);
   assert.deepEqual(await page.locator('h1 .m-mark__ink').evaluateAll(nodes=>nodes.map(e=>e.getAttribute('data-glyph'))),[...'MUSTER·']);
   assert.equal(await page.locator('style[data-8b-part=motion]').count(),1);
   assert.equal(await page.locator('style[data-8b-part=motion]').evaluate(el=>matchMedia(el.media).matches),reducedMotion==='no-preference');
   const media=await page.evaluate(async()=>{
    const imgs=[...document.querySelectorAll('img')];
    for(const img of imgs)img.loading='eager';
    await Promise.all(imgs.map(img=>img.decode()));
    const nativeFonts=[...document.fonts].filter(f=>['Instrument Sans','Mozilla Headline'].includes(f.family.replace(/["']/g,'')));
    await Promise.all(nativeFonts.map(f=>f.load()));
    await document.fonts.ready;
    return {images:imgs.map(img=>({embedded:img.src.startsWith('data:image/webp;base64,'),complete:img.complete,width:img.naturalWidth,height:img.naturalHeight})),fonts:nativeFonts.map(f=>({family:f.family.replace(/["']/g,''),status:f.status})),fontSet:document.fonts.status,viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth};
   });
   assert.equal(media.images.length,22);
   assert.ok(media.images.every(i=>i.embedded&&i.complete&&i.width>0&&i.height>0),'all native image nodes must decode');
   assert.deepEqual(media.fonts.map(f=>f.family).sort(),['Instrument Sans','Instrument Sans','Mozilla Headline','Mozilla Headline']);
   assert.ok(media.fonts.every(f=>f.status==='loaded'),'all original font subsets must load from embedded bytes');
   assert.equal(media.fontSet,'loaded');
   // Preserve the strict original gate. On failure report actual geometry from
   // this same rendered page; do not hide overflow, change a style or retry.
   if(media.scrollWidth>media.viewport+1){
    const geometry=await page.evaluate(()=>{
     const viewport=innerWidth,round=n=>Math.round(n*100)/100;
     const info=e=>{
      const r=e.getBoundingClientRect(),s=getComputedStyle(e);
      return {tag:e.tagName,id:e.id,cls:typeof e.className==='string'?e.className:'',left:round(r.left),right:round(r.right),width:round(r.width),scrollWidth:e.scrollWidth,clientWidth:e.clientWidth,overflowX:s.overflowX,overflowY:s.overflowY,position:s.position,display:s.display,transform:s.transform,translate:s.translate,scale:s.scale,animationName:s.animationName,contain:s.contain,clipPath:s.clipPath};
     };
     const candidates=[...document.querySelectorAll('body *')].map(e=>{
      const data=info(e);let clippedLeft=data.left,clippedRight=data.right;
      const clippingAncestors=[];
      for(let a=e.parentElement;a&&a!==document.documentElement;a=a.parentElement){
       const style=getComputedStyle(a);
       if(/^(clip|hidden|auto|scroll)$/.test(style.overflowX)){
        const box=a.getBoundingClientRect();clippedLeft=Math.max(clippedLeft,box.left);clippedRight=Math.min(clippedRight,box.right);clippingAncestors.push({id:a.id,cls:typeof a.className==='string'?a.className:'',overflowX:style.overflowX,left:round(box.left),right:round(box.right)});
       }
      }
      return {...data,section:e.closest('[data-8b-section]')?.id||'',clippedLeft:round(clippedLeft),clippedRight:round(clippedRight),clippingAncestors};
     }).filter(e=>e.right>viewport+1||e.left< -1||e.scrollWidth>e.clientWidth+1);
     const excess=e=>Math.max(e.right-viewport,-e.left,e.scrollWidth-e.clientWidth);
     return {viewport,scrollX,document:info(document.documentElement),body:info(document.body),sections:[...document.querySelectorAll('[data-8b-section]')].map(info),largest:candidates.sort((a,b)=>excess(b)-excess(a)).slice(0,20),outsideAfterAncestorClipping:candidates.filter(e=>e.clippedRight>viewport+1||e.clippedLeft< -1).slice(0,20)};
    });
    console.log(JSON.stringify({check:'full-native-offline-sillage-overflow-geometry',width,reducedMotion,measuredScrollWidth:media.scrollWidth,geometry}));
   }
   assert.ok(media.scrollWidth<=media.viewport+1,'full-native Sillage horizontal overflow '+width+'/'+reducedMotion+' scrollWidth='+media.scrollWidth+' viewport='+media.viewport);
   assert.equal(await page.locator('form,textarea,select,[contenteditable],iframe,object,embed,base,video,audio').count(),0);
   const fields=page.locator('input');
   assert.equal(await fields.count(),6);
   assert.deepEqual(await fields.evaluateAll(nodes=>nodes.map(n=>[n.type,n.name,n.value])),['all','campaign','factory','film','social','activation'].map(v=>['radio','works-filter',v]));
   assert.equal(await page.locator('a:not([href^="#"])').count(),0);
   const initialUrl=page.url();
   const all=page.locator('#works label.works__cell:has(input[value=all])');
   const campaign=page.locator('#works label.works__cell:has(input[value=campaign])');
   const matches=page.locator('#works .works__card[data-tags~="campaign"] .works__frame');
   const nonmatches=page.locator('#works .works__card:not([data-tags~="campaign"]) .works__frame');
   assert.equal(await matches.count(),3);assert.equal(await nonmatches.count(),5);
   assert.equal(await all.locator('input').isChecked(),true);
   const visualState=()=>page.locator('#works .works__frame').evaluateAll(nodes=>nodes.map(n=>({matches:n.closest('.works__card').dataset.tags.split(' ').includes('campaign'),opacity:Number(getComputedStyle(n).opacity),filter:getComputedStyle(n).filter})));
   assert.ok((await visualState()).every(v=>v.opacity===1&&v.filter==='none'));
   await campaign.click();assert.equal(await campaign.locator('input').isChecked(),true);
   // The original native filter dims nonmatching cards, it does not hide them.
   // Wait for CSS interpolation rather than forcing/removing animations.
   await page.waitForFunction(()=>[...document.querySelectorAll('#works .works__card:not([data-tags~="campaign"]) .works__frame')].every(n=>Number(getComputedStyle(n).opacity)===.18&&getComputedStyle(n).filter==='grayscale(1)'));
   assert.ok((await visualState()).every(v=>v.matches?v.opacity===1&&v.filter==='none':v.opacity===.18&&v.filter==='grayscale(1)'));
   await all.click();assert.equal(await all.locator('input').isChecked(),true);
   await page.waitForFunction(()=>[...document.querySelectorAll('#works .works__frame')].every(n=>Number(getComputedStyle(n).opacity)===1&&getComputedStyle(n).filter==='none'));
   assert.equal(page.url(),initialUrl,'local filter must not navigate or transmit');
   await page.locator('#mos-native-license summary').click();
   assert.equal(await page.locator('#mos-native-license[open]').count(),1);
   assert.match(await page.locator('#mos-native-license pre').innerText(),/SIL OPEN FONT LICENSE/);
   assert.deepEqual(blocked,[]);assert.deepEqual(outgoing,[]);assert.deepEqual(errors,[]);assert.deepEqual(securityErrors,[]);
  }finally{await context.close()}
 }
 console.log(JSON.stringify({check:'full-native-offline-sillage',html_sha256:proof.receipt.contentHash,viewport_motion_cases:4,sections:12,decodedImages:22,loadedFontSubsets:4,campaign_matches:3,campaign_dimmed:5,filter_reset:true,external_requests:0,external_effects:false,verdict:'pass'}));
}finally{await browser.close()}
