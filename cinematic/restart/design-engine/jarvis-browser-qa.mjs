// Runs against the actual built studio via intercepted pinned origins; no remote side effects.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import { chromium } from 'playwright';
const CORE='https://maschine-ui-pro.vercel.app', STUDIO='https://maschine-os-portfolio-preview.onrender.com';
const draft={topic_title:'MASCHINE OS',hero:{headline:'Automatisierung für Unternehmen',subheadline:'Ihre Abläufe klar organisieren'},problem:'Viele manuelle Schritte',solution:'Abläufe zentral planen',benefits:['Zeit sparen','Übersicht behalten'],how_it_works:['Prozesse erfassen','Entwurf prüfen'],faq:[{question:'Für wen?',answer:'Für Unternehmen.'}],cta:'Projekt besprechen'};
const browser=await chromium.launch();
const context=await browser.newContext();
const page=await context.newPage();
const foreign=[];
let observeProspectResources=false,probeTemplateStarted=false,probeRegistryOverlap=false,releaseRegistry=null,failOneFont=true,failedFontPath=null;
const prospectFontGets=new Map();
// route.fetch is a context-owned API request. It can outlive an iframe/page
// navigation (e.g. the first gallery template's lazy image), even after every
// UI assertion passes. Keep those handler promises alive until they settle
// before closing the page or disposing the request context.
const pendingRoutes=new Set();
async function drainRoutes(){
  while(pendingRoutes.size)await Promise.all([...pendingRoutes]);
}
async function handleRoute(route){
  const url=new URL(route.request().url());
  if(url.origin===CORE&&url.pathname==='/'){
    await route.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><meta charset="utf-8"><button id="open">Öffnen</button><script>let popup;document.querySelector('#open').onclick=()=>popup=window.open('${STUDIO}/frontend-studio/jarvis/','_blank');window.addEventListener('message',e=>{if(e.origin!=='${STUDIO}'||e.source!==popup)return;if(e.data?.type==='mos.design.ready.v1')popup.postMessage({type:'mos.design.import.v1',brief:${JSON.stringify(draft)}},'${STUDIO}');if(e.data?.type==='mos.design.result.v1')document.body.dataset.result=String(e.data.ok)})</script>`});
    return;
  }
  if(url.origin===STUDIO){
    if(observeProspectResources){
      if(url.pathname.endsWith('/jarvis/sources/undertone.txt')){
        probeTemplateStarted=true;
        if(releaseRegistry)releaseRegistry();
      }
      if(url.pathname==='/design-engine/registry.json'){
        if(!probeTemplateStarted){
          let timer;
          await new Promise(resolve=>{releaseRegistry=resolve;timer=setTimeout(resolve,3000)});
          clearTimeout(timer);releaseRegistry=null;
        }
        probeRegistryOverlap=probeTemplateStarted;
      }
      if(/^\/design-engine\/fonts\/[\w.-]+\.woff2$/.test(url.pathname)&&route.request().resourceType()==='fetch'){
        prospectFontGets.set(url.pathname,(prospectFontGets.get(url.pathname)||0)+1);
        if(failOneFont){failOneFont=false;failedFontPath=url.pathname;await route.fulfill({status:503,body:'Synthetic one-time font error'});return;}
      }
    }
    const res=await route.fetch({url:'http://127.0.0.1:8080'+url.pathname+url.search});
    await route.fulfill({response:res});
    return;
  }
  foreign.push(url.origin);
  await route.abort();
}
await context.route('**/*',async route=>{
  const task=handleRoute(route);
  pendingRoutes.add(task);
  try{await task}finally{pendingRoutes.delete(task)}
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
  await popup.locator('#change').fill('Ändere die Überschrift auf Zeit für Neues');
  await popup.getByRole('button',{name:'Anwenden'}).click();
  await popup.locator('#status').filter({hasText:'Vorschau aktualisiert'}).waitFor();
  assert.equal(await popup.frameLocator('#preview').locator('title').textContent(),'Zeit für Neues');
  await popup.locator('#undo').click();
  await popup.locator('#status').filter({hasText:'Rückgängig gemacht'}).waitFor();
  assert.equal(await popup.frameLocator('#preview').locator('title').textContent(),draft.hero.headline);
  // Use the built registry and actual preview selector, not mocked template rendering.
  const actualRegistry=await (await fetch('http://127.0.0.1:8080/design-engine/registry.json')).json();
  assert.equal(actualRegistry.templates.length,12);
  for(const t of actualRegistry.templates){
    await popup.locator('#template').selectOption(t.id);
    try{
      await popup.waitForFunction(id=>document.querySelector('#preview').dataset.template===id&&!document.querySelector('#preview').hidden,t.id,{timeout:20000});
    }catch(error){
      const observed=await popup.locator('#preview').getAttribute('data-template');
      throw new Error('Jarvis template '+t.id+' did not render; displayed='+observed+'; status='+await popup.locator('#status').textContent(),{cause:error});
    }
    console.log('Jarvis native template verified:',t.id);
    const frame=popup.frameLocator('#preview');
    assert.equal(await frame.locator('title').textContent(),draft.hero.headline);
    const hook=t.sections.find(s=>s.role==='hook'&&s.anchor);
    assert.equal(await frame.locator('main > section').first().getAttribute('id'),hook.anchor,t.id);
    assert.equal(await frame.locator('form').count(),0);
    assert.equal(await frame.locator('a[data-8b-credit]').getAttribute('href'),'https://8b.com/');
  }

  // Open the integrated Prospect Studio, exercise an actual sandboxed native-motion preview.
  await popup.goto(STUDIO+'/frontend-studio/prospect/');
  observeProspectResources=true;
  await popup.locator('[name=template]').selectOption('undertone');
  await popup.locator('[name=name]').fill('Muster Salon Nord');
  await popup.locator('[name=services]').fill('Fiktiver Haarschnitt\nFiktive Pflege');
  await popup.getByRole('button',{name:'Animierten Entwurf erzeugen'}).click();
  await popup.locator('#status').filter({hasText:'Designquelle nicht geladen'}).waitFor({timeout:30000});
  assert.equal(await popup.locator('#preview').isVisible(),false);
  await popup.getByRole('button',{name:'Animierten Entwurf erzeugen'}).click();
  await popup.locator('#status').filter({hasText:'Angepasste animierte Designstudie erzeugt'}).waitFor({timeout:30000});
  const premium=popup.frameLocator('#preview');
  assert.equal(await popup.locator('#preview').getAttribute('sandbox'),'allow-scripts');
  // Outer generation status is not proof that Chromium has committed srcdoc.
  // Wait on the actual native heading and scenes, never just the outer status.
  const waitNativePreview=async(name)=>{
    try{
      await premium.locator('#mos-fakten h2').filter({hasText:name}).waitFor({state:'visible',timeout:15000});
      assert.equal(await premium.locator('#mos-fakten h2').textContent(),name);
      assert.ok(await premium.locator('h1').first().isVisible(),'native hero heading visible');
      await premium.locator('main > section[data-8b-section]').first().waitFor({state:'attached',timeout:15000});
    }catch(error){
      const child=popup.frames().find(frame=>frame.parentFrame()===popup.mainFrame());
      console.error('Prospect frame navigation diagnostic',JSON.stringify({childUrl:child?.url()?.replace(/blob:[^#]+/,'blob:[private]')??null,sandbox:await popup.locator('#preview').getAttribute('sandbox'),hasSrcdoc:!!(await popup.locator('#preview').getAttribute('srcdoc')),scenes:await premium.locator('main > section[data-8b-section]').count()}));
      throw error;
    }
    assert.equal(await premium.locator('main > section[data-8b-section]').count(),3);
  };
  await waitNativePreview('Muster Salon Nord');
  assert.equal(probeRegistryOverlap,true,'Template request must start before registry response releases');
  assert(prospectFontGets.size>0,'Expected at least one pinned font fetch for the native preview');
  assert(failedFontPath&&prospectFontGets.get(failedFontPath)===2,'Only the failed font should be re-fetched');
  assert([...prospectFontGets.entries()].every(([path,count])=>path===failedFontPath?count===2:count===1));
  const firstFontGets=[...prospectFontGets.entries()];
  assert.equal(await premium.locator('form').count(),0);
  const assertSalonServices=async(labels)=>{
    assert.deepEqual(await premium.locator('#shades .shades__strip h3').allTextContents(),labels);
    assert.deepEqual(await premium.locator('#cut .cut__item h3').allTextContents(),labels);
    assert.deepEqual(await premium.locator('#opening .opening__tone dd').allTextContents(),labels.slice(0,2));
    assert.equal(await premium.locator('#shades .shades__strip img').count(),labels.length);
    assert.equal(await premium.locator('main').getByRole('heading',{name:'Weitere Angaben offen',exact:true}).count(),0);
  };
  await assertSalonServices(['Fiktiver Haarschnitt','Fiktive Pflege']);

  const firstPreviewDocument=await popup.locator('#preview').getAttribute('srcdoc');
  assert.ok(firstPreviewDocument);
  assert.equal(await popup.locator('#preview').getAttribute('src'),null);
  const assertLocalAnchor=async(label,fragment,name)=>{
    const parentUrl=popup.url();
    await premium.getByRole('link',{name:label,exact:true}).click();
    await waitNativePreview(name);
    assert.equal(popup.url(),parentUrl);
    const target=await premium.locator(fragment).evaluate(el=>({url:document.URL,focused:document.activeElement===el,visible:el.getBoundingClientRect().bottom>0&&el.getBoundingClientRect().top<innerHeight}));
    assert.equal(target.url,'about:srcdoc');
    assert.equal(target.focused,true);
    assert.equal(target.visible,true);
    assert.equal(await premium.locator(fragment).count(),1);
    assert.equal(await premium.locator('#brief').count(),0);
  };
  await assertLocalAnchor('Fakten und Quellen','#mos-fakten','Muster Salon Nord');
  await assertLocalAnchor('Kontakt-Demo','#mos-kontakt','Muster Salon Nord');
  await premium.locator('.mos-prospect-mock summary').click();
  await premium.locator('.mos-prospect-mock select').nth(0).selectOption({index:1});
  await premium.locator('.mos-prospect-mock select').nth(1).selectOption({index:1});
  await premium.locator('[data-mos-check]').click();
  await premium.locator('[data-mos-result]').filter({hasText:'Fiktiver Haarschnitt'}).waitFor();
  assert.equal(await premium.locator('.mos-prospect-mock button[disabled]').count(),1);
  await popup.setViewportSize({width:375,height:812});
  await popup.getByRole('button',{name:'Mobil 375 px'}).click();
  await popup.emulateMedia({reducedMotion:'reduce'});
  await assertLocalAnchor('Fakten und Quellen','#mos-fakten','Muster Salon Nord');
  await assertLocalAnchor('Kontakt-Demo','#mos-kontakt','Muster Salon Nord');
  await premium.locator('[data-mos-check]').click();
  assert.ok((await premium.locator('[data-mos-result]').textContent()).includes('Keine Buchung, kein Versand'));
  await assertSalonServices(['Fiktiver Haarschnitt','Fiktive Pflege']);
  const longLabel='Fiktive Beratung zur individuellen Pflege für lange und empfindliche Haare';
  await popup.locator('[name=services]').fill(longLabel);
  await popup.getByRole('button',{name:'Animierten Entwurf erzeugen'}).click();
  await premium.locator('#shades .shades__strip h3').filter({hasText:longLabel}).waitFor({state:'visible',timeout:15000});
  await assertSalonServices([longLabel]);
  assert.deepEqual([...prospectFontGets.entries()],firstFontGets,'Same-template regeneration must not refetch public fonts');
  observeProspectResources=false;
  console.log('Prospect resource IO: parallel registry/template, same-session font reuse, no new origin.');
  const labelBounds=await premium.locator('#shades .shades__strip h3').evaluate(el=>({width:el.getBoundingClientRect().width,scroll:el.scrollWidth,client:el.clientWidth,whiteSpace:getComputedStyle(el).whiteSpace}));
  assert.ok(labelBounds.width>0&&labelBounds.scroll<=labelBounds.client+2&&labelBounds.whiteSpace==='normal','Long label must fit a mobile service card');
  await assertLocalAnchor('Kontakt-Demo','#mos-kontakt','Muster Salon Nord');
  console.log('Undertone: exact cards and hero labels, bounded long mobile text, local navigation verified.');
  await popup.locator('[name=template]').selectOption('ashlar');
  await popup.locator('[name=name]').fill('Muster Handwerk Süd');
  await popup.locator('[name=services]').fill('Fiktive Sanierung');
  assert.equal(await popup.locator('#preview').isVisible(),false);
  await popup.getByRole('button',{name:'Animierten Entwurf erzeugen'}).click();
  await popup.locator('#status').filter({hasText:'Angepasste animierte Designstudie erzeugt'}).waitFor({timeout:30000});
  await waitNativePreview('Muster Handwerk Süd');
  assert.equal(await premium.locator('main').getByText('Muster Salon Nord',{exact:true}).count(),0);
  assert.notEqual(await popup.locator('#preview').getAttribute('srcdoc'),firstPreviewDocument);
  await assertLocalAnchor('Kontakt-Demo','#mos-kontakt','Muster Handwerk Süd');
  await premium.locator('.mos-prospect-mock summary').click();
  await premium.locator('.mos-prospect-mock select').nth(0).selectOption({index:1});
  await premium.locator('[data-mos-check]').click();
  await premium.locator('[data-mos-result]').filter({hasText:'Fiktive Sanierung'}).waitFor();
  const assertAshlarServices=async(labels)=>{
    assert.deepEqual(await premium.locator('#services .services__list .svc h3').allTextContents(),labels);
    assert.equal(await premium.locator('#services .services__frame img').count(),labels.length);
    assert.equal(await premium.locator('#services').getByText('Weitere Angaben offen',{exact:true}).count(),0);
    await premium.locator('#services .svc').last().scrollIntoViewIfNeeded();
    const row=await premium.locator('#services .svc').last().evaluate(el=>({width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height,opacity:Number(getComputedStyle(el).opacity)}));
    assert.ok(row.width>0&&row.height>0&&row.opacity>0,'Supplied service must stay visible');
  };
  await assertAshlarServices(['Fiktive Sanierung']);
  await popup.setViewportSize({width:1440,height:900});
  await popup.getByRole('button',{name:'Desktop',exact:true}).click();
  await popup.emulateMedia({reducedMotion:'no-preference'});
  await popup.locator('[name=services]').fill('Fiktive Sanierung\nFiktive Dämmung\nFiktives Dachfenster\nFiktive Abdichtung');
  await popup.getByRole('button',{name:'Animierten Entwurf erzeugen'}).click();
  await premium.locator('#services .svc h3').filter({hasText:'Fiktive Abdichtung'}).waitFor({state:'visible',timeout:15000});
  await assertAshlarServices(['Fiktive Sanierung','Fiktive Dämmung','Fiktives Dachfenster','Fiktive Abdichtung']);
  await assertLocalAnchor('Kontakt-Demo','#mos-kontakt','Muster Handwerk Süd');
  console.log('Ashlar: exact service count, paired artwork, no empty cards, reduced-motion mobile and animated desktop verified.');
  console.log('Prospect: 2 native scene sets, sandbox local actions, mobile/reduced motion and cross-data isolation verified.');

  await popup.locator('[name=template]').selectOption('murmur');
  await popup.locator('[name=name]').fill('Muster Logistik Nord');
  await popup.locator('[name=services]').fill('Wareneingang prüfen\nRampenplanung\nDigitale Schichtübergabe');
  await popup.getByRole('button',{name:'Animierten Entwurf erzeugen'}).click();
  await premium.locator('#mos-fakten h2').filter({hasText:'Muster Logistik Nord'}).waitFor({state:'visible',timeout:15000});
  const assertMurmur=async()=>{
    const chips=await premium.locator('#noise .noise__field li').allTextContents();
    assert.equal(chips.length,18);assert.equal(new Set(chips).size,18);
    assert.deepEqual(await premium.locator('#noise .noise__reasons li').allTextContents(),['Wareneingang prüfen','Rampenplanung','Digitale Schichtübergabe']);
    assert.equal(await premium.getByRole('article',{name:'Beispielprozess – keine Live-Daten'}).count(),1);
    assert.match(await premium.locator('#noise .noise__meta').textContent(),/Keine Live-Daten/);
    const parent=popup.url();
    await premium.getByRole('link',{name:'Anfrageablauf ausprobieren',exact:true}).click();
    const target=await premium.locator('#mos-kontakt').evaluate(el=>({focused:document.activeElement===el,visible:el.getBoundingClientRect().bottom>0&&el.getBoundingClientRect().top<innerHeight}));
    assert.deepEqual(target,{focused:true,visible:true});assert.equal(popup.url(),parent);
  };
  await assertMurmur();
  await popup.setViewportSize({width:375,height:812});
  await popup.getByRole('button',{name:'Mobil 375 px'}).click();
  await assertMurmur();
  const mobileFlow=await premium.locator('#noise .noise__stage').evaluate(el=>({position:getComputedStyle(el).position,height:el.getBoundingClientRect().height,scroll:el.scrollHeight}));
  assert.equal(mobileFlow.position,'relative');assert.ok(mobileFlow.height+2>=mobileFlow.scroll,'Mobile content must not be clipped');
  await premium.locator('.mos-prospect-mock summary').click();
  await premium.locator('.mos-prospect-mock select').nth(0).selectOption({label:'Rampenplanung'});
  await premium.locator('[data-mos-check]').click();
  await premium.locator('[data-mos-result]').filter({hasText:'Rampenplanung'}).waitFor();
  assert.equal(await premium.locator('.mos-prospect-mock button[disabled]').count(),1);
  console.log('Murmur: distinct labeled proposed workflows, supplied services only, local semantic CTA desktop/mobile and mobile flow verified.');
  await popup.locator('[name=template]').selectOption('footnote');
  await popup.locator('[name=name]').fill('Muster Podologie Nord');
  await popup.locator('[name=services]').fill('Podologische Behandlung');
  await popup.getByRole('button',{name:'Animierten Entwurf erzeugen'}).click();
  await premium.locator('#mos-fakten h2').filter({hasText:'Muster Podologie Nord'}).waitFor({state:'visible',timeout:30000});
  assert.equal(await premium.locator('h1').textContent(),'Muster Podologie Nord');
  assert.deepEqual(await premium.locator('#opening .op-note h2').allTextContents(),['Podologische Behandlung']);
  assert.equal(await premium.getByRole('heading',{name:'Weitere Angaben offen',exact:true}).count(),0);
  await premium.getByRole('link',{name:'Kontaktablauf ansehen',exact:true}).click();
  assert.ok(await premium.locator('#mos-kontakt').evaluate(el=>document.activeElement===el));
  await popup.locator('[name=template]').selectOption('merge');
  await popup.locator('[name=name]').fill('Muster Fahrschule Nord');
  await popup.locator('[name=services]').fill('Fahrstunden');
  await popup.getByRole('button',{name:'Animierten Entwurf erzeugen'}).click();
  await premium.locator('#mos-fakten h2').filter({hasText:'Muster Fahrschule Nord'}).waitFor({state:'visible',timeout:30000});
  assert.deepEqual(await premium.locator('#opening .opening__lane h3').allTextContents(),['Leistung auswählen','Anliegen vorbereiten','Rahmen klären','Rückmeldung abstimmen','Nächsten Schritt planen']);
  assert.match(await premium.locator('#opening .opening__aside .m-text').textContent(),/Vorgeschlagener Anfrageprozess/);
  assert.match(await premium.locator('#opening .opening__lane').last().textContent(),/Keine Buchung/);
  await premium.getByRole('link',{name:'Kontaktablauf ansehen',exact:true}).click();
  await premium.locator('.mos-prospect-mock summary').click();
  await premium.locator('.mos-prospect-mock select').nth(0).selectOption({label:'Fahrstunden'});
  await premium.locator('[data-mos-check]').click();
  await premium.locator('[data-mos-result]').filter({hasText:'Fahrstunden'}).waitFor();
  assert.equal(await premium.locator('.mos-prospect-mock button[disabled]').count(),1);
  console.log('Footnote and Merge: supplied highlights, distinct labeled intake lanes, no placeholders or actual booking.');
  for(const [template,company,service] of [['sillage','Muster Kreativ Nord','Markendesign'],['onda','Muster Design Nord','UX-Design'],['fellgate','Muster Kanzlei Nord','Vertragsprüfung']]){
    await popup.setViewportSize({width:1440,height:900});
    await popup.getByRole('button',{name:'Desktop',exact:true}).click();
    await popup.locator('[name=template]').selectOption(template);
    await popup.locator('[name=name]').fill(company);
    await popup.locator('[name=services]').fill(service);
    await popup.getByRole('button',{name:'Animierten Entwurf erzeugen'}).click();
    await premium.locator('#mos-fakten h2').filter({hasText:company}).waitFor({state:'visible',timeout:30000});
    const nav=premium.getByRole('navigation',{name:'Demo-Navigation'});
    assert.equal(await nav.getByRole('link').count(),2);
    if(template==='onda'){
      assert.equal(await premium.locator('.hero__glyphs').textContent(),'Hallo');
      assert.equal(await premium.getByRole('heading',{name:company+' – Designstudie'}).count(),1);
    }
    const checkHero=async()=>{
      const parent=popup.url();
      for(const [text,hash] of [['Leistungen ansehen','#mos-fakten'],['Anfrageablauf ausprobieren','#mos-kontakt']]){
        await nav.getByRole('link',{name:text,exact:true}).click();
        const target=await premium.locator(hash).evaluate(el=>({focused:document.activeElement===el,visible:el.getBoundingClientRect().bottom>0&&el.getBoundingClientRect().top<innerHeight}));
        assert.deepEqual(target,{focused:true,visible:true});assert.equal(popup.url(),parent);
      }
    };
    await checkHero();
    if(template==='sillage'){
      for(const width of [1440,1350,1100]){
        await popup.setViewportSize({width,height:900});
        const geometry=await nav.evaluate(el=>({width:el.getBoundingClientRect().width,viewport:innerWidth,doc:document.documentElement.scrollWidth,media:document.querySelector('#hero .hero__media').getBoundingClientRect().height,links:[...el.querySelectorAll('a')].map(a=>{const r=a.getBoundingClientRect();return {w:r.width,h:r.height};})}));
        assert(geometry.width>=120,JSON.stringify(geometry));
        assert(geometry.doc<=geometry.viewport+1&&geometry.media>=60,JSON.stringify(geometry));
        assert(geometry.links.every(r=>r.w>=120&&r.h>=44&&r.h<=100),JSON.stringify(geometry));
        await checkHero();
      }
    }
    await popup.setViewportSize({width:375,height:812});
    await popup.getByRole('button',{name:'Mobil 375 px'}).click();
    if(template==='sillage'){
      const g=await nav.evaluate(el=>({width:el.getBoundingClientRect().width,viewport:innerWidth,doc:document.documentElement.scrollWidth,media:document.querySelector('#hero .hero__media').getBoundingClientRect().height,links:[...el.querySelectorAll('a')].map(a=>{const r=a.getBoundingClientRect();return {w:r.width,h:r.height};})}));
      assert(g.width>=120&&g.doc<=g.viewport+1&&g.media>=60&&g.links.every(r=>r.w>=120&&r.h>=44&&r.h<=100),JSON.stringify(g));
    }
    await checkHero();
    await premium.locator('.mos-prospect-mock summary').click();
    await premium.locator('.mos-prospect-mock select').nth(0).selectOption({label:service});
    await premium.locator('[data-mos-check]').click();
    await premium.locator('[data-mos-result]').filter({hasText:service}).waitFor();
    assert.equal(await premium.locator('.mos-prospect-mock button[disabled]').count(),1);
    assert.equal(await premium.locator('form').count(),0);
    console.log('Hero local CTAs verified desktop/mobile:',template);
  }
  for(const [template,company,service,choice] of [
    ['hwaro','Muster Küche Nord','Mittagstisch','Tischwunsch vorbereiten (Beispiel)'],
    ['glaze','Muster Nails Nord','Maniküre','Terminwunsch vorbereiten (Beispiel)'],
    ['pipit','Muster Logopädie Nord','Sprachtherapie','Fragen zum Ablauf sammeln'],
    ['two-buckets','Muster Autopflege Nord','Innenraumreinigung','SUV / Van']
  ]){
    await popup.setViewportSize({width:1350,height:900});
    await popup.getByRole('button',{name:'Desktop',exact:true}).click();
    await popup.locator('[name=template]').selectOption(template);
    await popup.locator('[name=name]').fill(company);
    await popup.locator('[name=services]').fill(service);
    await popup.getByRole('button',{name:'Animierten Entwurf erzeugen'}).click();
    try{
      await popup.locator('#status').filter({hasText:'Angepasste animierte Designstudie erzeugt'}).waitFor({timeout:30000});
      await premium.locator('#mos-fakten h2').filter({hasText:company}).waitFor({state:'visible',timeout:15000});
    }catch(error){
      console.error('Sector preview diagnostic:',template,await popup.locator('#status').textContent());
      throw error;
    }
    if(template==='hwaro')assert.equal(await premium.locator('#opening-title').textContent(),company);
    if(template==='two-buckets')assert.equal(await premium.locator('#wash-title').getAttribute('aria-label'),company+' – Designstudie');
    for(const mobile of [false,true]){
      if(mobile){await popup.setViewportSize({width:375,height:812});await popup.getByRole('button',{name:'Mobil 375 px'}).click();}
      await premium.getByRole('link',{name:'Kontaktablauf ansehen',exact:true}).click();
      assert.equal(await premium.locator('#mos-kontakt').evaluate(el=>document.activeElement===el),true);
      const details=premium.locator('.mos-prospect-mock');
      if(!await details.evaluate(el=>el.open))await details.locator('summary').click();
      await details.locator('select').nth(0).selectOption({label:service});
      await details.locator('select').nth(1).selectOption({label:choice});
      await premium.locator('[data-mos-check]').click();
      const output=await premium.locator('[data-mos-result]').textContent();
      assert(output.includes(service+' · '+choice));assert(output.includes('Keine Buchung, kein Versand'));
      assert.equal(await premium.locator('.mos-prospect-mock button[disabled]').count(),1);
      assert.equal(await premium.locator('form').count(),0);
    }
    console.log('Sector local flow verified desktop/mobile:',template);
  }
  const manifest=await (await fetch('http://127.0.0.1:8080/design-engine/prospect-registry.json')).json();
  assert.equal(manifest.templates.length,13);
  await popup.locator('[name=template]').selectOption('isle-thorne');
  await popup.locator('[name=name]').fill('Muster Shop Nord');
  await popup.locator('[name=services]').fill('Fiktives Produkt A\nFiktives Produkt B');
  await popup.getByRole('button',{name:'Animierten Entwurf erzeugen'}).click();
  await popup.locator('#status').filter({hasText:'Shop-Designstudie erzeugt'}).waitFor({timeout:30000});
  const shop=popup.frameLocator('#preview');
  // The host announces HTML generation before the sandbox navigation completes.
  // Wait for this exact new document, then assert real card count and controls.
  await shop.getByRole('heading',{name:'Muster Shop Nord',exact:true}).waitFor({timeout:30000});
  assert.equal(await shop.locator('[data-product]').count(),2);
  assert.match(await shop.locator('.facts').innerText(),/Test-Anfragekorb mit Mengen/);
  assert.match(await shop.locator('.facts').innerText(),/Desktop und Mobil/);
  await popup.locator('#review').check();
  const offerExport=popup.waitForEvent('download');await popup.locator('#json').click();
  const offerPackage=JSON.parse(await readFile(await (await offerExport).path(),'utf8'));
  assert.match(offerPackage.draft.solution,/lokalem Test-Anfragekorb/);
  assert.equal(offerPackage.draft.cta,'Test-Anfragekorb ansehen');
  assert.match(offerPackage.offer.scope.join(' '),/Test-Anfragekorb mit Mengen/);
  assert.deepEqual(offerPackage.facts.services.map(x=>x.label),['Fiktives Produkt A','Fiktives Produkt B']);
  assert.equal(offerPackage.offer.externalActions,false);
  assert.equal(offerPackage.published,false);

  assert.equal(await shop.locator('form').count(),0);
  await shop.getByRole('link',{name:'Sortiment entdecken ↓'}).click();
  const collection=await shop.locator('#collection').evaluate(el=>({url:document.URL,focused:document.activeElement===el,visible:el.getBoundingClientRect().bottom>0&&el.getBoundingClientRect().top<innerHeight}));
  assert.deepEqual(collection,{url:'about:srcdoc',focused:true,visible:true});
  await shop.locator('[data-add]').first().click();
  assert.equal(await shop.locator('#cart-count').textContent(),'1');
  await shop.locator('#cart-review').click();
  assert.match(await shop.locator('#cart-status').textContent(),/1 Stück.*Kein Versand, keine Zahlung/);
  assert.equal(await shop.locator('#cart button').filter({hasText:'Checkout deaktiviert'}).isDisabled(),true);
  await shop.locator('#close-cart').click();
  await popup.setViewportSize({width:1440,height:900});
  await popup.getByRole('button',{name:'Desktop',exact:true}).click();
  await shop.locator('[data-add]').first().click();
  assert.equal(await shop.locator('#cart-count').textContent(),'2');
  await shop.locator('#cart-clear').click();
  assert.equal(await shop.locator('#cart-count').textContent(),'0');
  await shop.locator('#close-cart').click();
  await popup.locator('[name=name]').fill('Muster Shop Süd');
  await popup.getByRole('button',{name:'Animierten Entwurf erzeugen'}).click();
  await popup.locator('#status').filter({hasText:'Shop-Designstudie erzeugt'}).waitFor({timeout:30000});
  await shop.getByRole('heading',{name:'Muster Shop Süd',exact:true}).waitFor({timeout:30000});
  assert.equal(await shop.locator('#cart-count').textContent(),'0');
  assert.equal(await shop.locator('main').getByText('Muster Shop Nord',{exact:true}).count(),0);
  console.log('Isle Thorne adapter: shared registry, 375/1440, local cart add/duplicate/remove/reset, no checkout and cross-customer isolation verified.');
  // Actual public gallery -> preselected local prospect briefing at mobile width.
  // Keep the existing injected font-retry observations scoped to their prior case.
  observeProspectResources=false;
  const gallery=await context.newPage();
  const handoffRequests=[];
  const handoffErrors=[];
  gallery.on('request',r=>handoffRequests.push({url:r.url(),method:r.method()}));
  gallery.on('pageerror',e=>handoffErrors.push(e.message));
  try{
    await gallery.setViewportSize({width:390,height:844});
    await gallery.emulateMedia({reducedMotion:'reduce'});
    await gallery.goto(STUDIO+'/frontend-studio/',{waitUntil:'networkidle'});
    await gallery.locator('#live-list[data-lenis-prevent]').waitFor();
    const tile=gallery.locator('#live-list .live-tile[data-template="murmur"]').first();
    await tile.scrollIntoViewIfNeeded();
    await tile.click();
    await gallery.waitForFunction(()=>document.querySelector('#live-list .live-tile[aria-current="true"]')?.dataset.template==='murmur');
    const chosen=gallery.locator('#live-brief');
    assert.equal(await chosen.getAttribute('href'),'./prospect/?template=murmur');
    await chosen.scrollIntoViewIfNeeded();
    assert.equal(await chosen.isVisible(),true);
    const linkBounds=await chosen.evaluate(el=>({left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right,width:innerWidth,height:el.getBoundingClientRect().height}));
    assert.ok(linkBounds.left>=0&&linkBounds.right<=linkBounds.width+1&&linkBounds.height>=44,'gallery handoff must fit the mobile viewport and remain touchable');
    const renderReads=()=>handoffRequests.filter(r=>/\/jarvis\/sources\/|\/design-engine\/registry\.json(?:$|\?)/.test(r.url));
    assert.equal(renderReads().length,0,'gallery selection must not start prospect rendering');
    // Detached initial-frame fetches are not covered by the next page's load state.
    await drainRoutes();
    await Promise.all([gallery.waitForURL(STUDIO+'/frontend-studio/prospect/?template=murmur'),chosen.click()]);
    await gallery.locator('#status').filter({hasText:'Vorlage Logistik / Software & KI übernommen'}).waitFor();
    assert.equal(await gallery.locator('[name=template]').inputValue(),'murmur');
    const originalLink=gallery.locator('#original-template');
    assert.equal(await originalLink.isVisible(),true);
    assert.equal(await originalLink.getAttribute('href'),'../../design-engine/branchen/murmur/');
    assert.match(await gallery.locator('#original-info').innerText(),/keine übernommenen Briefingdaten/);
    await gallery.locator('[name=template]').selectOption('two-buckets');
    assert.equal(await originalLink.getAttribute('href'),'../../design-engine/branchen/two-buckets/');
    await gallery.locator('[name=template]').selectOption('isle-thorne');
    assert.equal(await originalLink.isVisible(),false);
    assert.equal(await originalLink.getAttribute('href'),null);
    await gallery.locator('[name=template]').selectOption('murmur');
    assert.equal(await originalLink.getAttribute('href'),'../../design-engine/branchen/murmur/');

    assert.equal(await gallery.locator('[name=mode]').inputValue(),'synthetic');
    assert.equal(await gallery.locator('[name=name]').inputValue(),'Muster Software & KI');
    assert.match(await gallery.locator('[name=services]').inputValue(),/Automatisierungen planen/);
    assert.equal(await gallery.locator('#preview').isVisible(),false);
    assert.equal(await gallery.locator('#review').isDisabled(),true);
    assert.equal(await gallery.locator('#json').isDisabled(),true);
    assert.equal(renderReads().length,0,'handoff is only preselection, not a render');
    await gallery.getByRole('button',{name:'Animierten Entwurf erzeugen'}).click();
    await gallery.locator('#status').filter({hasText:'Angepasste animierte Designstudie erzeugt'}).waitFor({timeout:30000});
    assert.match(await gallery.locator('#status').innerText(),/nicht die vollständige Originalvorlage/);
    const selectedPreview=gallery.frameLocator('#preview');
    await selectedPreview.locator('#mos-fakten h2').filter({hasText:'Muster Software & KI'}).waitFor({state:'visible',timeout:15000});
    assert.ok(renderReads().some(r=>r.url.endsWith('/jarvis/sources/murmur.txt')),'selected template source read');
    assert.equal(await selectedPreview.locator('form').count(),0);
    assert.equal(await gallery.locator('#json').isDisabled(),true,'local review still required');
    await gallery.locator('#review').check();
    const [download]=await Promise.all([gallery.waitForEvent('download'),gallery.locator('#json').click()]);
    assert.equal(download.suggestedFilename(),'masch-prospect-briefing.json');
    const selectedPackage=JSON.parse(await readFile(await download.path(),'utf8'));
    assert.equal(selectedPackage.facts.template,'murmur');
    assert.equal(selectedPackage.facts.mode,'synthetic');
    assert.equal(selectedPackage.facts.officialUrl,'');
    assert.ok(selectedPackage.facts.services.every(s=>s.sourceUrl===''));
    assert.equal(selectedPackage.reviewedLocally,true);
    assert.equal(selectedPackage.published,false);
    assert.equal(selectedPackage.offer.externalActions,false);
    await gallery.locator('[name=name]').fill('Muster Neuer Entwurf');
    assert.equal(await gallery.locator('#json').isDisabled(),true);
    assert.equal(await gallery.locator('#preview').isVisible(),false);
    const readsBeforeInvalid=renderReads().length;
    await gallery.goto(STUDIO+'/frontend-studio/prospect/?template=onda&template=murmur');
    await gallery.locator('#status').filter({hasText:'Vorlagenauswahl ungültig'}).waitFor();
    assert.equal(await gallery.locator('[name=template]').inputValue(),'undertone');
    assert.equal(await gallery.locator('[name=name]').inputValue(),'Muster Salon Nord');
    assert.equal(await gallery.locator('#review').isDisabled(),true);
    assert.equal(await gallery.locator('#json').isDisabled(),true);
    assert.equal(renderReads().length,readsBeforeInvalid,'invalid duplicate selection must not render');
    assert.ok(handoffRequests.every(r=>r.method==='GET'),'gallery handoff cannot issue a write');
    assert.deepEqual(handoffErrors,[]);
    console.log('Gallery handoff: mobile selection -> synthetic briefing -> reviewed local JSON; duplicate query refused.');
  }finally{
    try{await drainRoutes()}finally{await gallery.close()}
  }
  // Both public Two Buckets aliases: the selected price must be the same
  // semantic data value and visual text, not CSS-generated speech + stale DOM.
  const pricePage=await context.newPage();
  const priceCases={small:[18,28,45,110,15,25],family:[22,34,55,130,20,30],large:[28,42,65,155,25,35]};
  try{
    for(const [path,motion,width] of [['branchen/two-buckets/','no-preference',1440],['templates/two-buckets/','reduce',390]]){
      await pricePage.setViewportSize({width,height:844});
      await pricePage.emulateMedia({reducedMotion:motion});
      await pricePage.goto(STUDIO+'/design-engine/'+path,{waitUntil:'networkidle'});
      const prices=pricePage.locator('#prices');
      await prices.locator('data.prices__price').first().scrollIntoViewIfNeeded();
      await pricePage.locator('#prices[data-mos-price-semantic]').waitFor();
      const verifyPrices=async key=>{
        const values=await prices.locator('data.prices__price').evaluateAll(rows=>rows.map(row=>({text:row.textContent,value:row.value,after:getComputedStyle(row,'::after').content,font:parseFloat(getComputedStyle(row).fontSize)})));
        assert.deepEqual(values.map(v=>v.text),priceCases[key].map(v=>'£'+v));
        assert.deepEqual(values.map(v=>v.value),priceCases[key].map(String));
        assert.ok(values.every(v=>v.after==='none'&&v.font>0),'single visible text; no generated duplicate');
        for(let i=0;i<values.length;i++){
          const ax=await prices.locator('.prices__row').nth(i).ariaSnapshot();
          assert.deepEqual(ax.match(/£[0-9]+/g),[values[i].text],'one current accessible price, no old or duplicate price');
        }
      };
      await verifyPrices('family');
      for(const key of ['large','small','family','large','family','small']){
        await prices.locator('input[name=size][value='+key+']').check();
        await verifyPrices(key);
      }
    }
  }finally{try{await drainRoutes()}finally{await pricePage.close()}}
  console.log('Two Buckets public price semantics: both aliases, normal and reduced motion, current accessible values.');
  await drainRoutes();
  assert.deepEqual(foreign,[]);
  console.log('Jarvis -> installed Composer: source text, sandbox, no forms or foreign requests, mobile preview and acknowledgement verified.');
}finally{
  try{await drainRoutes()}finally{await browser.close()}
}
