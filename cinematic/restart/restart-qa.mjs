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
  await page.waitForFunction(()=>document.documentElement.dataset.refineReady==='true');if(await page.locator('.mos-entry-card').count()!==3)throw Error('Missing visible workspace entry cards');if(!await page.locator('.mos-hero-projects a[href="./lab/studium.html"]').isVisible())throw Error('Study entry not visible');if(!await page.locator('.mos-hero-projects a[href="#arbeitswelt"]').isVisible())throw Error('Workspace entry not visible');row.checks.workspaceEntries=3;if(!(await page.locator('.mos-hero-projects a[href="./jarvis/"]').isVisible()))throw Error('V70 Jarvis entry missing');
  if(await page.locator('.mos-service-art img').evaluateAll(imgs=>new Set(imgs.map(i=>i.getAttribute('src'))).size)!==10)throw Error('Repeated service visuals');
  await page.locator('#mos-demo-run').click();await page.waitForFunction(()=>document.documentElement.dataset.demoResult==='lager');if(!(await page.locator('#mos-demo-result').textContent()).includes('4 Stück fehlen'))throw Error('Incorrect example result');
  await page.locator('[data-demo="1"]').click();await page.locator('#mos-demo-run').click();await page.waitForFunction(()=>document.documentElement.dataset.demoResult==='mail');
  await page.locator('.mos-more-services summary').click();if(await page.locator('.mos-more-services').getAttribute('open')===null)throw Error('Service expansion failed');row.checks.refinedExamples=true;
  {await page.locator('#mos-menu-toggle').click();if(await page.locator('#mos-sidebar').getAttribute('inert')!==null)throw Error('Sidebar did not open');await page.locator('.side-close').click();}
  await page.locator('#home-contact-form [name=email]').fill('qa@example.invalid');await page.locator('#home-contact-form [name=service]').selectOption({label:'Logistik & Warenfluss'});await page.locator('#home-contact-form button[type=submit]').click();await page.waitForFunction(()=>!document.querySelector('#home-mail-draft').hidden);if(!(await page.locator('#home-mail-draft').getAttribute('href')).includes('qa%40example.invalid'))throw Error('Email draft missing');row.checks.contactDraft=true;
  await page.goto(base,{waitUntil:'domcontentloaded'});await page.screenshot({path:out+'/'+name+'-funnel.png',timeout:60000});
  await page.goto(base+'/saas/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.querySelector('#mos-visitor-ai')?.dataset.ready==='true');const ai=page.locator('#mos-visitor-ai');await ai.locator('#launch').click();if(!(await ai.locator('#panel').isVisible()))throw Error('Visitor AI panel missing');if(!(await ai.locator('#send').isDisabled()))throw Error('Visitor AI must require opt-in');await ai.locator('#suggestions button').first().click();if(!(await ai.locator('#question').inputValue()).includes('MASCHINE OS'))throw Error('Visitor AI question suggestion');await ai.locator('#reset').click();await ai.locator('#mode-advisor').click();await page.waitForFunction(()=>document.querySelector('#mos-visitor-ai').shadowRoot.querySelector('#advisor').dataset.ready==='true');await ai.locator('#advisor [name=sector]').selectOption('industrie');await ai.locator('#advisor [name=problem]').fill('Lieferscheine manuell prüfen');await ai.locator('#advisor details summary').click();for(const [key,val] of Object.entries({volume:'600',current:'10',target:'4',rate:'30'}))await ai.locator('#advisor [name='+key+']').fill(val);await ai.locator('#advisor-run').click();if(!(await ai.locator('#advisor-estimate').textContent()).includes('60 Std./Monat'))throw Error('V62 capacity estimate');if(!(await ai.locator('#advisor-brief').inputValue()).includes('Lieferscheine manuell prüfen'))throw Error('V62 project brief');if(await ai.locator('#advisor-services article').count()!==3)throw Error('V62 recommendations');await ai.locator('#advisor [name=target]').fill('12');await ai.locator('#advisor-run').click();if(await ai.locator('#advisor-result').isVisible())throw Error('V62 invalid estimate');await ai.locator('#mode-chat').click();await ai.locator('#voice-tools summary').click();if(!(await ai.locator('#voice-mic').isDisabled()))throw Error('V65 mic must be opt-in');if(!(await ai.locator('#voice-speak').isDisabled()))throw Error('V65 no answer to read');await ai.locator('#voice-language').selectOption('tr-TR');if(await ai.locator('#voice-language').inputValue()!=='tr-TR')throw Error('V65 language selection');await ai.locator('#voice-tools summary').click();row.checks.visitorVoice=true;await ai.locator('#mode-documents').click();await ai.locator('#doc-file').setInputFiles({name:'lieferung.txt',mimeType:'text/plain',buffer:Buffer.from('Liefermenge: 24 Stück. Bestellung 42.')});await page.waitForFunction(()=>document.querySelector('#mos-visitor-ai').shadowRoot.querySelector('#doc-status').textContent.includes('Text lokal verfügbar'));await ai.locator('#doc-question').fill('Liefermenge');await ai.locator('#doc-search').click();if(!(await ai.locator('#doc-result').textContent()).includes('24 Stück'))throw Error('V66 local document extraction');await ai.locator('#doc-ask').click();if(!(await ai.locator('#doc-context').isVisible()))throw Error('V66 local context handoff');if(await ai.locator('#question').inputValue()!=='Liefermenge')throw Error('V66 question handoff');await ai.locator('#mode-documents').click();await ai.locator('#doc-clear').click();await ai.locator('#mode-chat').click();if(await ai.locator('#doc-context').isVisible())throw Error('V66 removed context');row.checks.visitorDocuments=true;await ai.locator('#mode-vision').click();if(!(await ai.locator('#vision').isVisible()))throw Error('V67 vision mode');if(!(await ai.locator('#vision-online').isDisabled()))throw Error('V67 online consent');await ai.locator('#vision-file').setInputFiles({name:'invalid.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg/>')});await page.waitForFunction(()=>document.querySelector('#mos-visitor-ai').shadowRoot.querySelector('#vision-status').textContent.includes('Bitte JPEG'));await ai.locator('#vision-file').setInputFiles({name:'sample.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAGUlEQVR4nGP8//8/AymAiSTVoxpGNQwpDQBVbQMdPVIhQwAAAABJRU5ErkJggg==','base64')});await page.waitForFunction(()=>!document.querySelector('#mos-visitor-ai').shadowRoot.querySelector('#vision-preview').hidden);if(!(await ai.locator('#vision-online').isDisabled()))throw Error('V67 upload must not activate online');await ai.locator('#vision-text').fill('Test OCR text');await ai.locator('#vision-ask').click();if(!(await ai.locator('#doc-context').isVisible()))throw Error('V67 local handoff');await ai.locator('#mode-vision').click();await ai.locator('#vision-clear').click();if(await ai.locator('#vision-preview').isVisible())throw Error('V67 clear');await ai.locator('#mode-chat').click();row.checks.visitorVision=true;await ai.locator('#mode-memory').click();await ai.locator('#mem-name').fill('QA local profile');await ai.locator('#mem-pass').fill('qa-local-passphrase-123');await ai.locator('#mem-create').click();await page.waitForFunction(()=>!document.querySelector('#mos-visitor-ai').shadowRoot.querySelector('#mem-open').hidden);await ai.locator('#mem-lock').click();if(await ai.locator('#mem-open').isVisible())throw Error('V68 lock');await ai.locator('#mem-profiles').selectOption('QA local profile');await ai.locator('#mem-pass').fill('qa-local-passphrase-123');await ai.locator('#mem-unlock').click();await page.waitForFunction(()=>!document.querySelector('#mos-visitor-ai').shadowRoot.querySelector('#mem-open').hidden);page.once('dialog',d=>d.accept());await ai.locator('#mem-delete-profile').click();if(await ai.locator('#mem-open').isVisible())throw Error('V68 deletion');await ai.locator('#mode-chat').click();row.checks.visitorMemory=true;await ai.locator('#mode-agents').click();await page.waitForFunction(()=>document.querySelector('#mos-visitor-ai').shadowRoot.querySelector('#agents').dataset.ready==='true');await ai.locator('#agent-form [name=goal]').fill('Wareneingang verbessern');await ai.locator('#agent-form [name=scope]').fill('Anonymisierte Testdaten');await ai.locator('#agent-form [name=acceptance]').fill('Abweichungen dokumentiert');await ai.locator('#agent-plan').click();if(!(await ai.locator('#agent-next').isDisabled()))throw Error('V69 must approve');page.once('dialog',d=>d.accept());await ai.locator('#agent-approve').click();for(let i=0;i<3;i++)await ai.locator('#agent-next').click();if(await ai.locator('#agent-results article').count()!==3)throw Error('V69 three outputs');await ai.locator('#agent-accept').click();if(!(await ai.locator('#agent-progress').textContent()).includes('Lokal angenommen'))throw Error('V69 acceptance');await ai.locator('#agent-ask').click();if(!(await ai.locator('#doc-context').isVisible()))throw Error('V69 local handoff');await ai.locator('#doc-detach').click();await ai.locator('#reset').click();row.checks.visitorAgents=true;await ai.locator('#mode-knowledge').click();if(await ai.locator('#voice-tools').isVisible())throw Error('V65 voice hidden outside chat');await page.waitForFunction(()=>document.querySelector('#mos-visitor-ai').shadowRoot.querySelector('#knowledge-search').dataset.ready==='true');await ai.locator('#knowledge-search input').fill('Was ist MASCHINE OS?');await ai.locator('#knowledge-search button').click();if(!(await ai.locator('#knowledge-results article').first().textContent()).includes('Was ist MASCHINE OS?'))throw Error('V64 knowledge search');await ai.locator('#knowledge-search input').fill('quuxzzxyz');await ai.locator('#knowledge-search button').click();if(await ai.locator('#knowledge-results article').count())throw Error('V64 no match');row.checks.visitorKnowledge=true;await ai.locator('#mode-cloud').click();if(!(await ai.locator('#cloud').isVisible()))throw Error('V63 online mode');if(!(await ai.locator('#cloud-send').isDisabled()))throw Error('V63 consent required');if(!(await ai.locator('#cloud-check').isDisabled()))throw Error('V71 invite required');await ai.locator('#cloud-beta').fill('qa-invitation-not-a-live-secret-123456');if(await ai.locator('#cloud-check').isDisabled())throw Error('V71 beta check available');if(!(await ai.locator('#cloud-send').isDisabled()))throw Error('V71 no auto activation');await ai.locator('#cloud-consent').check();if(!(await ai.locator('#cloud-send').isDisabled()))throw Error('V63 availability required');await ai.locator('#mode-chat').click();await ai.locator('#close').click();row.checks.visitorAdvisor=true;row.checks.visitorCloud=true;if(await ai.locator('#panel').isVisible())throw Error('Visitor AI close failed');row.checks.visitorAI=true;await page.waitForFunction(()=>document.documentElement.dataset.saasReady==='true');if(await page.locator('#module-nav button').count()!==10)throw Error('Missing SaaS modules');await page.locator('[name=ordered]').fill('121');await page.locator('#module-form button').click();if(!(await page.locator('#result').textContent()).includes('5 Stück fehlen'))throw Error('SaaS warehouse calculation');await page.locator('#save').click();await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.saasReady==='true');if(await page.locator('#saved-count').textContent()!=='1')throw Error('SaaS persistence');await page.locator('[data-module=shop]').click();await page.locator('#module-form button').click();if(!(await page.locator('#result').textContent()).includes('18,00'))throw Error('SaaS margin');for(const m of ['office','sales','workflow','marketing','web','dev','media','control']){await page.locator('[data-module='+m+']').click();await page.locator('#module-form button').click();await page.waitForFunction(m=>document.documentElement.dataset.demoCompleted===m,m)}row.checks.saasModules=10;await page.waitForFunction(()=>document.documentElement.dataset.journeyReady==='true');await page.locator('#goal').fill('Wareneingang und Lieferschein');await page.locator('#goal-form button').click();if(await page.locator('[data-chain=logistics]').count()!==1)throw Error('Missing matching process');await page.locator('[data-chain=logistics]').click();await page.locator('#journey-form [name=ordered]').fill('121');await page.locator('#journey-form button[type="submit"]').click();await page.locator('#journey-next').click();if(!(await page.locator('#journey-form [name=rule]').inputValue()).includes('Differenz -5'))throw Error('Missing structured handoff');if(!(await page.locator('#handoff-text').textContent()).includes('5 Stück fehlen'))throw Error('Missing evidence handoff');await page.locator('#journey-form [name=source]').fill('QA-Lieferbeleg');await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.journeyReady==='true');if(await page.locator('#journey-form [name=source]').inputValue()!=='QA-Lieferbeleg')throw Error('V60 draft restore');if(!(await page.locator('#journey-form [name=rule]').inputValue()).includes('Differenz -5'))throw Error('V60 accepted checkpoint restore');page.once('dialog',d=>d.accept());await page.locator('#journey-back').click();if(await page.locator('#journey-form [name=ordered]').inputValue()!=='121')throw Error('V60 rewind input restore');await page.locator('#journey-form [name=ordered]').fill('122');await page.locator('#journey-form button[type="submit"]').click();await page.locator('#journey-next').click();if(!(await page.locator('#journey-form [name=rule]').inputValue()).includes('Differenz -6'))throw Error('V60 recalculated handoff');page.once('dialog',d=>d.accept());await page.locator('#journey-back').click();await page.locator('#journey-form [name=ordered]').fill('121');await page.locator('#journey-form button[type="submit"]').click();await page.locator('#journey-next').click();row.checks.saasCheckpoint=true;await page.locator('#journey-form button[type="submit"]').click();await page.locator('#journey-next').click();if(!(await page.locator('#journey-form [name=acceptance]').inputValue()).includes('Differenz -5'))throw Error('Missing final acceptance handoff');await page.locator('#journey-form button[type="submit"]').click();await page.locator('#journey-next').click();row.checks.saasHandoff=true;await page.waitForFunction(()=>document.documentElement.dataset.journeyComplete==='logistics');if(!(await page.locator('#journey-report').textContent()).includes('5 Stück fehlen'))throw Error('Incorrect chained result');await page.locator('#journey-save').click();if(await page.locator('#saved-count').textContent()!=='2')throw Error('Journey save failed');await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.journeyReady==='true');if(!(await page.locator('#journey-save').isDisabled()))throw Error('V60 duplicate save guard');if(!(await page.locator('#journey-report').textContent()).includes('5 Stück fehlen'))throw Error('V60 complete restore');await page.locator('#journey-reset').click();await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.journeyReady==='true');if(await page.locator('#journey-run').isVisible())throw Error('V60 reset persisted');row.checks.saasJourneys=5;
  // V77/V78 regression: both scenario buttons, real handoff and transparent economic estimates.
  await page.locator('[data-chain=commerce]').click();
  await page.locator('#journey-form').getByRole('button',{name:'Verlustprodukt laden',exact:true}).click();
  if(await page.locator('#journey-form [name=price]').inputValue()!=='15')throw Error('V77 preset price');
  await page.locator('#journey-form button[type="submit"]').click();await page.locator('#journey-next').click();
  if(!(await page.locator('#journey-form').textContent()).includes('Wirtschaftlichkeitswarnung'))throw Error('V77 negative-margin warning');
  if(!(await page.locator('#journey-dataflow').textContent()).includes('1 von 3'))throw Error('V78 progress');
  const calc=page.locator('#journey-impact-form');for(const [k,v] of Object.entries({count:'200',before:'12',after:'5',rate:'30',monthlyCost:'150'}))await calc.locator('[name='+k+']').fill(v);
  if(!(await page.locator('#journey-impact').textContent()).includes('550,00'))throw Error('V78 net estimate');
  await calc.locator('[name=after]').fill('15');
  if(!(await page.locator('#journey-impact').textContent()).includes('-450,00'))throw Error('V78 negative impact estimate');
  await calc.locator('[name=after]').fill('5');
  for(let i=0;i<2;i++){await page.locator('#journey-form button[type="submit"]').click();await page.locator('#journey-next').click()}
  await page.waitForFunction(()=>document.documentElement.dataset.journeyComplete==='commerce');
  if(!(await page.locator('#journey-pilot').textContent()).includes('STOPP für reale Kampagnenfreigabe'))throw Error('V78 pilot risk');
  const pilot=page.locator('#journey-pilot');for(const href of ['../jarvis/','../workspace/','../customer/','../#kontakt'])if(await pilot.locator('a[href="'+href+'"]').count()!==1)throw Error('V78 pilot navigation '+href);
  const download=page.waitForEvent('download');await pilot.getByRole('button',{name:'Pilotbrief herunterladen'}).click();const file=await download;if(file.suggestedFilename()!=='maschine-pilotbrief.txt')throw Error('V78 pilot download');
  await page.locator('#journey-reset').click();row.checks.saasBusinessExperience=true;
  // V80: all departments, tool navigation, editable responsibilities and reload-safe assignment.
  const floor=page.locator('#company-floor');
  if(await floor.locator('article').count()!==10)throw Error('V80 department coverage');
  await floor.locator('article').filter({hasText:'Lager & Logistik'}).getByRole('button',{name:'Werkzeug öffnen',exact:true}).click();
  if((await page.locator('#module-title').textContent())!=='Wareneingang prüfen')throw Error('V80 workplace navigation');
  await floor.locator('article').filter({hasText:'Lager & Logistik'}).getByRole('button',{name:'Beispielprozess öffnen',exact:true}).click();
  await page.locator('#company-team [name=role-warehouse]').selectOption('Wareneingangsleitung');
  await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.journeyReady==='true');
  if(await page.locator('#company-team [name=role-warehouse]').inputValue()!=='Wareneingangsleitung')throw Error('V80 assignment restore');
  await page.locator('#journey-form button[type="submit"]').click();
  if(!(await page.locator('#company-team').textContent()).includes('Ausgewertet · Übernahme offen'))throw Error('V80 pending status');
  await page.locator('#journey-next').click();
  if(!(await page.locator('#company-team [name=role-warehouse]').isDisabled()))throw Error('V80 accepted role lock');
  for(let i=0;i<2;i++){await page.locator('#journey-form button[type="submit"]').click();await page.locator('#journey-next').click()}
  if(!(await page.locator('#journey-pilot').textContent()).includes('Wareneingangsleitung'))throw Error('V80 responsibility report');
  await page.locator('#journey-reset').click();row.checks.companyWorld=true;
  // V81: multi-order board, local persistence, evidence gate and explicit acceptance.
  await page.waitForFunction(()=>document.documentElement.dataset.boardReady==='true');
  const bf=page.locator('#board-form');
  for(const [title,module,priority] of [['QA Lieferung','warehouse','urgent'],['QA Angebot','sales','normal']]){
    await bf.locator('[name=title]').fill(title);await bf.locator('[name=module]').selectOption(module);await bf.locator('[name=priority]').selectOption(priority);await bf.locator('[name=acceptance]').fill('Ergebnis dokumentiert');await bf.locator('[name=project]').fill('QA Pilot');await bf.getByRole('button',{name:'Auftrag anlegen',exact:true}).click();
  }
  const board=page.locator('#company-board'),order=board.locator('article').filter({hasText:'QA Lieferung'});
  if(await board.locator('[data-board-state=open] article').count()!==2)throw Error('V81 two orders');
  await order.getByRole('button',{name:'Bearbeitung starten',exact:true}).click();
  await order.getByRole('button',{name:'Zur Prüfung vorlegen',exact:true}).click();
  if(!(await page.locator('#board-status').textContent()).includes('Ergebnis erforderlich'))throw Error('V81 evidence gate');
  await order.locator('summary').click();await order.getByLabel('Auftragsnotiz',{exact:true}).fill('QA Notiz');await order.getByLabel('Ergebnisdokument',{exact:true}).fill('4 Stück fehlen; Beleg geprüft.');
  await order.getByRole('button',{name:'Notiz und Ergebnis speichern',exact:true}).click();
  await order.getByRole('button',{name:'Zur Prüfung vorlegen',exact:true}).click();
  await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.boardReady==='true');
  if(await board.locator('[data-board-state=review] article').count()!==1)throw Error('V81 persisted review');
  page.once('dialog',d=>d.accept());await order.getByRole('button',{name:'Lokal abnehmen',exact:true}).click();
  if(await board.locator('[data-board-state=done] article').count()!==1)throw Error('V81 acceptance');
  await page.waitForFunction(()=>document.documentElement.dataset.officeReady==='true');
  const office=page.locator('#company-office');
  if(!(await office.locator('#office-folders').textContent()).includes('QA Pilot'))throw Error('V82 project grouping');
  if(!(await office.locator('#office-journal').textContent()).includes('Zur Prüfung → Abgeschlossen'))throw Error('V82 persisted activity');
  await office.getByRole('searchbox').fill('QA Lieferung');
  if((await office.locator('#office-folders').textContent()).includes('QA Angebot'))throw Error('V82 search filter');
  const resultDownload=page.waitForEvent('download');await office.getByRole('button',{name:'Dokument herunterladen',exact:true}).click();if((await resultDownload).suggestedFilename()!=='maschine-ergebnis.txt')throw Error('V82 document export');
  await office.getByRole('button',{name:'Auftrag öffnen',exact:true}).click();if(!(await order.locator('details').getAttribute('open')!==null))throw Error('V82 order navigation');
  row.checks.companyOffice=true;
  // V83: actual same-tab demo handoff, separate consent, formal result return, no automatic completion.
  const offer=board.locator('article').filter({hasText:'QA Angebot'});
  await offer.getByRole('button',{name:'Bearbeitung starten',exact:true}).click();
  page.once('dialog',d=>d.accept());await offer.getByRole('button',{name:'An JARVIS übergeben',exact:true}).click();
  await page.waitForURL('**/jarvis/?mode=agents');
  const planner=page.locator('#mos-visitor-ai');
  await page.waitForFunction(()=>document.querySelector('#mos-visitor-ai')?.shadowRoot?.querySelector('#agents')?.dataset.ready==='true');
  if(!(await planner.locator('#agent-return-order').isDisabled()))throw Error('V83 premature return');
  page.once('dialog',d=>d.accept());await planner.locator('#agent-import-order').click();
  if(!(await planner.locator('#agent-form [name=goal]').inputValue()).includes('QA Angebot'))throw Error('V83 goal handoff');
  if(await planner.locator('#agent-form [name=area]').inputValue()!=='sales')throw Error('V83 area handoff');
  await planner.locator('#agent-plan').click();if(!(await planner.locator('#agent-next').isDisabled()))throw Error('V83 explicit approval');
  page.once('dialog',d=>d.accept());await planner.locator('#agent-approve').click();
  for(let i=0;i<3;i++)await planner.locator('#agent-next').click();
  await planner.locator('#agent-accept').click();
  page.once('dialog',d=>d.accept());await planner.locator('#agent-return-order').click();
  await page.waitForURL('**/saas/#company-board');
  await page.waitForFunction(()=>document.documentElement.dataset.jarvisHandoffReady==='true');
  const returned=page.locator('#board-jarvis-return');if(!(await returned.textContent()).includes('QA Angebot'))throw Error('V83 original order');
  page.once('dialog',d=>d.accept());await returned.getByRole('button',{name:'JARVIS-Ergebnis übernehmen',exact:true}).click();
  if(await returned.isVisible())throw Error('V83 consumed return');
  if(await board.locator('[data-board-state=running] article').count()!==1)throw Error('V83 no automatic acceptance');
  await offer.locator('summary').click();if(!(await offer.getByLabel('Ergebnisdokument',{exact:true}).inputValue()).includes('Lokales Auftragsprotokoll'))throw Error('V83 result stored');
  row.checks.jarvisHandoff=true;

  page.once('dialog',d=>d.accept());await board.getByRole('button',{name:'Auftragsboard löschen',exact:true}).click();
  if(await board.locator('article').count())throw Error('V81 clear board');
  row.checks.companyBoard=true;

  await page.goto(base+'/jarvis/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.querySelector('#mos-visitor-ai')?.dataset.ready==='true');const full=page.locator('#mos-visitor-ai');if(!(await full.locator('#workspace-overview').isVisible())||await full.locator('#workspace-tools button').count()!==8)throw Error('V70 unified workspace');await full.locator('[data-tool=knowledge]').click();await page.waitForFunction(()=>document.querySelector('#mos-visitor-ai').shadowRoot.querySelector('#knowledge-search').dataset.ready==='true');await full.locator('#knowledge-search input').fill('Logistik');await full.locator('#knowledge-search button').click();if(!(await full.locator('#knowledge-results article').count()))throw Error('V70 knowledge workflow');await full.locator('#mode-overview').click();await full.locator('[data-tool=chat]').click();if(!(await full.locator('#chat-form').isVisible())||!(await full.locator('#send').isDisabled()))throw Error('V70 local chat opt-in');await page.goto(base+'/jarvis/?mode=documents');await page.waitForFunction(()=>document.querySelector('#mos-visitor-ai')?.dataset.ready==='true');if(!(await full.locator('#documents').isVisible()))throw Error('V70 direct mode link');row.checks.unifiedJarvis=8;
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
  await page.locator('#roi [name=volume]').fill('600');await page.waitForFunction(()=>document.querySelector('#hours').textContent.includes('50'));
  row.checks.sectors=await page.locator('.sector-card').count();if(row.checks.sectors!==6)throw Error('Missing sectors');
  await page.goto(base+'/business/pilot.html?branche=industrie&projekt=logistik',{waitUntil:'domcontentloaded'});
  await page.locator('#pilot-form [name=problem]').fill('Test: manuelle Bestandsprüfung');await page.locator('#pilot-form button').click();await page.waitForFunction(()=>document.querySelector('#brief').value.includes('Industrie & Logistik')&&document.querySelector('#brief').value.includes('Bestandsprüfung'));row.checks.pilot=true;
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
  await page.waitForFunction(()=>document.documentElement.dataset.workdeskReady==='true');
  await page.locator('[data-app=files]').click();await page.locator('#wd-folder-name').fill('QA Ordner');await page.getByRole('button',{name:'Ordner erstellen',exact:true}).click();await page.locator('[data-folder]').filter({hasText:'QA Ordner'}).click();await page.locator('#wd-note-name').fill('Notiz');await page.getByRole('button',{name:'Textdatei erstellen',exact:true}).click();await page.locator('#wd-note-text').fill('Persistenztest');await page.getByRole('button',{name:'Datei speichern',exact:true}).click();await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.workdeskReady==='true');await page.locator('[data-app=files]').click();await page.locator('[data-folder]').filter({hasText:'QA Ordner'}).click();await page.getByRole('button',{name:'📄 Notiz',exact:true}).click();if(await page.locator('#wd-note-text').inputValue()!=='Persistenztest')throw Error('Local note persistence');
  await page.locator('[data-app=request]').click();await page.locator('#wd-mail-address').fill('qa@example.invalid');await page.locator('#wd-mail-message').fill('Beispielanfrage');await page.getByRole('button',{name:'E-Mail zum Versand vorbereiten'}).click();if(!(await page.locator('#wd-mail-open').getAttribute('href')).includes('qa%40example.invalid'))throw Error('Request mailto');
  await page.locator('[data-app=games]').click();await page.getByRole('button',{name:'Tic-Tac-Toe',exact:true}).click();for(const n of [1,4,2,5,3])await page.getByRole('button',{name:'Spielfeld '+n,exact:true}).click();if(!(await page.locator('.wd-game-status').textContent()).includes('X gewinnt'))throw Error('Game logic');row.checks.workdesk=true;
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
