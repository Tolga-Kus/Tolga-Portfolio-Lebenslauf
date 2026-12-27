// Browser acceptance for the site factory: 390/768/1440 px, no horizontal overflow, no request outside
// the base URL, app-intake ends in a visible dashboard, reduced motion shows it at once, keyboard reaches
// the CTA. Usage: PLAYWRIGHT_MODULE=… node browser-check.mjs <baseUrl> [screenshotDir]
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {BRANCHES} from './tokens.mjs';

if(!process.env.PLAYWRIGHT_MODULE)throw Error('Explicit Playwright module required.');
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const base=(process.argv[2]||'http://127.0.0.1:8080').replace(/\/$/,'');
const shots=process.argv[3]||null;
if(shots)await mkdir(shots,{recursive:true});
const origin=new URL(base).origin;
const browser=await chromium.launch();
try{
 for(const id of Object.keys(BRANCHES)){
  for(const [width,height] of [[390,844],[768,1024],[1440,900]]){
   const ctx=await browser.newContext({viewport:{width,height}});
   const page=await ctx.newPage();
   const foreign=[];
   page.on('request',r=>{if(new URL(r.url()).origin!==origin)foreign.push(r.url());});
   await page.goto(`${base}/site-factory/${id}.html`,{waitUntil:'load'});
   await page.locator('.intake-board').waitFor({state:'visible'});
   await page.waitForFunction(()=>Number(getComputedStyle(document.querySelector('.intake-board')).opacity)>.99,null,{timeout:8000});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`${id} ${width}px overflows`);
   assert.equal(await page.locator('h1').count(),1);
   await page.keyboard.press('Tab');await page.keyboard.press('Tab');
   const reached=await page.evaluate(()=>[...document.querySelectorAll('a')].indexOf(document.activeElement)>=0);
   assert.ok(reached,`${id} keyboard focus missing`);
   const anchors=await page.evaluate(()=>[...document.querySelectorAll('a[href^="#"]')].map(a=>({href:a.hash,targets:[...document.querySelectorAll('[id]')].filter(e=>e.id===a.hash.slice(1)).length})));
   assert.ok(anchors.every(link=>link.targets===1),`${id} broken or ambiguous fragment`);
   await page.locator('.hero .cta').click();
   await page.waitForURL(/#kontakt$/);
   const services=page.locator('#kontakt details.demo-service');
   assert.equal(await services.count(),4);
   await services.nth(0).locator('summary').focus();await page.keyboard.press('Enter');
   assert.equal(await services.nth(0).getAttribute('open'),'');
   assert.match(await services.nth(0).textContent(),/Beispielauswahl/);
   assert.match(await services.nth(0).textContent(),/nichts angefragt oder reserviert/);
   await services.nth(1).locator('summary').click();
   assert.equal(await services.nth(1).getAttribute('open'),'');
   assert.equal(await services.nth(0).getAttribute('open'),null);
   assert.equal(await page.locator('form,input,textarea').count(),0);
   await page.getByRole('link',{name:'Vorlagenhinweis'}).click();
   await page.waitForURL(/#vorlagenhinweis$/);
   assert.match(await page.locator('#vorlagenhinweis').textContent(),/kein realer Betrieb/);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`${id} contact overflow`);
   if(shots)await page.screenshot({path:`${shots}/${id}-${width}.png`,fullPage:true});
   assert.deepEqual(foreign,[],`${id} external requests`);
   await ctx.close();
  }
  const rm=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
  const p=await rm.newPage();
  await p.goto(`${base}/site-factory/${id}.html`,{waitUntil:'load'});
  assert.equal(await p.evaluate(()=>Number(getComputedStyle(document.querySelector('.intake-board')).opacity)),1,`${id} reduced motion board`);
  assert.equal(await p.locator('.intake-tile').first().isVisible(),false,`${id} reduced motion tiles hidden`);
  await rm.close();
 }
 console.log('SITE FACTORY BROWSER PASS: 3 branches × 390/768/1440, no overflow, offline only, intake → dashboard, reduced motion, keyboard, selectable local request flow and valid fragments.');
}finally{await browser.close();}
