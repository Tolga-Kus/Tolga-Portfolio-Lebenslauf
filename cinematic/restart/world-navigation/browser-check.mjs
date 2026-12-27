// Verify new real built-site navigation on desktop/mobile and a reduced-motion 2D fallback.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=(process.argv[2]||'http://127.0.0.1:8080').replace(/\/$/,'');
const browser=await chromium.launch({headless:true});
try{
 for(const width of [375,1440]){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  const external=[];
  await context.route('**/*',r=>{if(r.request().url().startsWith(base+'/'))return r.continue();external.push(r.request().url());return r.abort()});
  const page=await context.newPage();
  assert.equal((await page.goto(base+'/design/')).status(),200);
  const routes=await page.locator('article.tile').evaluateAll(tiles=>tiles.flatMap(t=>{
   const a=t.querySelector('a[data-world-experience]');
   const primary=t.querySelector('a.cta:not([data-world-experience])');
   return a&&primary?[{page:primary.href,target:a.href,scene:a.dataset.worldExperience}]:[];
  }));
  assert.equal(routes.length,22);
  assert.equal(new Set(routes.map(r=>r.page)).size,22);
  for(const route of routes){
   assert.ok(route.page.startsWith(base+'/design/'));
   assert.ok(route.target.startsWith(base+'/design/vorlagen/'));
   assert.equal((await page.goto(route.page)).status(),200);
   const link=page.locator('a[data-world-experience]');
   assert.equal(await link.count(),1);
   assert.equal(await link.getAttribute('data-world-experience'),route.scene);
   assert.equal(await link.evaluate(a=>a.href),route.target);
   assert.ok(await link.isVisible());
  }
  for(const scene of ['galerie','karussell','kinosaal']){
   const route=routes.find(r=>r.scene===scene);
   assert.ok(route);
   await page.goto(route.page);
   await Promise.all([page.waitForURL(route.target),page.locator('a[data-world-experience]').click()]);
   await page.waitForFunction(()=>document.querySelector('[data-tpl-status]')?.textContent?.trim().length>0);
   assert.equal(await page.locator('html.tpl-3d').count(),0);
   assert.ok(await page.locator('a[href="../../../#kontakt"]').first().isVisible());
  }
  assert.deepEqual(external,[]);
  await context.close();
  console.log('PASS '+width+'px: all 22 links + three reduced-motion click journeys');
 }
}finally{await browser.close()}
