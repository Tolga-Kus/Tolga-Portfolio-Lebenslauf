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
  assert.equal(await popup.locator('#mode').inputValue(),'native');
  assert.equal(await popup.locator('#sample-notice').isVisible(),true);
  assert.equal(await popup.locator('#brief-controls').isVisible(),true);
  const [download]=await Promise.all([popup.waitForEvent('download'),popup.locator('#brief-export').click()]);
  assert.match(download.suggestedFilename(),/^jarvis-kundenbrief-.*\.json$/);
  const stream=await download.createReadStream();
  const chunks=[];for await(const chunk of stream)chunks.push(chunk);
  const brief=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  assert.equal(brief.publishable,false);
  const allText=()=>popup.frameLocator('#preview').locator('body').textContent();
  const textSlot=brief.rows.find(row=>row.kind==='text'&&row.proposal===draft.hero.headline);
  assert.ok(textSlot);textSlot.value='Individuelles Kundenprojekt';
  const fact=brief.rows.find(row=>row.kind==='fact');
  assert.ok(fact);fact.value='Testangabe';fact.evidence={kind:'owner_statement',reference:'Test, nicht verifiziert'};
  await popup.locator('#brief-import').setInputFiles({name:'brief.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(brief))});
  await popup.locator('#brief-result').filter({hasText:'1/'}).waitFor();
  assert.match(await popup.locator('#brief-result').textContent(),/keine Freigabe/);
  await popup.locator('#brief-apply').click();
  await popup.locator('#brief-result').filter({hasText:'1 Brieftexte übernommen'}).waitFor();
  assert.ok((await allText()).includes(textSlot.value));
  await popup.locator('#brief-reset').click();
  await popup.locator('#brief-result').filter({hasText:'Noch keine bestätigten Kundendaten'}).waitFor();
  assert.ok(!(await allText()).includes(textSlot.value));
  brief.publishable=true;
  await popup.locator('#brief-import').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(brief))});
  await popup.locator('#brief-result').filter({hasText:'Brief ungültig'}).waitFor();
  assert.equal(await popup.locator('#brief-apply').isEnabled(),false);
  assert.equal(await popup.locator('#media-controls').isVisible(),true);
  const ownPng='iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGMM6FnFwMDAxMDAwMDAAAASGAGKGJLlIwAAAABJRU5ErkJggg==';
  await popup.locator('#media-file').setInputFiles({name:'local.png',mimeType:'image/png',buffer:Buffer.from(ownPng,'base64')});
  await popup.locator('#media-alt').fill('Eigenes Testbild');
  await popup.locator('#media-apply').click();
  await popup.locator('#media-result').filter({hasText:'1/'}).waitFor();
  const localPhoto=popup.frameLocator('#preview').locator('img[alt="Eigenes Testbild"]');
  assert.match(await localPhoto.getAttribute('src'),/^data:image\/png;base64,/);
  await popup.locator('#media-reset').click();
  await popup.locator('#media-result').filter({hasText:'0/'}).waitFor();
  assert.equal(await localPhoto.count(),0);
  assert.ok((await allText()).includes(draft.hero.headline));
  assert.ok((await allText()).includes(draft.hero.subheadline));
  assert.ok((await allText()).includes(draft.solution));
  assert.ok((await allText()).includes(draft.benefits[0]));
  assert.ok((await allText()).includes(draft.how_it_works[0]));
  assert.ok((await allText()).includes(draft.faq[0].question));
  assert.ok((await allText()).includes(draft.faq[0].answer));
  assert.equal(await popup.locator('#preview').getAttribute('sandbox'),'allow-scripts');
  await popup.getByRole('button',{name:'Mobil'}).click();
  assert.equal(await popup.locator('#preview').getAttribute('class'),'mobile');
  await popup.locator('#change').fill('Ändere die Überschrift auf Zeit für Neues');
  await popup.getByRole('button',{name:'Anwenden'}).click();
  await popup.locator('#status').filter({hasText:'Vorschau aktualisiert'}).waitFor();
  assert.ok((await allText()).includes('Zeit für Neues'));
  await popup.locator('#undo').click();
  await popup.locator('#status').filter({hasText:'Rückgängig gemacht'}).waitFor();
  assert.ok((await allText()).includes(draft.hero.headline));
  // Use the built registry and actual preview selector, not mocked template rendering.
  const actualRegistry=await (await fetch('http://127.0.0.1:8080/design-engine/registry.json')).json();
  assert.equal(actualRegistry.templates.length,12);
  for(const t of actualRegistry.templates){
    await popup.locator('#template').selectOption(t.id);
    await popup.waitForFunction(id=>document.querySelector('#preview').dataset.template===id&&!document.querySelector('#preview').hidden,t.id,{timeout:20000});
    const frame=popup.frameLocator('#preview');
    const sectionIds=await frame.locator('[data-8b-section]').evaluateAll(nodes=>nodes.map(n=>n.id));
    assert.deepEqual(sectionIds,t.sections.map(section=>section.anchor),t.id);
    assert.equal(await frame.locator('script[data-8b-part="8b"]').count(),1,t.id);
    assert.ok(await frame.locator('style[data-8b-part="motion"]').count(),t.id);
    const csp=await frame.locator('meta[http-equiv="Content-Security-Policy"]').first().getAttribute('content');
    assert.ok(csp.includes("form-action 'none'"),t.id);
    assert.ok(csp.includes("connect-src 'none'"),t.id);
    assert.equal(await frame.locator('a[data-8b-credit]').getAttribute('href'),'https://8b.com/');
  }
  await popup.locator('#mode').selectOption('content');
  await popup.locator('#status').filter({hasText:'Inhaltsansicht'}).waitFor();
  assert.equal(await popup.locator('#brief-controls').isVisible(),false);
  assert.equal(await popup.frameLocator('#preview').locator('form').count(),0);
  assert.ok((await allText()).includes(draft.problem));
  assert.ok((await allText()).includes(draft.benefits[0]));
  assert.deepEqual(foreign,[]);
  console.log('Jarvis -> installed Composer: source text, sandbox, no forms or foreign requests, mobile preview and acknowledgement verified.');
}finally{await browser.close()}

