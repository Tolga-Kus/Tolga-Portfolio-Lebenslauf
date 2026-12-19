// Runs against the actual built studio via intercepted pinned origins; no remote side effects.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const CORE='https://maschine-ui-pro.vercel.app', STUDIO='https://maschine-os-portfolio-preview.onrender.com';
const draft={topic_title:'MASCHINE OS',hero:{headline:'Automatisierung für Unternehmen',subheadline:'Ihre Abläufe klar organisieren'},problem:'Viele manuelle Schritte',solution:'Abläufe zentral planen',benefits:['Zeit sparen','Übersicht behalten'],how_it_works:['Prozesse erfassen','Entwurf prüfen'],faq:[{question:'Für wen?',answer:'Für Unternehmen.'}],cta:'Projekt besprechen'};
const browser=await chromium.launch();
const context=await browser.newContext();
const page=await context.newPage();
const foreign=[];
await context.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin===CORE&&url.pathname==='/'){
    await route.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><meta charset="utf-8"><button id="open">Öffnen</button><script>let popup;document.querySelector('#open').onclick=()=>popup=window.open('${STUDIO}/frontend-studio/jarvis/','_blank');window.addEventListener('message',e=>{if(e.origin!=='${STUDIO}'||e.source!==popup)return;if(e.data?.type==='mos.design.ready.v1')popup.postMessage({type:'mos.design.import.v1',brief:${JSON.stringify(draft)}},'${STUDIO}');if(e.data?.type==='mos.design.result.v1')document.body.dataset.result=String(e.data.ok)})</script>`});
    return;
  }
  if(url.origin===STUDIO){
    const res=await route.fetch({url:'http://127.0.0.1:8080'+url.pathname+url.search});
    await route.fulfill({response:res});
    return;
  }
  foreign.push(url.origin);
  await route.abort();
});
try{
  await page.goto(CORE);
  const [popup]=await Promise.all([page.waitForEvent('popup'),page.locator('#open').click()]);
  await popup.locator('#status').filter({hasText:'Entwurf übernommen'}).waitFor({timeout:20000});
  await page.waitForFunction(()=>document.body.dataset.result==='true');
  assert.equal(await popup.frameLocator('#preview').locator('h1').innerText(),draft.hero.headline);
  assert.equal(await popup.frameLocator('#preview').locator('form').count(),0);
  assert.equal(await popup.locator('#preview').getAttribute('sandbox'),'allow-scripts');
  await popup.getByRole('button',{name:'Mobil'}).click();
  assert.equal(await popup.locator('#preview').getAttribute('class'),'mobile');
  assert.deepEqual(foreign,[]);
  console.log('Jarvis -> installed Composer: source text, sandbox, no forms or foreign requests, mobile preview and acknowledgement verified.');
}finally{await browser.close()}
