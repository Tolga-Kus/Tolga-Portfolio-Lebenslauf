import { chromium, webkit } from 'playwright';
import fs from 'node:fs/promises';
const output='visual-qa'; await fs.mkdir(output,{recursive:true});
const report=[];
for(const [engine,browserType,viewport,reducedMotion] of [
 ['chromium-desktop',chromium,{width:1440,height:900},'no-preference'],
 ['chromium-mobile',chromium,{width:390,height:844},'no-preference'],
 ['webkit-desktop',webkit,{width:1440,height:900},'no-preference'],
 ['chromium-reduced',chromium,{width:1280,height:800},'reduce']
]){
 let browser;
 const entry={engine,viewport,reducedMotion,errors:[],screenshots:[],checks:[]};
 try{
  browser=await browserType.launch({headless:true,...(browserType===chromium?{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}: {})});
  const page=await browser.newPage({viewport,reducedMotion,deviceScaleFactor:1});
  page.on('pageerror',e=>entry.errors.push('pageerror: '+e.message));
  page.on('console',m=>{if(m.type()==='error')entry.errors.push('console: '+m.text())});
  page.on('requestfailed',r=>entry.errors.push('request failed: '+r.url()+' '+r.failure()?.errorText));
  await page.goto('http://127.0.0.1:8080/',{waitUntil:'domcontentloaded'});
  await page.waitForTimeout(5000);if(reducedMotion==='no-preference')await page.waitForFunction(()=>document.documentElement.classList.contains('has-world'),{},{timeout:20000}).catch(()=>{});
  entry.checks.push(await page.evaluate(()=>({chapters:document.querySelectorAll('[data-chapter]').length,webgl:document.documentElement.classList.contains('has-world'),status:document.querySelector('#world-status')?.textContent,canvas:[document.querySelector('#ice-world')?.width,document.querySelector('#ice-world')?.height],viewport:[innerWidth,innerHeight],lighting:document.documentElement.dataset.lighting,terrain:document.documentElement.dataset.terrain,model:document.documentElement.dataset.model,renderSize:document.documentElement.dataset.renderSize})));
  for(const [name,index] of [['intro',0],['project1',1],['middle',5],['finale',11]]){
   await page.evaluate(i=>{const el=document.querySelector('[data-chapter="'+i+'"]');el?.scrollIntoView({behavior:'instant',block:'center'})},index);
   await page.waitForFunction(i=>document.querySelector('#chapter-number')?.textContent===String(i).padStart(2,'0'),index,{timeout:25000}).catch(()=>{});await page.waitForTimeout(500);await page.mouse.move(Math.floor(viewport.width*.73),Math.floor(viewport.height*.4));
   const file=output+'/'+engine+'-'+name+'.png';await page.screenshot({path:file,timeout:60000});entry.screenshots.push(file);
   entry.checks.push({name,chapter:await page.locator('#chapter-number').textContent()});
  }
  await page.locator('.menu').click();entry.menuOpened=await page.locator('#world-menu').isVisible();
  await page.keyboard.press('Escape');entry.menuClosed=!(await page.locator('#world-menu').isVisible());
  if(reducedMotion==='no-preference')entry.frameTiming=await page.evaluate(()=>new Promise(resolve=>{let samples=[],last=performance.now();setTimeout(()=>resolve({samples:samples.length,note:'measurement timeout on software GPU'}),7000);function loop(now){samples.push(now-last);last=now;if(samples.length<90)requestAnimationFrame(loop);else{samples.sort((a,b)=>a-b);resolve({medianMs:samples[45],p95Ms:samples[85],note:'headless software GPU; not a Mac GPU benchmark'})}}requestAnimationFrame(loop)}));
 }catch(e){entry.errors.push(String(e))}finally{await browser?.close()}
 report.push(entry);await fs.writeFile(output+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(entry));
}
const failed=report.some(r=>r.errors.length||r.checks[0]?.chapters!==12||!r.menuOpened||!r.menuClosed||(r.engine==='chromium-desktop'&&(!r.checks[0]?.webgl||r.checks[0]?.model!=='blender'))||r.checks.slice(1).some(x=>({intro:'00',project1:'01',middle:'05',finale:'11'}[x.name])!==x.chapter));
if(failed)process.exitCode=1;
