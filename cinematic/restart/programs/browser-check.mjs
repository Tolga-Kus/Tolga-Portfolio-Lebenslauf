// Real Chromium, isolated generated public program bundle, synthetic inputs only.
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {buildPrograms} from './build.mjs';
if(!process.env.PLAYWRIGHT_MODULE)throw Error('Explicit Playwright module required.');
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const dir=await mkdtemp(join(tmpdir(),'mos-program-browser-'));
let browser;
try{
 await buildPrograms(dir);
 browser=await chromium.launch({headless:true});
 for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
  const context=await browser.newContext({viewport,serviceWorkers:'block'}),page=await context.newPage();
  const errors=[],unexpected=[];
  page.on('pageerror',e=>errors.push(e.message));
  const origin='https://program-fixture.invalid';
  const assets={'/programs/':'index.html','/programs/programs.css':'programs.css','/programs/programs.mjs':'programs.mjs','/programs/program-logic.mjs':'program-logic.mjs'};
  await context.route('**/*',async route=>{
   const r=route.request(),u=new URL(r.url()),file=assets[u.pathname];
   if(u.origin!==origin||r.method()!=='GET'||!file){unexpected.push(r.method()+' '+u.origin+u.pathname);return route.abort()}
   await route.fulfill({contentType:file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':'text/javascript',body:await readFile(join(dir,file))});
  });
  const result=async(id,re)=>{await page.waitForFunction(({id,source})=>new RegExp(source).test(document.getElementById(id).textContent),{id,source:re.source});};
  await page.goto(origin+'/programs/');
  await result('ramp-result',/Wartezeit: 15 min/);await result('margin-result',/Ergebnis vor Steuern: 60,00/);await result('roi-result',/0,79 Monate/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.locator('#ramp [name=start]').fill('2026-12-15T08:00');
  await result('ramp-result',/Eingaben geändert/);await page.locator('#ramp button').click();await result('ramp-result',/Eingaben ungültig/);
  await page.locator('#ramp [name=start]').fill('2026-12-15T08:40');await page.locator('#ramp button').click();await result('ramp-result',/Wartezeit: 30 min/);
  await page.locator('#margin [name=units]').fill('0');await page.locator('#margin button').click();await result('margin-result',/Ergebnis vor Steuern: -800,00/);
  await page.locator('#roi [name=monthlyCostCents]').fill('1000');await page.locator('#roi button').click();await result('roi-result',/nicht erreichbar/);
  await page.reload();await result('ramp-result',/Wartezeit: 15 min/);
  assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
  await context.close();
  console.log('V110 public programs browser PASS',viewport.width,'px: real form input, invalid order, negative result, no payback, reload, no external requests.');
 }
}finally{await browser?.close();await rm(dir,{recursive:true,force:true})}
