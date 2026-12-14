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
  await page.waitForFunction(()=>document.documentElement.dataset.funnelReady==='true');await page.waitForFunction(()=>document.documentElement.dataset.sidebarReady==='true');await page.waitForFunction(()=>document.documentElement.dataset.lumenMotion==='ready'||document.documentElement.dataset.lumenMotion==='fallback');row.checks.lumenMotion=await page.evaluate(()=>document.documentElement.dataset.lumenMotion);if(name==='desktop'){await page.waitForFunction(()=>document.documentElement.dataset.lumenScene==='ready'||document.documentElement.dataset.lumenScene==='fallback');row.checks.lumenScene=await page.evaluate(()=>document.documentElement.dataset.lumenScene);}
  if(await page.locator('.home-card').count()!==10)throw Error('Missing services');
  if(await page.locator('#mos-sidebar a').count()<55)throw Error('Missing sidebar destinations');
  if(await page.locator('a[href*="beatbox"]').count())throw Error('Beatbox leaked into funnel');
  await page.waitForFunction(()=>document.documentElement.dataset.refineReady==='true');
  if(await page.locator('.mos-service-art img').evaluateAll(imgs=>new Set(imgs.map(i=>i.getAttribute('src'))).size)!==10)throw Error('Repeated service visuals');
  await page.locator('#mos-demo-run').click();await page.waitForFunction(()=>document.documentElement.dataset.demoResult==='lager');if(!(await page.locator('#mos-demo-result').textContent()).includes('4 Stück fehlen'))throw Error('Incorrect example result');
  await page.locator('[data-demo="1"]').click();await page.locator('#mos-demo-run').click();await page.waitForFunction(()=>document.documentElement.dataset.demoResult==='mail');
  await page.locator('.mos-more-services summary').click();if(await page.locator('.mos-more-services').getAttribute('open')===null)throw Error('Service expansion failed');row.checks.refinedExamples=true;
  {await page.locator('#mos-menu-toggle').click();if(await page.locator('#mos-sidebar').getAttribute('inert')!==null)throw Error('Sidebar did not open');await page.locator('.side-close').click();}
  await page.locator('#home-contact-form [name=email]').fill('qa@example.invalid');await page.locator('#home-contact-form [name=service]').selectOption({label:'Logistik & Warenfluss'});await page.locator('#home-contact-form button[type=submit]').click();await page.waitForFunction(()=>!document.querySelector('#home-mail-draft').hidden);if(!(await page.locator('#home-mail-draft').getAttribute('href')).includes('qa%40example.invalid'))throw Error('Email draft missing');row.checks.contactDraft=true;
  await page.goto(base,{waitUntil:'domcontentloaded'});await page.screenshot({path:out+'/'+name+'-funnel.png',timeout:60000});
  await page.goto(base+'/overview.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.documentElement.dataset.hubReady==='true');
  row.checks.hubLinks=await page.locator('.mos-group .card').count();if(row.checks.hubLinks<30)throw Error('Missing home links');
  await page.locator('.mos-tabs [data-category=lab]').click();if(await page.locator('.mos-group:not([hidden]) .card:not([hidden])').count()!==1)throw Error('Study category filter');
  if(await page.locator('a[href*="beatbox"]').count()||/beatbox/i.test(await page.locator('body').textContent()))throw Error('Beatbox leaked into home');
  await page.locator('#mos-clear').click();await page.locator('#mos-search').fill('Logistik');if(await page.locator('.mos-group:not([hidden]) .card:not([hidden])').count()<1)throw Error('Search failed');await page.locator('#mos-clear').click();
  await page.screenshot({path:out+'/'+name+'-hub.png',timeout:60000});
  await page.goto(base+'/functions/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.documentElement.dataset.functionCatalog==='ready');if(await page.locator('[data-function]').count()!==26)throw Error('Missing capability records');await page.locator('#function-search').fill('Webrecherche');await page.waitForFunction(()=>document.querySelector('#function-count').textContent==='1 / 26 Funktionen');await page.goto(base+'/functions/fall-wareneingang.html');await page.waitForFunction(()=>document.documentElement.dataset.functionCatalog==='ready');await page.locator('[data-next]').click();if(await page.locator('[data-case-demo]').getAttribute('data-completed')!=='1')throw Error('Case demo failed');row.checks.functionCases=22;
  await page.goto(base+'/business/logistik.html');if(await page.locator('.mos-example').count()!==3)throw Error('Missing project examples');await page.waitForFunction(()=>document.documentElement.dataset.mosNavigation==='ready');await page.locator('#mos-global-nav [data-mos-home]').click();await page.waitForURL(base+'/');
  await page.goto(base+'/spatial/');if(await page.locator('a[href*="beatbox"]').count()||/beatbox/i.test(await page.locator('body').textContent()))throw Error('Beatbox leaked into spatial atlas');if(await page.locator('.grid__item').count()!==16)throw Error('Atlas missing items');
  if(name==='mobile'){if(!await page.locator('.atlas-mobile a').first().isVisible())throw Error('Atlas mobile fallback');}else{await page.waitForFunction(()=>!document.body.classList.contains('loading'));await page.locator('.grid__item').nth(4).click({force:true});await page.waitForFunction(()=>document.querySelector('#preview-5').classList.contains('preview__item--open'));await page.locator('#preview-5 .preview__item-button').waitFor({state:'visible'});row.checks.spatialAtlas=16;}
  await page.goto(base+'/experience.html',{waitUntil:'domcontentloaded'});if(await page.locator('a[href*="beatbox"]').count())throw Error('Beatbox leaked into studio');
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
  await page.goto(base+'/business/phasen.html',{waitUntil:'domcontentloaded'});if(await page.locator('.phase .mos-example').count()!==192)throw Error('Missing phase cases');if(await page.locator('.phase').count()!==192)throw Error('Missing phase catalogue');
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
  row.checks.desktopIcons=await page.locator('#icons button[data-project]').count();
  if(row.checks.desktopIcons!==10)throw Error('Missing local projects');
  await page.locator('#icons button').nth(1).click();
  await page.locator('.tabs button').nth(3).click();
  row.checks.desktopStep=await page.locator('.tabs button[aria-pressed=true]').textContent();
  if(!row.checks.desktopStep.startsWith('04'))throw Error('Simulation did not change');
  await page.screenshot({path:out+'/'+name+'-desktop.png',timeout:60000});
  if(await page.locator('#icons button[data-lab]').count()!==2)throw Error('Missing personal desktop apps');
  await page.locator('[data-lab=beatbox]').click();if(!await page.locator('#content').getByRole('link',{name:'Originalplattform',exact:false}).count())throw Error('Missing original Beatbox link');
  await page.goto(base+'/lab/beatbox.html');if(await page.locator('#beat-grid button').count()!==24)throw Error('Rhythm grid incomplete');await page.locator('#beat-grid button').first().click();if(await page.locator('#beat-grid button').first().getAttribute('aria-pressed')!=='false')throw Error('Rhythm toggle failed');
  await page.goto(base+'/lab/studium.html');if(await page.locator('a[href*="beatbox"]').count())throw Error('Beatbox leaked into study');if(await page.locator('.card a').count()!==4)throw Error('Missing learning websites');row.checks.personalLabs=2;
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
   await page.waitForFunction(()=>document.documentElement.dataset.portfolioLabs==='1',{},{timeout:90000});row.checks.spatialLabs=1;
   if(await page.locator('#mos-nav a[href*="beatbox"]').count())throw Error('Beatbox leaked outside the computer');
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
