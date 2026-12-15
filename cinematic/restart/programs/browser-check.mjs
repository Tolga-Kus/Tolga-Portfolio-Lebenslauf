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
  const assets={'/programs/':'index.html','/programs/programs.css':'programs.css','/programs/programs.mjs':'programs.mjs','/programs/program-logic.mjs':'program-logic.mjs','/programs/ramp-register.html':'ramp-register.html','/programs/ramp-register.mjs':'ramp-register.mjs','/programs/ramp-register-ui.mjs':'ramp-register-ui.mjs'};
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
  await page.getByRole('link',{name:'Lieferverwaltung öffnen',exact:false}).click();
  await page.getByRole('button',{name:'Drei Beispieldaten laden'}).click();
  await result('register-kpis',/Lieferungen: 3/);
  assert.equal(await page.locator('#delivery-rows tr').count(),3);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.locator('#day-filter').fill('2026-12-15');await result('register-kpis',/Lieferungen: 2/);
  await page.locator('#status-filter').selectOption('late');await result('register-kpis',/Lieferungen: 1/);
  await page.getByRole('button',{name:'Bearbeiten DEMO-001',exact:true}).click();
  await page.locator('#delivery-form [name=start]').fill('2026-12-15T08:40');
  await page.getByRole('button',{name:'Änderung speichern',exact:true}).click();
  await result('register-kpis',/Ø Wartezeit: 30 min/);
  await page.locator('#status-filter').selectOption('all');await page.locator('#day-filter').fill('');
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#export-all').click()]);
  assert.equal(download.suggestedFilename(),'rampencontrol-alle.csv');
  const csv=await readFile(await download.path(),'utf8');assert.match(csv,/DEMO-001;.*;10;30;20/);
  await page.locator('#import-csv').setInputFiles({name:'invalid.csv',mimeType:'text/csv',buffer:Buffer.from('invalid')});
  await result('register-status',/CSV nicht übernommen/);assert.equal(await page.locator('#delivery-rows tr').count(),3);
  page.once('dialog',d=>d.accept());
  await page.locator('#import-csv').setInputFiles({name:'roundtrip.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
  await result('register-status',/3 Lieferungen importiert/);
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Entfernen DEMO-003',exact:true}).click();
  await result('register-kpis',/Lieferungen: 2/);
  for(const [name,value] of Object.entries({id:'BROWSER-NEW',planned:'2026-12-15T10:00',arrival:'2026-12-15T10:10',start:'2026-12-15T10:20',end:'2026-12-15T10:30'}))await page.locator('#delivery-form [name='+name+']').fill(value);
  await page.getByRole('button',{name:'Lieferung hinzufügen',exact:true}).click();
  await result('register-kpis',/Lieferungen: 3/);
  await page.getByRole('button',{name:'Bearbeiten BROWSER-NEW',exact:true}).waitFor();
  assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
  console.log('V112 logistics register browser PASS',viewport.width,'px: add/edit/filter, CSV roundtrip, invalid import, delete, no external requests.');
  await context.close();
  console.log('V110 public programs browser PASS',viewport.width,'px: real form input, invalid order, negative result, no payback, reload, no external requests.');
 }
}finally{await browser?.close();await rm(dir,{recursive:true,force:true})}
