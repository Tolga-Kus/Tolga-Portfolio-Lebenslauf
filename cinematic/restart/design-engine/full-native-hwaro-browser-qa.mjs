// Actual fixed native Hwaro proof in Chromium. No served route or external customer input.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {renderFullNativeHwaroProof} from './composer/full-native-hwaro-proof.mjs';
const proof=renderFullNativeHwaroProof();
assert.equal(createHash('sha256').update(proof.html).digest('hex'),proof.receipt.contentHash);
assert.equal(proof.receipt.published,false);
assert.equal(proof.receipt.externalActions,false);
assert.equal(proof.receipt.browserQa,'not_run');
// Verify 36 exact source image nodes plus one alternate responsive candidate.
const original=readFileSync(new URL('./vendor/templates/hwaro/index.html',import.meta.url),'utf8');
const originalImagePaths=[...original.matchAll(/<img\b[^>]*\bsrc="(img\/[^"\s]+\.webp)"/g)].map(m=>m[1]);
assert.equal(originalImagePaths.length,36);assert.equal(new Set(originalImagePaths).size,36);
const responsivePaths=['img/photo-1614119068601-483274e9dcb7-w190.webp','img/photo-1614119068601-483274e9dcb7-w340.webp'];
assert.match(original,/srcset="img\/photo-1614119068601-483274e9dcb7-w190.webp 190w, img\/photo-1614119068601-483274e9dcb7-w340.webp 340w"/);
assert.equal(originalImagePaths.filter(p=>responsivePaths.includes(p)).length,1);
const sourceUris=new Map([...new Set([...originalImagePaths,...responsivePaths])].map(path=>{
 const bytes=readFileSync(new URL('./vendor/templates/hwaro/'+path,import.meta.url));
 const entry=proof.receipt.mediaAssets.find(a=>a.path==='templates/hwaro/'+path);
 assert.ok(entry);assert.equal(bytes.length,entry.bytes);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256);
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),entry.gitBlob);
 return [path,'data:image/webp;base64,'+bytes.toString('base64')];
}));
assert.equal(new Set(sourceUris.values()).size,37);
const expectedResponsiveUris=responsivePaths.map(x=>sourceUris.get(x));
const expectedSrcset=expectedResponsiveUris.map((src,i)=>src+' '+[190,340][i]+'w').join(', ');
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
   await page.setContent(proof.html,{waitUntil:'load',timeout:60000});
   assert.equal(await page.locator('[data-8b-section]').count(),13);
   assert.equal(await page.locator('meta[name=robots]').getAttribute('content'),'noindex, nofollow, noarchive');
   assert.match(await page.locator('#opening').textContent(),/Muster Restaurant Nord/);
   assert.equal(await page.locator('style[data-8b-part=motion]').count(),1);
   assert.equal(await page.locator('style[data-8b-part=motion]').evaluate(el=>matchMedia(el.media).matches),reducedMotion==='no-preference');
   const media=await page.evaluate(async responsiveUris=>{
    const imgs=[...document.querySelectorAll('img')];
    for(const img of imgs)img.loading='eager';
    await Promise.all(imgs.map(img=>img.decode()));
    const alternate=await Promise.all(responsiveUris.map(async src=>{const img=new Image();img.src=src;await img.decode();return {width:img.naturalWidth,height:img.naturalHeight}}));
    const nativeFonts=[...document.fonts].filter(f=>['Asta Sans','Playwrite US Trad'].includes(f.family.replace(/["']/g,'')));
    await Promise.all(nativeFonts.map(f=>f.load()));
    await document.fonts.ready;
    return {images:imgs.map(img=>({src:img.src,currentSrc:img.currentSrc,srcset:img.getAttribute('srcset'),sizes:img.getAttribute('sizes'),complete:img.complete,width:img.naturalWidth,height:img.naturalHeight})),alternate,clones:[...document.querySelectorAll('#contact .ct-title.is-copy')].map(el=>({inert:el.hasAttribute('inert'),hidden:el.getAttribute('aria-hidden')==='true',text:el.textContent})),fonts:nativeFonts.map(f=>({family:f.family.replace(/["']/g,''),status:f.status})),fontSet:document.fonts.status,viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth};
   },expectedResponsiveUris);
   const motionEnabled=reducedMotion==='no-preference';
   if(motionEnabled)assert.equal(await page.evaluate(()=>CSS.supports('animation-timeline: view()')&&CSS.supports('order: sibling-index()')),true,'required native motion feature support');
   const expectedOriginalUris=originalImagePaths.map(p=>sourceUris.get(p));
   assert.equal(media.images.length,36);
   assert.deepEqual(media.images.map(i=>i.src),expectedOriginalUris);
   assert.equal(new Set(media.images.map(i=>i.src)).size,36);
   assert.ok(media.images.every(i=>i.complete&&i.width>0&&i.height>0),'all native image nodes must decode');
   const responsive=media.images.filter(i=>i.srcset!==null);
   assert.equal(responsive.length,1);assert.equal(responsive[0].srcset,expectedSrcset);assert.equal(responsive[0].sizes,'(max-width: 767px) 63px, 27vw');
   assert.ok(expectedResponsiveUris.includes(responsive[0].currentSrc),'native responsive currentSrc must be an embedded exact candidate');
   assert.ok(media.images.filter(i=>i.srcset===null).every(i=>i.currentSrc===i.src));
   assert.ok(media.alternate.every(i=>i.width>0&&i.height>0),'both responsive candidates must independently decode');
   assert.equal(media.clones.length,motionEnabled?2:0);assert.ok(media.clones.every(c=>c.inert&&c.hidden&&c.text==='Demo ansehen.'));
   assert.deepEqual(media.fonts.map(f=>f.family).sort(),[...Array(93).fill('Asta Sans'),'Playwrite US Trad']);
   assert.ok(media.fonts.every(f=>f.status==='loaded'),'all original font subsets must load from embedded bytes');
   assert.equal(media.fontSet,'loaded');
   // The pinned Hwaro source uses a flow wrapper with precisely two children:
   // a position:fixed header and a closed popover. The wrapper must have zero
   // layout height, but the actual header, bar and visible controls must be real.
   assert.match(original,/<div id="nav" data-8b-section="navigation">\s*<header class="nv"/);
   assert.match(original,/#nav \.nv \{ position: fixed; inset: 0 0 auto;/);
   await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   await page.waitForFunction(()=>window.scrollY===0);
   const sectionBoxes=await page.locator('[data-8b-section]').evaluateAll(nodes=>nodes.map(el=>{const r=el.getBoundingClientRect();return {name:el.getAttribute('data-8b-section'),id:el.id,tag:el.tagName,left:r.left,right:r.right,width:r.width,height:r.height}}));
   const wrapper=sectionBoxes.filter(x=>x.id==='nav'&&x.name==='navigation'&&x.tag==='DIV');
   assert.equal(wrapper.length,1,'exact pinned navigation wrapper');
   assert.ok(wrapper[0].left>=-1&&wrapper[0].right<=media.viewport+1&&wrapper[0].width>0&&Math.abs(wrapper[0].width-media.viewport)<=1);
   assert.equal(wrapper[0].height,0,'fixed header is intentionally outside document flow');
   const contentBoxes=sectionBoxes.filter(x=>x.id!=='nav');
   assert.equal(contentBoxes.length,12,'all content scenes still require positive geometry');
   assert.ok(contentBoxes.every(x=>x.left>=-1&&x.right<=media.viewport+1&&x.width>0&&x.height>0),'original content section geometry '+JSON.stringify(contentBoxes));
   await page.waitForFunction(()=>{const h=document.querySelector('#nav > header.nv');const r=h.getBoundingClientRect();return r.top>=-1&&r.bottom>0&&r.height>0;});
   const navigation=await page.locator('#nav').evaluate(el=>{
    const box=node=>{const r=node.getBoundingClientRect(),css=getComputedStyle(node);return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height,position:css.position,display:css.display,visibility:css.visibility}};
    const header=el.querySelector(':scope > header.nv'),bar=header.querySelector('.nv-bar');
    return {children:[...el.children].map(c=>c.tagName+':'+c.className),header:box(header),bar:box(bar),logo:box(header.querySelector('.nv-logo')),toggle:box(header.querySelector('.nv-toggle')),desktopLinks:[...header.querySelectorAll('.nv-links a')].map(box),popover:box(el.querySelector(':scope > #menu')),height:innerHeight};
   });
   assert.deepEqual(navigation.children,['HEADER:nv','DIV:nv-menu']);
   const visibleInViewport=x=>x.display!=='none'&&x.visibility==='visible'&&x.left>=-1&&x.right<=media.viewport+1&&x.top>=-1&&x.bottom<=navigation.height+1&&x.width>0&&x.height>0;
   assert.equal(navigation.header.position,'fixed');
   assert.ok(Math.abs(navigation.header.width-media.viewport)<=1&&visibleInViewport(navigation.header),'fixed header viewport geometry '+JSON.stringify(navigation.header));
   assert.ok(visibleInViewport(navigation.bar)&&visibleInViewport(navigation.logo)&&visibleInViewport(navigation.toggle),'visible navigation bar, logo and toggle geometry '+JSON.stringify(navigation));
   assert.equal(navigation.popover.display,'none','closed popover contributes no layout height');
   assert.equal(navigation.desktopLinks.length,5,'all original desktop links retained');
   if(width===390)assert.ok(navigation.desktopLinks.every(x=>x.width===0&&x.height===0),'original mobile desktop-links breakpoint');
   else assert.ok(navigation.desktopLinks.every(visibleInViewport),'all original desktop navigation links visible in viewport '+JSON.stringify(navigation.desktopLinks));
   assert.ok(media.scrollWidth<=media.viewport+1,'full-native Hwaro horizontal overflow '+width+'/'+reducedMotion);
   assert.equal(await page.locator('[contenteditable],iframe,object,embed,base,video,audio').count(),0);
   if(width===390){
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await page.waitForFunction(()=>window.scrollY===0);
    const toggle=page.locator('button[popovertarget=menu]:not([popovertargetaction])');
    await toggle.click();assert.equal(await page.locator('#menu:popover-open').count(),1);
    await page.locator('#menu button[popovertargetaction=hide]').click();assert.equal(await page.locator('#menu:popover-open').count(),0);
    await toggle.click();await page.locator('#menu a[href="#grill"]').click();await page.waitForFunction(()=>location.hash==='#grill');assert.equal(await page.locator('#menu:popover-open').count(),0);
   }else{
    await page.locator('#grill a[href="#grill-ssam"]').click();await page.waitForFunction(()=>location.hash==='#grill-ssam');
   }
   const faq=page.locator('#faq details').first();await faq.locator('summary').click();assert.equal(await faq.evaluate(x=>x.open),true);await faq.locator('summary').click();assert.equal(await faq.evaluate(x=>x.open),false);
   const form=page.locator('#contact form');
   assert.equal(await page.locator('form').count(),1);assert.equal(await form.count(),1);
   assert.equal(await form.getAttribute('action'),null);assert.equal(await form.getAttribute('method'),null);
   assert.equal(await page.locator('input,textarea').count(),5);
   assert.equal(await form.locator('input:not([readonly]),textarea:not([readonly])').count(),0);
   assert.equal(await form.locator('[name=name]').inputValue(),'Musterperson');
   assert.equal(await form.locator('[name=phone]').inputValue(),'0000');
   assert.equal(await form.locator('[name=message]').inputValue(),'');
   assert.equal(await form.locator('[name=email]').inputValue(),'demo@example.invalid');
   assert.equal(await form.locator('[name=date]').inputValue(),'2000-01-01');
   assert.equal(await page.locator('select').count(),3);
   assert.deepEqual(await form.locator('select').evaluateAll(nodes=>nodes.map(n=>[n.name,[...n.options].map(o=>o.value)])),[['time',['17:00','17:30','18:00','18:30','19:00','19:30','20:00','20:30','21:00','21:30','22:00']],['guests',['1','2','3','4','5','6']],['room',['Ansicht A','Ansicht B']]]);
   assert.equal(await page.locator('a:not([href^="#"])').count(),0);
   const initialUrl=page.url();
   await page.evaluate(()=>window.addEventListener('submit',e=>{setTimeout(()=>e.target.dataset.qaSubmitPrevented=String(e.defaultPrevented),0)},{capture:true,once:true}));
   await form.locator('select[name=time]').selectOption({label:'18:30'});
   assert.equal(await form.locator('select[name=time]').inputValue(),'18:30');
   await form.locator('select[name=guests]').selectOption({label:'4'});
   assert.equal(await form.locator('select[name=guests]').inputValue(),'4');
   await form.locator('select[name=room]').selectOption({label:'Ansicht B'});
   assert.equal(await form.locator('select[name=room]').inputValue(),'Ansicht B');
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
 console.log(JSON.stringify({check:'full-native-offline-hwaro',html_sha256:proof.receipt.contentHash,viewport_motion_cases:4,sections:13,uniqueDecodedImages:37,decodedImageNodesNormalMotion:36,decodedImageNodesReducedMotion:36,responsiveCandidatesDecoded:2,nativeHeadingClonesNormalMotion:2,nativeHeadingClonesReducedMotion:0,loadedFontSubsets:94,readonly_fields:5,local_menu_navigation:true,local_reservation_test:true,form_prevented:true,external_requests:0,external_effects:false,verdict:'pass'}));
}finally{await browser.close()}
