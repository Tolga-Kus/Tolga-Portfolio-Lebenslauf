import {makeWorkspaceClient,attachWorkspace} from './workspace.mjs';
import {makeFilesClient,attachFiles} from './files.mjs';
import {attachOffice} from './office.mjs';
import {attachCommandGuide,COMMANDS} from './command-guide.mjs';
import {inspectProductArchive} from './product-quality.mjs';
import {makeCommsClient,attachComms} from './comms.mjs';
import {attachJarvis} from './jarvis.mjs';
import {attachModelChat} from './model-chat.mjs';
import {attachCoordinator} from './coordinator.mjs';
import {makeAgentQueueClient,makeWorkerClient,attachAgentQueue} from './agent-queue.mjs';
import {makeNativeUiClient} from './native-jarvis-ui.mjs';
const GATEWAY='https://maschine-os-jarvis-api.onrender.com';
const customerProject='https://nflwfylmyhyxsdozkkwy.supabase.co';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export function validateConfig(c){
 return c?.available===true && c.url===customerProject &&
  typeof c.key==='string' && /^sb_publishable_[A-Za-z0-9_-]{10,200}$/.test(c.key);
}

// Never navigate to an email URL. Only exchange its proof at the pinned Auth endpoint.
export function verificationBody(email,input){
 const value=typeof input==='string'?input.trim():'';
 if(/^\d{6,10}$/.test(value))return {email,token:value,type:'email'};
 const invalid=()=>new Error('Bitte den Code oder den vollständigen Anmeldelink aus der E-Mail einfügen.');
 if(value.length>2400 || !value.startsWith(customerProject+'/auth/v1/verify?') || /[\s#\\]/.test(value))throw invalid();
 const params=new URL(value).searchParams;
 if(params.getAll('type').length!==1 || params.getAll('token').length!==1 ||
    !['magiclink','email','signup'].includes(params.get('type')) ||
    !/^[A-Za-z0-9_-]{32,160}$/.test(params.get('token')||'') ||
    [...params.keys()].some(k=>!['type','token','redirect_to'].includes(k)))throw invalid();
 return {token_hash:params.get('token'),type:'email'};
}
export function makeClient(config,transport=fetch){
 if(!validateConfig(config))throw Error('Kundenanmeldung noch nicht verfügbar.');
 const request=async(url,options={})=>{
  const r=await transport(url,{...options,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
  if(r.status===429)throw Error(url.endsWith('/otp')?'Versandlimit erreicht. Bitte nutzen Sie Ihre letzte E-Mail oder versuchen Sie es später erneut.':'Zu viele Versuche. Bitte warten Sie vor der nächsten Anmeldung.');
  if(!r.ok)throw Error('Anfrage fehlgeschlagen. Bitte prüfen Sie Ihre Angaben und versuchen Sie es später erneut.');
  return r;
 };
 const provider=(path,data,token)=>request(customerProject+'/auth/v1/'+path,{
  method:'POST',keepalive:path==='logout?scope=local',headers:{apikey:config.key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
  body:JSON.stringify(data)
 });
 const logout=token=>provider('logout?scope=local',{},token);
 return {
  send:email=>provider('otp',{email,create_user:false}),
  async verify(email,input){
   const result=await (await provider('verify',verificationBody(email,input))).json();
   const token=result?.access_token, user=result?.user;
   if(typeof token!=='string'||!token)throw Error('Ungültige Sitzung.');
   if(!uuid.test(user?.id||'') || user.is_anonymous!==false || !user.email_confirmed_at ||
      typeof user.email!=='string' || user.email.toLowerCase()!==email.trim().toLowerCase() ||
      !Number.isFinite(result.expires_in) || result.expires_in<=0){
    await logout(token).catch(()=>{});
    throw Error('Die Anmeldung konnte diesem Konto nicht zugeordnet werden.');
   }
   return {token,userId:user.id,expires:Math.min(result.expires_in,3600)};
  },
  async me(token,expectedId){
   const result=await(await request(GATEWAY+'/account/me',{headers:{Authorization:'Bearer '+token}})).json();
   const rows=result?.memberships;
   if(!uuid.test(expectedId||'')||result?.userId!==expectedId||!Array.isArray(rows)||!rows.length||rows.length>100||
      rows.some(m=>!uuid.test(m?.tenantId||'')||!['owner','member'].includes(m.role))||
      new Set(rows.map(m=>m.tenantId)).size!==rows.length)throw Error('Kein Unternehmenszugang.');
   return rows;
  },
  logout
 };
}
function attachCapabilityCenter({getSession,getTenant,isEnabled,isRegistryEnabled,lock}){
 const section=document.createElement('section');section.hidden=true;section.setAttribute('aria-label','MASCHINE OS Funktionszentrale');
 const add=(tag,text,parent=section)=>{const e=document.createElement(tag);e.textContent=text;parent.append(e);return e};
 add('h3','MASCHINE OS – Funktionszentrale');
 add('p','Registrierte Betreiberfähigkeiten werden als historischer Katalog gezeigt. Drei Pilotwerkzeuge rechnen lokal. Ein separat freigegebener Kunden-Shop kann Produktzahlen lesend abrufen; keine Shop-Änderungen. Keine vertraulichen Daten eingeben.');
 const catalog=add('button','Fähigkeiten abrufen');catalog.type='button';
 const list=add('ul','');const factory=add('button','RampenControl DE/TR – Produktdateien erzeugen');factory.type='button';const downloads=add('div','');const handoffButton=add('button','Shopify-Lieferpaket (ZIP) vorbereiten');handoffButton.type='button';const registrySave=add('button','Lieferpaket dauerhaft registrieren (Inhaber)');registrySave.type='button';registrySave.hidden=true;const registryStatus=add('button','Gespeichertes Lieferpaket abrufen (Inhaber)');registryStatus.type='button';registryStatus.hidden=true;const shop=add('button','Eigene Shopify-Produktzahlen abrufen');shop.type='button';shop.hidden=true;const form=add('form','');const select=add('select','',form);select.setAttribute('aria-label','Unternehmenswerkzeug');
 const shopCatalog=add('button','Eigenen Shopify-Produktkatalog lesen');shopCatalog.type='button';shopCatalog.hidden=true;
 const shopNext=add('button','Nächste Produktseite lesen');shopNext.type='button';shopNext.hidden=true;
 const shopList=add('ul','');shopList.setAttribute('aria-label','Eigener Shopify-Produktkatalog');
 let shopCursor=null;
 const resetShop=()=>{shopCursor=null;shopList.replaceChildren();shopNext.hidden=true;shopCatalog.hidden=true;};
 const tools={
  'logistics.ramp.analysis':{name:'Wareneingang: Wartezeit und Abfertigung',fields:{planned:['Geplanter Termin (Minuten seit Wochenbeginn)',480],arrival:['Ankunft (Minuten seit Wochenbeginn)',500],start:['Entladebeginn (Minuten seit Wochenbeginn)',520],end:['Entladeende (Minuten seit Wochenbeginn)',555]}},
  'commerce.margin.analysis':{name:'E-Commerce: Deckungsbeitrag',fields:{netRevenueCents:['Nettoerlös je Stück (Cent)',5900],variableCostCents:['Variable Kosten je Stück (Cent)',1600],fixedCostCents:['Fixkosten des Zeitraums (Cent)',80000],units:['Stückzahl',20]}},
  'automation.roi.analysis':{name:'Automatisierung: Wirtschaftlichkeit (Szenario)',fields:{minutesSaved:['Angenommene Minutenersparnis je Vorgang',5],runsPerMonth:['Vorgänge im Monat',300],hourlyCents:['Kalkulatorischer Stundenwert (Cent)',4000],monthlyCostCents:['Monatskosten (Cent)',0],setupCents:['Einrichtungskosten (Cent)',79000]}}
 };
 for(const [id,t] of Object.entries(tools)){const o=add('option',t.name,select);o.value=id}
 const fields=add('div','',form),run=add('button','Berechnen',form);run.type='submit';
 const output=add('pre','');output.setAttribute('role','status');output.style.whiteSpace='pre-wrap';output.style.overflowWrap='anywhere';
 let generation=0;
 function render(){fields.replaceChildren();for(const [key,[name,value]] of Object.entries(tools[select.value].fields)){const label=add('label',name,fields),input=add('input','',label);input.type='number';input.name=key;input.required=true;input.min='0';input.max='1000000000';input.step='1';input.value=String(value)}}
 render();select.addEventListener('change',()=>{generation++;downloads.replaceChildren();output.textContent='';render()});
 async function request(path,data,ticket){
  const session=getSession(),tenantId=getTenant();if(!session||!isEnabled())return null;
  const r=await fetch(GATEWAY+path,{method:'POST',headers:{Authorization:'Bearer '+session.token,'Content-Type':'application/json'},body:JSON.stringify({tenantId,...data}),cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000)});
  if(ticket!==generation||session!==getSession()||tenantId!==getTenant())return null;
  if(!r.ok)throw Error('Anfrage nicht bestätigt.');
  const result=await r.json();if(ticket!==generation||session!==getSession()||tenantId!==getTenant()||result.tenantId!==tenantId)return null;
  return result;
 }
 catalog.addEventListener('click',()=>lock(async()=>{const ticket=++generation;list.replaceChildren();downloads.replaceChildren();shop.hidden=true;resetShop();try{const result=await request('/account/capabilities',{},ticket);if(!result)return;shop.hidden=result.customerShopRead!=='configured_unverified';shopCatalog.hidden=shop.hidden;add('li','Registerstand: '+result.checkedOn+' · Betreiberzugriffe bleiben getrennt',list);for(const item of result.nativeCapabilities)add('li',item.id+' · '+(item.risk==='draft_only'?'Entwurf':'Lesefunktion')+' · '+(item.customerExecution==='configured_unverified'?'Shop-Pilot konfiguriert, Live-Nachweis offen':item.customerExecution==='native_order_pilot'?'Nativer Entwurf über gespeicherten Auftrag und separate Freigabe':item.customerExecution==='native_grant_required'?'Nativer Kanal: Mandantenfreigabe fehlt':'nicht verbunden'),list)}catch{if(ticket===generation)output.textContent='Katalog derzeit nicht bestätigt.'}}));
 shop.addEventListener('click',()=>lock(async()=>{const ticket=++generation;downloads.replaceChildren();output.textContent='Produktzahlen werden gelesen …';try{const result=await request('/account/tools/run',{id:'shop.counts.read',input:{}},ticket);if(!result)return;const d=result.output;const fmt=(n,p)=>(p==='AT_LEAST'?'mindestens ':'')+String(n);output.textContent='Produkte gesamt: '+fmt(d.total,d.totalPrecision)+'\nAktive Produkte: '+fmt(d.active,d.activePrecision)+'\nAbgerufen: '+d.checkedAt+'\n'+d.note}catch{if(ticket===generation)output.textContent='Shop-Zugriff nicht bestätigt. Keine automatische Wiederholung.'}}));
 async function loadShopPage(cursor){
  const ticket=++generation;downloads.replaceChildren();shopList.replaceChildren();shopNext.hidden=true;shopCursor=null;output.textContent='Eigener Shop wird gelesen …';
  try{
   const r=await request('/account/tools/run',{id:'shop.catalog.read',input:{cursor}},ticket);
   if(!r)return;
   const d=r.output,items=d?.products;
   if(r.id!=='shop.catalog.read'||r.externalRead!==true||r.externalExecution!==false||!Array.isArray(items)||items.length>20||items.some(x=>typeof x.id!=='string'||typeof x.title!=='string'||x.title.length>255||!['ACTIVE','DRAFT','ARCHIVED','UNLISTED'].includes(x.status))||new Set(items.map(x=>x.id)).size!==items.length||d.nextCursor!==null&&(typeof d.nextCursor!=='string'||!d.nextCursor||d.nextCursor.length>2048||d.nextCursor===cursor)||!Number.isFinite(Date.parse(d.checkedAt)))throw Error('Katalog');
   const labels={ACTIVE:'Aktiv',DRAFT:'Entwurf',ARCHIVED:'Archiviert',UNLISTED:'Nicht gelistet'};
   for(const p of items)add('li',p.title+' · '+labels[p.status],shopList);
   shopCursor=d.nextCursor;shopNext.hidden=shopCursor===null;
   output.textContent=items.length+' Produkte auf dieser Seite · '+d.checkedAt+' · Nur lesend. Aktiv ist kein Verkaufsnachweis. Weitere Abfrage frühestens nach 30 Sekunden.';
  }catch{if(ticket===generation){shopCursor=cursor;shopNext.hidden=cursor===null;output.textContent='Katalog nicht bestätigt. Bitte frühestens nach 30 Sekunden ausdrücklich erneut abrufen.';}}
 }
 shopCatalog.addEventListener('click',()=>lock(()=>loadShopPage(null)));
 shopNext.addEventListener('click',()=>{if(shopCursor!==null)lock(()=>loadShopPage(shopCursor));});
 factory.addEventListener('click',()=>lock(async()=>{
  const ticket=++generation,session=getSession(),tenant=getTenant();downloads.replaceChildren();output.textContent='Produktdateien werden erzeugt und geprüft …';
  const current=()=>ticket===generation&&session===getSession()&&tenant===getTenant();
  try{
   const result=await request('/account/tools/run',{id:'product.kit.generate',input:{template:'rampencontrol-de-tr'}},ticket);
   if(!result||!current())return;
   const kit=result.output,expected={'rampencontrol.html':'text/html','ANLEITUNG.md':'text/plain','beispiele.csv':'text/csv','tests.json':'application/json','manifest.json':'application/json'};
   const sha=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),n=>n.toString(16).padStart(2,'0')).join('');
   if(result.id!=='product.kit.generate'||result.externalExecution!==false||kit?.manifest?.publicationVerified!==false||kit.manifest.template!=='rampencontrol-de-tr'||!Array.isArray(kit.files)||kit.files.length!==5||new Set(kit.files.map(f=>f.name)).size!==5||!Array.isArray(kit.manifest.files)||kit.manifest.files.length!==4)throw Error('Manifest');
   for(const f of kit.files){
    if(!Object.hasOwn(expected,f.name)||f.mime!==expected[f.name]||typeof f.content!=='string'||f.content.length>150000)throw Error('Datei');
    const digest=await sha(f.content);if(!current())return;
    if(f.name==='manifest.json'){if(digest!==kit.manifestSha256||JSON.stringify(JSON.parse(f.content))!==JSON.stringify(kit.manifest))throw Error('Manifest');}
    else{const entries=kit.manifest.files.filter(m=>m.name===f.name);if(entries.length!==1||entries[0].sha256!==digest||entries[0].bytes!==new TextEncoder().encode(f.content).length)throw Error('Prüfsumme');}
   }
   if(!current())return;
   const report=JSON.parse(kit.files.find(f=>f.name==='tests.json').content);
   if(!Array.isArray(report.cases)||report.cases.length!==10||report.cases.some(t=>t.pass!==true))throw Error('Tests');
   output.textContent='RampenControl '+kit.manifest.version+' · 10 Rechenlogiktests bestanden · 5 Dateien geprüft. Lokal herunterladen; nicht veröffentlicht und nicht dauerhaft gespeichert.';
   for(const f of kit.files){const b=add('button',f.name+' herunterladen',downloads);b.type='button';b.onclick=()=>{if(!current())return;const u=URL.createObjectURL(new Blob([f.content],{type:'application/octet-stream'}));const a=document.createElement('a');a.href=u;a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}}
  }catch{if(current()){downloads.replaceChildren();output.textContent='Produktdateien oder Prüfsummen nicht bestätigt.'}}
 }));
 handoffButton.addEventListener('click',()=>lock(async()=>{
  const ticket=++generation,session=getSession(),tenant=getTenant();downloads.replaceChildren();output.textContent='ZIP-Lieferpaket wird erstellt …';
  const current=()=>ticket===generation&&session===getSession()&&tenant===getTenant();
  try{
   const result=await request('/account/tools/run',{id:'product.handoff.generate',input:{template:'rampencontrol-de-tr'}},ticket);
   if(!result||!current())return;
   const h=result.output?.handoff,b64=result.output?.archiveBase64;
   if(result.id!=='product.handoff.generate'||result.externalExecution!==false||h?.schemaVersion!==1||h.productId!=='DEU-20261214-LOG-01'||h.version!=='1.0'||h.channel!=='shopify'||h.filename!=='RampenControl_DE-TR_1.0.zip'||h.releaseState!=='local_package_ready'||h.externalExecution!==false||h.shopProductId!==null||h.shopVariantId!==null||['shopAttachmentVerified','downloadChecksumVerified','checkoutVerified','publicationVerified','priceApproved','legalApproved'].some(k=>h[k]!==false)||typeof b64!=='string'||b64.length>3000000||!Number.isInteger(h.bytes)||h.bytes<1||h.bytes>2100000||!['archiveSha256','manifestSha256','idempotencyKey'].every(k=>/^[a-f0-9]{64}$/.test(h[k]||'')))throw Error('Übergabe');
   const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
   const digest=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),n=>n.toString(16).padStart(2,'0')).join('');
   if(bytes.length!==h.bytes||bytes[0]!==80||bytes[1]!==75||await digest(bytes)!==h.archiveSha256||await digest(new TextEncoder().encode(JSON.stringify([h.productId,h.version,h.channel,h.archiveSha256])))!==h.idempotencyKey)throw Error('Prüfsumme');
   if(!current())return;
   const quality=await inspectProductArchive(bytes,h.manifestSha256);if(!current())return;
   if(quality.archiveSha256!==h.archiveSha256)throw Error('Archiv');
   output.textContent='ZIP-Lieferpaket geprüft · '+h.bytes+' Bytes · lokale Übergabe, kein Shopify-Upload, keine Veröffentlichung. SHA-256: '+h.archiveSha256;
   const download=(title,name,data)=>{const b=add('button',title,downloads);b.type='button';b.onclick=()=>{if(!current())return;const u=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}};
   download('ZIP herunterladen',h.filename,bytes);download('Übergabedaten herunterladen','shopify-handoff.json',JSON.stringify(h,null,2));download('Qualitätsnachweis herunterladen','produkt-qualitaet.json',JSON.stringify(quality,null,2));
  }catch{if(current()){downloads.replaceChildren();output.textContent='ZIP oder Übergabenachweis nicht bestätigt.'}}
 }));
 async function registryAction(mode){
  if(!isRegistryEnabled())return;
  if(mode==='reserve'&&!window.confirm('Dieses lokale RampenControl-Lieferpaket unveränderlich für dieses Unternehmen speichern? Kein Shop-Upload.'))return;
  const ticket=++generation,session=getSession(),tenant=getTenant();downloads.replaceChildren();output.textContent='Produktregister wird geprüft …';
  const current=()=>ticket===generation&&session===getSession()&&tenant===getTenant();
  try{
   const r=await request('/account/products/'+mode,{template:'rampencontrol-de-tr'},ticket);
   if(!r||!current())return;
   const h=r.package;
   if(h===null&&mode==='status'){output.textContent='Kein Paket im Register vorhanden.';return}
   if(h?.registryStatus!=='stored_verified'||h.productId!=='DEU-20261214-LOG-01'||h.version!=='1.0'||h.channel!=='shopify'||h.filename!=='RampenControl_DE-TR_1.0.zip'||h.externalExecution!==false||h.publicationVerified!==false||h.shopProductId!==null||h.shopVariantId!==null||typeof h.archiveBase64!=='string'||h.archiveBase64.length>3000000||!Number.isInteger(h.bytes)||h.bytes<1||h.bytes>2097152||!Number.isFinite(Date.parse(h.storedAt))||typeof h.created!=='boolean'||!/^[a-f0-9]{64}$/.test(h.archiveSha256||'')||!/^[a-f0-9]{64}$/.test(h.idempotencyKey||''))throw Error('Nachweis');
   const bytes=Uint8Array.from(atob(h.archiveBase64),c=>c.charCodeAt(0));
   const digest=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),n=>n.toString(16).padStart(2,'0')).join('');
   if(bytes.length!==h.bytes||bytes[0]!==80||bytes[1]!==75||await digest(bytes)!==h.archiveSha256||await digest(new TextEncoder().encode(JSON.stringify([h.productId,h.version,h.channel,h.archiveSha256])))!==h.idempotencyKey)throw Error('Prüfsumme');
   if(!current())return;
   const quality=await inspectProductArchive(bytes);if(!current())return;
   if(quality.archiveSha256!==h.archiveSha256)throw Error('Archiv');
   output.textContent=(h.created?'Neu gespeichert':'Bereits gespeichert und geprüft')+' · '+h.version+' · '+h.storedAt+' · SHA-256: '+h.archiveSha256+' · Kein Upload, keine Veröffentlichung.';
   const b=add('button','Gespeicherte ZIP-Datei herunterladen',downloads);b.type='button';b.onclick=()=>{if(!current())return;const u=URL.createObjectURL(new Blob([bytes],{type:'application/zip'}));const a=document.createElement('a');a.href=u;a.download=h.filename;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
  }catch{if(current()){downloads.replaceChildren();output.textContent='Speicherung oder Zugriff nicht bestätigt. Status abrufen; keine automatische Wiederholung.'}}
 }
 registrySave.addEventListener('click',()=>lock(()=>registryAction('reserve')));
 registryStatus.addEventListener('click',()=>lock(()=>registryAction('status')));
 form.addEventListener('submit',e=>{e.preventDefault();lock(async()=>{const ticket=++generation;downloads.replaceChildren();output.textContent='Berechnung läuft …';const id=select.value,input={};for(const el of fields.querySelectorAll('input'))input[el.name]=el.valueAsNumber;try{const result=await request('/account/tools/run',{id,input},ticket);if(result)output.textContent=Object.entries(result.output).map(([k,v])=>k+': '+(v===null?'nicht berechenbar':k.endsWith('Cents')?(v/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'}):String(v))).join('\n')+'\nLokale Berechnung, keine externe Aktion.'}catch{if(ticket===generation)output.textContent='Bitte Eingaben prüfen; Berechnung nicht bestätigt.'}})});
 const guide=attachCommandGuide({parent:section,open(id){
  if(!getSession()||!isEnabled())return 'Unternehmenszugang nicht bestätigt.';
  if(!Object.hasOwn(COMMANDS,id))return 'Programm nicht erkannt.';
  if(COMMANDS[id].tool){
   select.value=COMMANDS[id].tool;select.dispatchEvent(new Event('change'));
   fields.querySelector('input')?.focus();return;
  }
  if(id==='native'){
   const queue=document.getElementById('aq-panel');
   if(!queue||queue.hidden)return 'Dauerhafte Beratungsaufträge sind nicht freigeschaltet.';
   document.getElementById('aq-goal')?.focus();
   return 'Beratungsauftrag vorbereiten und speichern. Nativer Jarvis benötigt zusätzlich einen freigeschalteten Kanal und eine eigene Freigabe.';
  }
  const target={kit:factory,zip:handoffButton,catalog}[id];
  target?.focus();
 }});
 document.getElementById('office-jarvis').append(section);
 const clear=()=>{generation++;guide.clear();list.replaceChildren();downloads.replaceChildren();resetShop();shop.hidden=true;registrySave.hidden=registryStatus.hidden=true;output.textContent='';select.selectedIndex=0;render();section.hidden=true};
 return {clear,show(){clear();section.hidden=!getSession()||!isEnabled();registrySave.hidden=registryStatus.hidden=section.hidden||!isRegistryEnabled()}};
}

if(typeof document!=='undefined'){
 const $=id=>document.getElementById(id);
 let capabilityCenterEnabled=false,productRegistryEnabled=false,modelEnabled=false,nativeJarvisClient=null,workerClient=null,agentQueueClient=null,commsClient=null,filesClient=null,workspaceClient=null,client=null,session=null,email='',timer=null,busy=false,generation=0;
 const status=message=>{$('status').textContent=message};
 const update=()=>{for(const id of ['send','confirm','reset','check','existing'])$(id).disabled=busy||!client;$('logout').disabled=!client||!session;$('tenant').disabled=busy;agentQueue.setBusy(busy);};
 const clear=()=>{generation++;capabilityCenter.clear();agentQueue.clear();coordinator.clear();modelChat.clear();jarvis.clear();comms.clear();files.clear();workspace.clear();session=null;office.clear();document.querySelector('main').classList.remove('customer-active');email='';clearTimeout(timer);$('email').value='';$('code').value='';$('tenant').replaceChildren();$('login').hidden=false;$('dashboard').hidden=true;$('verify').hidden=true;$('request').hidden=false;update()};
 const lock=async(fn)=>{if(busy||!client)return;busy=true;update();try{await fn()}catch(e){status(e.message||'Anmeldung derzeit nicht möglich.')}finally{busy=false;update()}};
 const load=async()=>{capabilityCenterEnabled=false;productRegistryEnabled=false;nativeJarvisClient=null;workerClient=null;agentQueueClient=null;$('retry').hidden=true;status('Verfügbarkeit wird geprüft …');try{const r=await fetch(GATEWAY+'/account/config',{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(55000)});if(!r.ok)throw Error();const config=await r.json();client=makeClient(config);modelEnabled=config.model===true;capabilityCenterEnabled=config.capabilityCenter===true;productRegistryEnabled=config.productRegistry===true;if(config.workspace===true)workspaceClient=makeWorkspaceClient(config);if(config.files===true)filesClient=makeFilesClient(config);if(config.comms===true)commsClient=makeCommsClient(config);if(config.agentQueue===true)agentQueueClient=makeAgentQueueClient(config);if(config.agentQueue===true&&config.localWorker===true)workerClient=makeWorkerClient(config);if(config.agentQueue===true&&config.nativeJarvis===true)nativeJarvisClient=makeNativeUiClient(config);status('Bereit für bereits eingeladene Unternehmen.')}catch{$('retry').hidden=false;status('Kundenanmeldung noch nicht freigeschaltet. Die öffentliche Demo bleibt verfügbar.')}update()};
 const workspace=attachWorkspace({getSession:()=>session,getTenant:()=>$('tenant').value,getClient:()=>workspaceClient,lock});
 const files=attachFiles({getSession:()=>session,getTenant:()=>$('tenant').value,getClient:()=>filesClient,lock});
 const comms=attachComms({getSession:()=>session,getTenant:()=>$('tenant').value,getClient:()=>commsClient,lock});
 const jarvis=attachJarvis({getSession:()=>session,getTenant:()=>$('tenant').value,getClients:()=>({workspace:workspaceClient,files:filesClient,comms:commsClient}),lock});
 const modelChat=attachModelChat({getSession:()=>session,getTenant:()=>$('tenant').value,isEnabled:()=>modelEnabled,lock});
 const coordinator=attachCoordinator({getSession:()=>session,getTenant:()=>$('tenant').value,isEnabled:()=>modelEnabled,getFilesClient:()=>filesClient,lock});
 const capabilityCenter=attachCapabilityCenter({getSession:()=>session,getTenant:()=>$('tenant').value,isEnabled:()=>capabilityCenterEnabled,isRegistryEnabled:()=>productRegistryEnabled,lock});
 const agentQueue=attachAgentQueue({getSession:()=>session,getTenant:()=>$('tenant').value,getClient:()=>agentQueueClient,getWorkerClient:()=>workerClient,getNativeClient:()=>nativeJarvisClient,isModelEnabled:()=>modelEnabled,lock});
 const office=attachOffice({getSession:()=>session,getCapabilities:()=>({workspace:!!workspaceClient,files:!!filesClient,comms:!!commsClient,jarvis:true})});
 $('tenant').addEventListener('change',()=>{capabilityCenter.show();agentQueue.show();coordinator.show();modelChat.show();jarvis.clear();workspace.show();files.show();comms.show()});
 const show=memberships=>{
  jarvis.clear();
  $('tenant').replaceChildren();
  for(const [index,m] of memberships.entries()){const o=document.createElement('option');o.value=m.tenantId;o.textContent='Unternehmenszugang '+(index+1)+' · '+(m.role==='owner'?'Inhaber':'Mitglied');$('tenant').append(o)}
  $('login').hidden=true;$('dashboard').hidden=false;status('Unternehmensmitgliedschaft erfolgreich geprüft.');workspace.show();files.show();comms.show();document.querySelector('main').classList.add('customer-active');office.show();modelChat.show();coordinator.show();agentQueue.show();capabilityCenter.show();
 };
 const openVerification=()=>{
  $('request').hidden=true;$('verify').hidden=false;$('code').value='';$('code').focus();
  status('Verwenden Sie nur die E-Mail, die Sie selbst angefordert haben.');
 };
 $('retry').addEventListener('click',load);
 $('existing').addEventListener('click',()=>{
  if(!client||busy||!$('request').reportValidity())return;
  email=$('email').value.trim();openVerification();
 });
 $('request').addEventListener('submit',e=>{
  e.preventDefault();
  lock(async()=>{
   const ticket=generation;
   email=$('email').value.trim();
   status('Anmeldung wird angefordert …');
   await client.send(email);
   if(ticket===generation)openVerification();
  });
 });
 $('verify').addEventListener('submit',e=>{
  e.preventDefault();
  lock(async()=>{
   const ticket=generation;
   const input=$('code').value.trim();
   $('code').value='';
   verificationBody(email,input);
   let candidate=null;
   try{
    status('Zugang wird geprüft …');
    candidate=await client.verify(email,input);
    const deadline=Date.now()+candidate.expires*1000;
    if(ticket!==generation)throw Error();
    const rows=await client.me(candidate.token,candidate.userId);
    if(ticket!==generation||Date.now()>=deadline)throw Error();
    session=candidate;
    timer=setTimeout(()=>{clear();status('Sitzung abgelaufen. Bitte erneut anmelden.')},Math.max(0,deadline-Date.now()));
    show(rows);
   }catch{
    if(candidate)await client.logout(candidate.token).catch(()=>{});
    if(ticket!==generation)return;
    if(candidate)clear();
    status(candidate?'Unternehmenszugang nicht bestätigt. Bitte wenden Sie sich an die Administration.':'Anmeldung fehlgeschlagen. Prüfen Sie Ihre E-Mail und die Gültigkeit des Codes oder Links.');
   }
  });
 });
 $('reset').addEventListener('click',()=>{clear();status('Geben Sie Ihre freigeschaltete E-Mail ein.')});
 $('check').addEventListener('click',()=>lock(async()=>{
  const active=session;
  if(!active)return;
  try{
   const rows=await client.me(active.token,active.userId);
   if(session===active)show(rows);
  }catch{
   if(session!==active)return;
   clear();status('Unternehmenszugang nicht mehr bestätigt. Bitte erneut anmelden.');
   await client.logout(active.token).catch(()=>{});
  }
 }));
 $('logout').addEventListener('click',async()=>{const token=session?.token;if(!token)return;clear();const ticket=generation;try{await client.logout(token);if(ticket===generation)status('Abgemeldet.')}catch{if(ticket===generation)status('Lokale Sitzung beendet. Serverabmeldung nicht bestätigt.')}});
 window.addEventListener('pagehide',()=>{
  const token=session?.token;
  clear();
  if(token)void client.logout(token).catch(()=>{});
 });
 window.addEventListener('pageshow',event=>{
  if(event.persisted&&!session)status('Bitte melden Sie sich erneut an.');
 });
 load();
}
