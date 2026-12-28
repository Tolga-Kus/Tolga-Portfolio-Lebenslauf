// Separate, synthetic QA evidence only. Never upgrade the renderer receipt,
// grant execution rights, serve a route, or save the private page.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {prepareNordsteg} from './jarvis-v2-murmur-private-landing.qa-fixture.mjs';

const hash=b=>createHash('sha256').update(b).digest('hex');
const cases=[
 {width:390,height:844,mobile:true},
 {width:1440,height:900,mobile:false}
];

async function checkPage(browser,{width,height,mobile},reducedMotion,{proof,input,payload}){
 const context=await browser.newContext({
  viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion,
  offline:true,serviceWorkers:'block'
 });
 const problems=[];
 try{
  context.on('request',req=>{if(!req.url().startsWith('data:'))problems.push('network request')});
  await context.route('**/*',route=>{
   if(route.request().url().startsWith('data:'))return route.continue();
   problems.push('unexpected route');
   return route.abort();
  });
  const page=await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror',err=>problems.push(err.message));
  page.on('console',msg=>{if(msg.type()==='error')problems.push(msg.text())});
  page.on('popup',()=>problems.push('popup'));
  const html=proof.bytes.toString('utf8');
  assert.equal(hash(html),proof.receipt.contentHash);
  await page.setContent(html,{waitUntil:'load'});
  assert.equal(await page.title(),input.topic+' · Privater Entwurf');
  const metrics=await page.evaluate(async()=>{
   await window.motionReady;
   const images=[...document.images],fonts=[...document.fonts];
   for(const image of images)image.loading='eager';
   await Promise.all([...images.map(img=>img.decode()),...fonts.map(font=>font.load())]);
   await document.fonts.ready;
   const links=[...document.querySelectorAll('a[href]')].map(a=>a.getAttribute('href'));
   return {
    sections:document.querySelectorAll('[data-8b-section]').length,
    fields:document.querySelectorAll('#mos-approved-fields [data-mos-approved-field]').length,
    images:images.filter(img=>img.naturalWidth&&img.naturalHeight&&img.src.startsWith('data:image/webp;')).length,
    fonts:fonts.filter(font=>font.status==='loaded').length,
    motions:[...new Set(document.getAnimations().map(a=>a.animationName)
     .filter(name=>name==='sources-unfold'||name==='makers-ride'))].sort(),
    brokenLinks:links.filter(href=>!href.startsWith('#')||!document.getElementById(href.slice(1))).length,
    viewport:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,
    touch:navigator.maxTouchPoints>0
   };
  });
  assert.equal(metrics.viewport,width);
  assert.equal(metrics.touch,mobile);
  assert(metrics.overflow<=1,'horizontal overflow at '+width+'/'+reducedMotion);
  assert.equal(metrics.sections,12);
  assert.equal(metrics.fields,70);
  assert.equal(metrics.images,11);
  assert.equal(metrics.fonts,4);
  assert.equal(metrics.brokenLinks,0);
  assert.deepEqual(metrics.motions,reducedMotion==='reduce'?[]:['makers-ride','sources-unfold']);
  // Independent selectors for all 18 mapped values, including the final
  // columns/cards absent from the original three-item browser fixture.
  for(const [selector,values] of [
   ['#noise h1',[input.topic]],['#noise .noise__lead',[payload.hero.subheadline]],
   ['#noise .noise__cta a.m-btn',[payload.cta.label]],['#sources .sources__lead',[input.audience]],
   ['#sources .sources__text',input.benefits],['#note .note__lead',[input.problem]],
   ['#makers .makers__quote p',input.steps],['#manifesto .manifesto__after p.m-text-5',[input.solution]],
   ['#pricing .pricing__lead',[input.offer]],['#footer .footer__lead',[input.topic]]
  ]){
   assert.deepEqual((await page.locator(selector).allTextContents()).map(s=>s.trim()),values,selector);
  }
  const ledger=await page.locator('#mos-approved-fields [data-mos-approved-field]').evaluateAll(nodes=>
   nodes.map(node=>[node.dataset.mosApprovedField,JSON.parse(node.textContent)])
  );
  assert.equal(new Set(ledger.map(([path])=>path)).size,metrics.fields);
  for(const [path,value] of ledger){
   assert(path.startsWith('$.'));
   const expected=path.slice(2).split('.').reduce((entry,key)=>{
    assert(Object.hasOwn(entry,key));
    return entry[key];
   },payload);
   assert.deepEqual(value,expected,path);
  }
  if(mobile){
   await page.locator('button[popovertarget=menu]:not([popovertargetaction])').tap();
   await page.locator('#menu:popover-open').waitFor();
   await page.locator('#menu button[popovertargetaction=hide]').tap();
   await page.locator('#menu:popover-open').waitFor({state:'detached'});
  }
  const link=page.locator('#pricing a[href="#contact"]').first();
  assert.equal((await link.textContent()).trim(),payload.cta.label);
  if(mobile)await link.tap();
  else await link.press('Enter');
  await page.waitForURL(/#contact$/);
  const target=page.url(),form=page.locator('#contact form');
  assert.equal(await form.locator('input[readonly],textarea[readonly]').count(),4);
  assert.equal(await form.locator('input:not([readonly]),textarea:not([readonly])').count(),0);
  assert.equal(await form.getAttribute('action'),null);
  const submit=form.locator('button[type=submit]');
  if(mobile)await submit.tap();
  else await submit.press('Enter');
  await form.locator('[role=status]').filter({hasText:/no message was sent/i}).waitFor();
  assert.equal(page.url(),target);
  assert.deepEqual(problems,[]);
  assert.equal(context.pages().length,1);
  return {width,height,mobile,reducedMotion,...metrics,formPrevented:true,externalRequests:0};
 }finally{await context.close()}
}

export async function checkNordsteg(browser){
 const sample=await prepareNordsteg();
 const {receipt}=sample.proof;
 const results=[];
 for(const viewport of cases){
  for(const motion of ['no-preference','reduce']){
   results.push(await checkPage(browser,viewport,motion,sample));
  }
 }
 assert.equal(receipt.browserQa,'not_run');
 return {
  check:'synthetic-nordsteg-murmur',scope:'private-local-test-only',browser:browser.version(),
  contentHash:receipt.contentHash,approvedInputHash:receipt.approvedInputHash,
  sourceOutcomeHash:receipt.sourceOutcomeHash,receiptHash:receipt.receiptHash,
  cases:results,externalActions:false,published:false,productionReady:false,verdict:'pass'
 };
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const {chromium}=process.env.PLAYWRIGHT_MODULE
  ?await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href)
  :createRequire(import.meta.url)('playwright');
 const browser=await chromium.launch();
 try{console.log(JSON.stringify(await checkNordsteg(browser)))}
 finally{await browser.close()}
}
