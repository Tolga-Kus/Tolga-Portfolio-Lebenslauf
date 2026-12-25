import {chromium} from "playwright";
import fs from "node:fs/promises";
const base=process.argv[2]||"http://127.0.0.1:8080";
const out="sections-studio-qa";await fs.mkdir(out,{recursive:true});
const errors=[],external=[];
const browser=await chromium.launch({headless:true});
try{
 for(const [name,width,height] of [["1440",1440,1000],["390",390,844]]){
  const context=await browser.newContext({viewport:{width,height},reducedMotion:"reduce"});
  const page=await context.newPage();page.on("pageerror",e=>errors.push(name+": "+e.message));
  const observer=req=>{try{if(new URL(req.url()).origin!==new URL(base).origin)external.push(req.url());}catch{}};
  page.on("request",observer);
  await page.goto(base+"/sections-studio.html",{waitUntil:"networkidle"});
  await page.getByRole("heading",{name:"Seite aus Bausteinen"}).waitFor();
  if(await page.locator("#ss-library button").count()!==31)throw Error(name+": catalog count");
  if(await page.locator("#ss-list .ss-item").count()!==10)throw Error(name+": initial Barber template");
  await page.locator("#ss-template").selectOption("practice");await page.locator("#ss-load-template").click();
  if(await page.locator("#ss-list .ss-item").count()!==10)throw Error(name+": Practice template");
  await page.locator("#ss-template").selectOption("craft");await page.locator("#ss-load-template").click();
  if(await page.locator("#ss-list .ss-item").count()!==9)throw Error(name+": Handwerk template");
  const craftFrame=page.frameLocator("#ss-frame");
  await craftFrame.getByRole("heading",{name:"Ihr Raum. Ihre Idee.",exact:true}).waitFor();
  if(await craftFrame.locator('h1').count()!==1)throw Error(name+": one semantic main title");
  const hero=craftFrame.locator('#block-1 a');
  if(await hero.getAttribute('href')!=='#block-2')throw Error(name+": hero CTA target");
  const background=await craftFrame.locator('#block-1').evaluate(el=>getComputedStyle(el).backgroundColor);
  if(background!=="rgb(24, 59, 50)")throw Error(name+": hero background is not applied");
  await hero.click();
  await craftFrame.locator('#block-2:target').waitFor();
  const details=craftFrame.locator('#block-2 details');await details.locator('summary').click();
  if(!await details.locator('.detail').isVisible())throw Error(name+": real detail disclosure");
  if(await craftFrame.locator('#block-9 a').getAttribute('href')!=='#block-1')throw Error(name+": footer return target");
  await craftFrame.locator('#block-9 a').click();
  await craftFrame.locator('#block-1:target').waitFor();
  if(await craftFrame.locator('script,form').count())throw Error(name+": unsafe navigation content");

  await page.locator("#ss-library button").filter({hasText:"Hero · Editorial"}).click();
  if(await page.locator("#ss-list .ss-item").count()!==10)throw Error(name+": insert");
  await page.locator("#ss-title").fill("QA Studio Entwurf");
  const frame=page.frameLocator("#ss-frame");
  await frame.getByRole("heading",{name:"QA Studio Entwurf"}).waitFor();
  await page.locator("#ss-color").fill("#ffffff");
  const foreground=await frame.locator(".block").first().evaluate(el=>getComputedStyle(el).color);
  if(foreground!=="rgb(20, 35, 31)")throw Error(name+": accessible color contrast");
  await page.locator('[data-width="'+name+'"]').click();
  const actualWidth=await page.locator("#ss-frame").evaluate(el=>Math.round(el.getBoundingClientRect().width));
  if(name==="390"&&actualWidth>390)throw Error("Mobile preview width "+actualWidth);
  if(name==="1440"&&actualWidth<1000)throw Error("Desktop preview width "+actualWidth);
  await page.screenshot({path:out+"/sections-studio-"+name+".png",fullPage:true,timeout:60000});
  const downloadWait=page.waitForEvent("download");await page.locator("#ss-export").click();const download=await downloadWait;
  if(download.suggestedFilename()!=="website-entwurf.html")throw Error(name+": export");
  if(!await page.evaluate(()=>matchMedia("(prefers-reduced-motion: reduce)").matches))throw Error(name+": reduced motion preference");
  page.off("request",observer);
  await context.close();
 }
 if(external.length)throw Error("External network requests: "+external.join(", "));
 if(errors.length)throw Error(errors.join("; "));
 console.log(JSON.stringify({screenshots:[out+"/sections-studio-390.png",out+"/sections-studio-1440.png"],sections:31,templates:3,externalRequests:0,errors}));
}finally{await browser.close();}
