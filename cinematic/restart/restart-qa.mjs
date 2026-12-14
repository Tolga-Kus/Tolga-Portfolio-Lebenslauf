import {chromium,webkit} from 'playwright';
import fs from 'node:fs/promises';
const out='restart-qa';await fs.mkdir(out,{recursive:true});
const base=process.env.QA_URL||'http://127.0.0.1:8080';
const report=[];
for(const [name,type,viewport] of [['desktop',chromium,{width:1440,height:900}],['mobile',chromium,{width:390,height:844}],['webkit',webkit,{width:1440,height:900}]]){
 const row={name,errors:[],checks:{}};let browser;
 try{
  browser=await type.launch({headless:true,...(type===chromium?{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}: {})});
  const page=await browser.newPage({viewport,deviceScaleFactor:1});
  page.setDefaultTimeout(45000);
  page.on('pageerror',e=>row.errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))row.errors.push('HTTP '+r.status()+' '+r.url())});
  page.on('console',m=>{if(m.type()==='error'&&/shader|WebGL|GL_INVALID|ReferenceError/.test(m.text()))row.errors.push(m.text())});
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.body.classList.contains('loaded'),{},{timeout:45000});
  row.checks.home=await page.evaluate(()=>({title:document.title,cards:document.querySelectorAll('.work-card').length,webgl:!!window.BG_ENGINE,forms:document.querySelectorAll('form').length,workspace:!!document.querySelector('a[href="./workspace/"]'),gallery:!!document.querySelector('a[href="./gallery/"]')}));
  await page.waitForFunction(()=>document.documentElement.dataset.pixelTransition==='ready');
  row.checks.pixelCells=await page.locator('#mos-pixel-overlay>div').count();
  if(row.checks.pixelCells!==112)throw Error('Pixel overlay incomplete');
  if(name==='desktop'){await page.waitForFunction(()=>document.documentElement.dataset.lusion==='ready');row.checks.lusion=true;}
  await page.screenshot({path:out+'/'+name+'-home.png',timeout:60000});
  if(row.checks.home.cards!==5||!row.checks.home.webgl||row.checks.home.forms!==0||!row.checks.home.workspace||!row.checks.home.gallery)throw Error('Homepage structure failed');
  await page.locator('.work-card').first().scrollIntoViewIfNeeded();
  await page.locator('.work-card').first().click({force:true});
  await page.waitForFunction(()=>document.querySelector('#case-modal').classList.contains('active'));
  row.checks.case=await page.locator('#case-title').textContent();
  if(!row.checks.case.includes('Logistik'))throw Error('Wrong case');
  await page.screenshot({path:out+'/'+name+'-case.png',timeout:60000});
  await page.keyboard.press('Escape');
  await page.goto(base+'/business/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.documentElement.dataset.businessReady==='true');
  row.checks.businessGraphics=await page.locator('.gallery__item img').count();if(row.checks.businessGraphics!==10)throw Error('Missing ten graphics');
  await page.locator('#reveal').scrollIntoViewIfNeeded();await page.locator('#reveal').click();if(await page.locator('.reveal-grid .card').count()!==10)throw Error('Missing project pages');
  await page.locator('[name=volume]').fill('600');await page.waitForFunction(()=>document.querySelector('#hours').textContent.includes('50'));
  row.checks.sectors=await page.locator('.sector-card').count();if(row.checks.sectors!==6)throw Error('Missing sectors');
  await page.goto(base+'/business/pilot.html?branche=industrie&projekt=logistik',{waitUntil:'domcontentloaded'});
  await page.locator('[name=problem]').fill('Test: manuelle Bestandsprüfung');await page.locator('#pilot-form button').click();await page.waitForFunction(()=>document.querySelector('#brief').value.includes('Industrie & Logistik')&&document.querySelector('#brief').value.includes('Bestandsprüfung'));row.checks.pilot=true;
  await page.goto(base+'/business/ketten.html',{waitUntil:'domcontentloaded'});if(await page.locator('.chain-card').count()!==8)throw Error('Missing eight chains');
  await page.goto(base+'/business/kette-jarvis.html',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.documentElement.dataset.chainReady==='true');await page.locator('#lab-next').click();await page.locator('#lab-stop').click();if(!await page.locator('#lab-next').isDisabled())throw Error('Stop failed');await page.locator('#lab-reset').click();for(let i=0;i<4;i++)await page.locator('#lab-next').click();await page.waitForFunction(()=>document.querySelector('[data-chain-lab]').dataset.completed==='4');if(!await page.locator('#lab-next').isDisabled())throw Error('Completion failed');row.checks.chains=true;
  await page.goto(base+'/business/leistungen.html',{waitUntil:'domcontentloaded'});if(await page.locator('.offer').count()!==3)throw Error('Missing offers');row.checks.offers=3;
  await page.goto(base+'/business/phasen.html',{waitUntil:'domcontentloaded'});if(await page.locator('.phase').count()!==192)throw Error('Missing phase catalogue');
  await page.locator('#phase-chapter').selectOption('1');await page.waitForFunction(()=>document.querySelector('#phase-count').textContent==='12 / 192 Phasen');
  await page.goto(base+'/business/logistik.html',{waitUntil:'domcontentloaded'});if(await page.locator('.step').count()!==4)throw Error('Missing detail process');
  await page.screenshot({path:out+'/'+name+'-enterprise.png',timeout:60000});
  await page.goto(base+'/showcase/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.documentElement.dataset.showcaseReady==='true');
  row.checks.showcaseChapters=await page.locator('.feature-copy article').count();if(row.checks.showcaseChapters!==10)throw Error('Missing showcase chapters');
  await page.locator('.feature-copy article').nth(4).scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>document.documentElement.dataset.showcaseProject==='5');
  await page.screenshot({path:out+'/'+name+'-showcase.png',timeout:60000});
  await page.goto(base+'/workspace/desktop.html',{waitUntil:'domcontentloaded'});
  row.checks.desktopIcons=await page.locator('#icons button').count();
  if(row.checks.desktopIcons!==10)throw Error('Missing local projects');
  await page.locator('#icons button').nth(1).click();
  await page.locator('.tabs button').nth(3).click();
  row.checks.desktopStep=await page.locator('.tabs button[aria-pressed=true]').textContent();
  if(!row.checks.desktopStep.startsWith('04'))throw Error('Simulation did not change');
  await page.screenshot({path:out+'/'+name+'-desktop.png',timeout:60000});
  await page.goto(base+'/gallery/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!document.body.classList.contains('loading'),{},{timeout:45000});
  row.checks.gallery=await page.locator('.grid--large .grid__cell-img').count();
  if(row.checks.gallery!==10)throw Error('Missing gallery projects');
  await page.locator('.grid--large .grid__cell-img').first().click();
  await page.waitForTimeout(2000);
  await page.screenshot({path:out+'/'+name+'-zoom.png',timeout:60000});
  row.checks.zoom=await page.evaluate(()=>({item:document.querySelector('#item-1 h2')?.textContent,back:document.querySelector('.back')?.getBoundingClientRect().width>0}));
  if(name==='desktop'){
   await page.goto(base+'/workspace/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>document.querySelector('#webgl canvas')&&document.querySelector('#css'),{},{timeout:45000});
   row.checks.workspaceCanvas=true;
   // The original boot flow requires a user gesture and all source assets.
   await page.waitForTimeout(8000);
   await page.screenshot({path:out+'/workspace-boot.png',timeout:60000});
   await page.goto(base+'/drive/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>document.documentElement.dataset.driveReady==='true',{},{timeout:90000});
   await page.locator('#drive-start').click();
   await page.waitForFunction(()=>document.documentElement.dataset.driveStarted==='true',{},{timeout:60000});
   row.checks.drivingStations=await page.evaluate(()=>window.application.world.sections.projects.items.length);
   if(row.checks.drivingStations!==10)throw Error('Missing driving stations');
   await page.locator('#drive-select').selectOption('2');await page.locator('#drive-jump').click();
   row.checks.drivingJump=await page.evaluate(()=>document.documentElement.dataset.driveStation);
   if(row.checks.drivingJump!=='3')throw Error('Station jump failed');
   await page.screenshot({path:out+'/drive.png',timeout:60000});
  }
 }catch(e){row.errors.push(String(e))}finally{await browser?.close()}
 report.push(row);await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(row));
}
if(report.some(x=>x.errors.length))process.exitCode=1;
