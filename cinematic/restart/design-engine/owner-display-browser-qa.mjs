// A real built-site browser handoff with synthetic content; no remote provider, save or upload.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
const CORE='https://maschine-ui-pro.vercel.app', STUDIO='https://maschine-os-portfolio-preview.onrender.com';
const payload={schemaVersion:1,mode:'owner-draft-display',template:'isle-thorne',name:'Checkliste Übergabe-Test',headline:'Checkliste Übergabe-Test',description:'Das Angebot umfasst Checkliste Übergabe-Test. Der Festpreis beträgt 19,90 EUR.',benefits:['Checkliste Übergabe-Test'],targetAudience:'B2B',proposedPrice:19.9,currency:'EUR',factsLabel:'Inhalte aus intern bestätigten Entwürfen; noch keine veröffentlichten Verkaufsangaben.',sourceVersions:{product:1,landing:1,funnel:1},reviewRequired:true,published:false,externalActions:false};
const canon=x=>Array.isArray(x)?'['+x.map(canon).join(',')+']':x!==null&&typeof x==='object'?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}':JSON.stringify(x);
const brief={...payload,presentationHash:'sha256:'+createHash('sha256').update(canon(payload)).digest('hex')};
const browser=await chromium.launch();
try{
 for(const width of [375,768,1440]){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:width===375?'reduce':'no-preference'});
  const page=await context.newPage(), foreign=[],requests=[],errors=[];
  await context.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.origin===CORE&&u.pathname==='/'){
    await r.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><meta charset="utf-8"><button id="open">Öffnen</button><button id="bad">Ungültige Probe</button><script>let popup,tamper=false;const open=()=>popup=window.open('${STUDIO}/frontend-studio/jarvis/','_blank');document.querySelector('#open').onclick=()=>{tamper=false;open()};document.querySelector('#bad').onclick=()=>{tamper=true;open()};window.addEventListener('message',e=>{if(e.origin!=='${STUDIO}'||e.source!==popup)return;if(e.data?.type==='mos.design.ready.v1'){const draft=${JSON.stringify(brief)};if(tamper)draft.proposedPrice=99;popup.postMessage({type:'mos.design.owner.import.v1',brief:draft},'${STUDIO}')}else if(e.data?.type==='mos.design.owner.result.v1')document.body.dataset.result=String(e.data.ok)});</script>`});return;
   }
   if(u.origin===STUDIO){requests.push(u.pathname);await r.fulfill({response:await r.fetch({url:'http://127.0.0.1:8080'+u.pathname+u.search})});return}
   foreign.push(u.origin);await r.abort();
  });
  await page.goto(CORE);
  const [popup]=await Promise.all([page.waitForEvent('popup'),page.locator('#open').click()]);popup.on('pageerror',e=>errors.push(e.message));
  await popup.locator('#status').filter({hasText:'Private Produktvorschau aus MASCHINE OS übernommen'}).waitFor({timeout:20000});
  await page.waitForFunction(()=>document.body.dataset.result==='true');
  const f=popup.frameLocator('#preview');
  await f.getByRole('heading',{name:brief.headline,level:1,exact:true}).waitFor();
  assert.equal(await f.locator('meta[name=mos-owner-display-hash]').getAttribute('content'),brief.presentationHash);
  assert.equal(await f.locator('meta[name=mos-owner-brief-hash]').count(),0);
  assert.equal(await popup.locator('#editor').isHidden(),true);assert.equal(await popup.locator('#template').isHidden(),true);
  assert.equal(await popup.locator('#preview').getAttribute('sandbox'),'allow-scripts');
  assert.match(await popup.locator('header .hint').innerText(),/Codrops, MIT/);
  await popup.getByRole('button',{name:'Mobil'}).click();assert.equal(await popup.locator('#preview').getAttribute('class'),'mobile');
  const before=requests.length;await f.getByRole('button',{name:'Im Testkorb ansehen'}).click();await f.getByRole('dialog').waitFor({state:'visible'});
  assert.equal(await f.locator('#cart-count').innerText(),'1');assert.equal(await f.getByRole('button',{name:'Checkout deaktiviert'}).isDisabled(),true);
  await f.getByRole('button',{name:'Entfernen: '+brief.name}).click();assert.equal(await f.locator('#cart-count').innerText(),'0');
  assert.equal(requests.length,before);assert.equal(await popup.evaluate(()=>window.opener===null),true);
  await popup.close();
  await page.evaluate(()=>delete document.body.dataset.result);
  const [bad]=await Promise.all([page.waitForEvent('popup'),page.locator('#bad').click()]);bad.on('pageerror',e=>errors.push(e.message));
  await bad.locator('#status').filter({hasText:'Der private Entwurfsnachweis ist ungültig'}).waitFor({timeout:20000});await page.waitForFunction(()=>document.body.dataset.result==='false');
  assert.equal(await bad.locator('#preview').isHidden(),true);assert.deepEqual(foreign,[]);assert.deepEqual(errors,[]);
  await context.close();
 }
 console.log('Owner product handoff: three built-site viewports; exact content hash, private sandbox, local cart, no network/checkout, tampered price rejected.');
}finally{await browser.close()}
