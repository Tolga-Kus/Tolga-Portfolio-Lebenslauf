
/** Independent Chromium QA of exact bytes reopened from sandbox store.
 * No external network or production data. Sandboxed evidence is not Core ledger.
 */
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright';
import {makeSandboxStudioStore} from './composer/private-render-pilot.mjs';
import {createSyntheticPilot,approval} from './composer/private-render-pilot-fixture.mjs';
import {sha256} from './composer/private-renderer.mjs';
const browser=await chromium.launch();
const root=await mkdtemp(join(tmpdir(),'mos-private-render-'));
try{
 for(const template of ['undertone','ashlar','isle-thorne']){
  // Each test uses a separate sandbox, same real V2 fixture scope.
  const path=await mkdtemp(join(tmpdir(),'mos-private-render-'));
  try{
   const store=await makeSandboxStudioStore(path),fixture=createSyntheticPilot(store,{template});
   const result=await fixture.run(approval);
   assert.equal(result.browserQa,'not_run');
   const freshStore=await makeSandboxStudioStore(path),stored=await freshStore.get(fixture.scope,result.ref);
   assert.equal(sha256(stored.html),result.ref.contentHash);
   const checks={desktop:false,mobile375:false,keyboard:false,reducedMotion:false,noExternalRequests:true,noOutboundAction:true,interactiveLocal:false};
   for(const width of [1440,375]){
    const context=await browser.newContext({viewport:{width,height:900},reducedMotion:width===375?'reduce':'no-preference',javaScriptEnabled:true});
    const page=await context.newPage(),outbound=[];
    await context.route('**/*',async route=>{
     outbound.push(route.request().url());await route.abort();
    });
    try{
     await page.setContent(stored.html,{waitUntil:'load'});
     const body=page.locator('body');assert.ok(await body.isVisible());
     assert.equal(await page.locator('form').count(),0);
     assert.equal(await page.locator('a[href^="http"],a[href^="mailto:"],a[href^="tel:"]').count(),0);
     assert.ok((await body.innerText()).includes('Unabhängiger MASCHINE-OS-Prototyp'));
     // Native scene widths match the viewport; horizontal product rail may scroll within its own container.
     const dims=await page.evaluate(()=>({window:innerWidth,document:document.documentElement.scrollWidth}));
     assert.equal(dims.window,width);
     assert.ok(dims.document<=width+2,JSON.stringify({template,width,dims}));
     await page.keyboard.press('Tab');
     assert.ok(await page.evaluate(()=>document.activeElement instanceof HTMLElement&&['A','BUTTON','SUMMARY','SELECT'].includes(document.activeElement.tagName)));
     checks.keyboard=true;
     if(width===375){
      assert.ok(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches));
      const selector=template==='isle-thorne'?'.card svg':'.mos-premium .stage li';
      assert.equal(await page.locator(selector).first().evaluate(el=>getComputedStyle(el).animationName),'none');
      checks.reducedMotion=true;
     }
     if(template==='isle-thorne'){
      await page.locator('[data-add]').first().click();assert.equal(await page.locator('#cart-count').textContent(),'1');
      await page.locator('#cart-review').click();assert.match(await page.locator('#cart-status').textContent(),/Kein Versand, keine Zahlung/);
      assert.equal(await page.locator('#cart button').filter({hasText:'Checkout deaktiviert'}).isDisabled(),true);
     }else{
      await page.locator('.mos-prospect-mock summary').click();await page.locator('.mos-prospect-mock select').nth(0).selectOption({index:1});
      await page.locator('[data-mos-check]').click();assert.match(await page.locator('[data-mos-result]').textContent(),/Keine Buchung, kein Versand/);
      assert.equal(await page.locator('.mos-prospect-mock button[disabled]').count(),1);
     }
     checks.interactiveLocal=true;
     assert.deepEqual(outbound,[]);
     if(width===375)checks.mobile375=true;else checks.desktop=true;
    }finally{await context.close()}
   }
   const qa=await freshStore.recordSandboxQa(fixture.scope,result.ref,{kind:'synthetic_chromium_browser_qa',verifierId:'sandbox-chromium-ci',scope:fixture.scope,artifactId:result.ref.artifactId,versionId:result.ref.versionId,artifactSha256:result.ref.artifactSha256,contentHash:result.ref.contentHash,checks,browserVersion:browser.version()});
   assert.deepEqual(await (await makeSandboxStudioStore(path)).readSandboxQa(fixture.scope,result.ref),qa);
   console.log('Private stored Studio browser QA PASS',template,'desktop/mobile/keyboard/reduced-motion/local-interaction/no-outbound',result.ref.contentHash,qa.qaEvidenceHash);
  }finally{await rm(path,{recursive:true,force:true})}
 }
}finally{await browser.close();await rm(root,{recursive:true,force:true})}
