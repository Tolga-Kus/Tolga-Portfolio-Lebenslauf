// V96: customer-side native Jarvis draft exchange. No core secrets or direct provider access.
import {prepareNativeWebsite} from './native-website-handoff.mjs';
import {cinematicPresets} from '../programs/cinematic-scenes.mjs';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const fields=Object.freeze({
 topic:{label:'Leistung / Produkt',max:90},audience:{label:'Zielgruppe',max:120},
 problem:{label:'Problem',max:700},solution:{label:'Lösung',max:900},offer:{label:'Angebot',max:600},
 benefits:{label:'Drei bis fünf Vorteile (je eine Zeile)',list:true,min:3,max:5},
 steps:{label:'Zwei bis fünf Ablaufschritte (je eine Zeile)',list:true,min:2,max:5},
 pageGoal:{label:'Ziel der Webseite',options:{lead:'Kundenanfragen',booking:'Termine',waitlist:'Warteliste'}},
 businessType:{label:'Kundengruppe',options:{b2b:'Unternehmen',b2c:'Privatkunden'}}
});
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const textOk=(s,n)=>typeof s==='string'&&s.trim().length>0&&s.length<=n&&![...s].some(c=>c.charCodeAt(0)<32||c==='<'||c==='>');
const fail=()=>{throw Error('Jarvis-Antwort nicht bestätigt. Verlauf prüfen; nicht automatisch wiederholen.')};
export function validNativeInput(v){
 if(!object(v))return false;
 for(const [k,s] of Object.entries(v)){
  if(!Object.hasOwn(fields,k))return false;
  const f=fields[k];
  if(f.list){if(!Array.isArray(s)||s.length<f.min||s.length>f.max||!s.every(x=>textOk(x,180)))return false}
  else if(f.options){if(typeof s!=='string'||!Object.hasOwn(f.options,s))return false}
  else if(!textOk(s,f.max))return false;
 }
 return true;
}
function outcomeOk(v,t,o){
 if(!object(v)||v.tenantId!==t||v.orderId!==o||!uuid.test(v.approvalId||'')||!uuid.test(v.requestId||''))return false;
 if(v.status==='needs_input')return Array.isArray(v.questions)&&v.questions.length>0&&v.questions.length<=9&&new Set(v.questions.map(q=>q?.field)).size===v.questions.length&&v.questions.every(q=>object(q)&&Object.hasOwn(fields,q.field)&&textOk(q.text,500));
 return v.status==='draft_ready'&&v.reviewRequired===true&&v.productionReady===false&&v.payload?.payload_type==='landing_page_draft_v1'&&v.payload.draft_status==='DRAFT_ONLY'&&v.payload.offer_ref===null&&v.payload.claims_verified===false&&v.payload.legal?.order_on_page===false&&v.payload.legal?.imprint_url===null&&v.payload.legal?.privacy_url===null&&v.payload.legal?.withdrawal_url===null;
}
export function makeNativeUiClient(config,transport=fetch){
 if(config?.nativeJarvis!==true||config?.agentQueue!==true)throw Error('Nativer Jarvis nicht freigeschaltet.');
 const base='https://maschine-os-jarvis-api.onrender.com/account/native-jarvis/';
 async function call(token,tenant,order,action,input){
  if(typeof token!=='string'||!token||!uuid.test(tenant||'')||!uuid.test(order||'')||action==='exchange'&&!validNativeInput(input))fail();
  const body={tenantId:tenant,orderId:order,...(action==='exchange'?{approved:true,input}:{})};
  const r=await transport(base+action,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000)});
  if(!r.ok)fail();
  const v=await r.json();if(v?.tenantId!==tenant||v?.orderId!==order)fail();
  if(action==='exchange'){if(!outcomeOk(v.outcome,tenant,order))fail();return v.outcome}
  const a=v.exchanges;
  if(!Array.isArray(a)||a.length>12||a.some((x,i)=>!object(x)||!Number.isInteger(x.slot)||x.slot!==a.length-i||!validNativeInput(x.input)||!['needs_input','draft_ready','unconfirmed'].includes(x.status)||(x.status==='unconfirmed'?x.outcome!==null:!outcomeOk(x.outcome,tenant,order)||x.outcome.status!==x.status)))fail();
  return a;
 }
 return {history:(t,n,o)=>call(t,n,o,'history'),exchange:(t,n,o,i)=>call(t,n,o,'exchange',i)};
}
export function mountNativeOrder({row,client,session,tenant,item,current,lock}){
 const mk=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el};
 const panel=mk('section');panel.dataset.nativeJarvisOrder=item.id;
 const heading=mk('h4','JARVIS · Landingpage-Auftrag'),intro=mk('p','Echter MASCHINE-OS-Entwurf, sobald der native Server freigeschaltet ist. Nur Testdaten, keine Veröffentlichung oder kostenpflichtige Aktion.');
 const status=mk('p','Verlauf zunächst abrufen.'),log=mk('div'),form=mk('form'),controls={};
 status.setAttribute('role','status');
 const refresh=mk('button','Jarvis-Verlauf abrufen'),submit=mk('button','Angaben bestätigen und an Jarvis übergeben');
 refresh.type='button';refresh.className='secondary';submit.type='submit';submit.disabled=true;
 for(const [k,f] of Object.entries(fields)){
  const label=mk('label',f.label),el=mk(f.options?'select':'textarea');el.name=k;
  if(f.options){const blank=mk('option','Bitte auswählen');blank.value='';el.append(blank);for(const [v,t] of Object.entries(f.options)){const opt=mk('option',t);opt.value=v;el.append(opt)}}
  else{el.rows=f.list?4:2;el.maxLength=f.list?904:f.max}
  label.append(el);form.append(label);controls[k]=el;
 }
 form.append(submit);form.hidden=true;panel.append(heading,intro,refresh,status,log,form);row.append(panel);
 let busy=false,verified=false,terminal=false;
 const active=()=>current()&&panel.isConnected;
 const sync=()=>{refresh.disabled=busy;submit.disabled=busy||!verified||terminal;for(const e of Object.values(controls))e.disabled=busy||terminal};
 function fill(input){for(const [k,e] of Object.entries(controls))e.value=Array.isArray(input[k])?input[k].join('\n'):input[k]??''}
 function collect(){const v={};for(const [k,e] of Object.entries(controls)){const s=e.value.trim();if(s)v[k]=fields[k].list?s.split(/\r?\n/).map(x=>x.trim()).filter(Boolean):s}return v}
 function mountWebsiteExport(article,outcome){
  const area=mk('section'),title=mk('h5','Webseitenentwurf weiterbearbeiten'),note=mk('p','Nur lokaler Export. Im Webseiten-Builder importieren, Medien ergänzen und fachlich prüfen. Keine Veröffentlichung. Nur die vom Builder unterstützten Inhalte werden übernommen; Ablauf, FAQ und weitere Felder bleiben im Jarvis-Verlauf.');
  const brandLabel=mk('label','Markenname'),brand=mk('input');brand.type='text';brand.setAttribute('aria-label','Markenname');brand.maxLength=70;brand.placeholder='Ihr Firmenname';brandLabel.append(brand);
  const designLabel=mk('label','Layout'),design=mk('select');design.setAttribute('aria-label','Layout');
  for(const [id,label] of [['service','Unternehmensseite'],['product','Produktseite'],['funnel','Funnel'],...cinematicPresets.map(p=>['cinematic-'+p.id,p.label])]){
   const option=mk('option',label);option.value=id;design.append(option);
  }
  designLabel.append(design);
  const themeLabel=mk('label','Farbstil'),theme=mk('select');theme.setAttribute('aria-label','Farbstil');
  for(const [id,label] of [['midnight','Midnight'],['light','Light'],['forest','Forest']]){const opt=mk('option',label);opt.value=id;theme.append(opt)}
  themeLabel.append(theme);
  const feedback=mk('p');feedback.setAttribute('role','status');
  const previewButton=mk('button','Lokale Vorschau anzeigen');
  const preview=mk('iframe');preview.title='Lokale Vorschau des Landingpage-Entwurfs';preview.setAttribute('sandbox','');preview.loading='lazy';preview.referrerPolicy='no-referrer';preview.hidden=true;
  preview.style.cssText='width:100%;min-height:32rem;margin:14px 0;border:1px solid #39526d;border-radius:12px;background:#fff';
  const clearPreview=()=>{preview.hidden=true;preview.removeAttribute('srcdoc')};
  const invalidatePreview=()=>{if(preview.hidden)return;clearPreview();feedback.textContent='Angaben geändert. Vorschau erneut erstellen, um den aktuellen Entwurf zu sehen.'};
  brand.addEventListener('input',invalidatePreview);design.addEventListener('change',invalidatePreview);theme.addEventListener('change',invalidatePreview);
  const html=mk('button','HTML-Entwurf herunterladen'),project=mk('button','Builder-Projekt herunterladen');
  previewButton.type=html.type=project.type='button';
  const save=(kind)=>{if(!active()||!verified||busy)return;try{
   const prepared=prepareNativeWebsite(outcome,{tenantId:tenant,orderId:item.id,brand:brand.value,theme:theme.value,layout:design.value});
   if(kind==='preview'){
    preview.srcdoc=prepared.html;preview.hidden=false;
    feedback.textContent='Lokale, isolierte Vorschau geladen. Nicht veröffentlicht und nicht an externe Dienste übertragen.';
    return;
   }
   const isHtml=kind==='html',url=URL.createObjectURL(new Blob([isHtml?prepared.html:prepared.project],{type:isHtml?'text/html;charset=utf-8':'application/json;charset=utf-8'}));
   const link=mk('a');link.href=url;link.download=isHtml?'jarvis-webseitenentwurf.html':'jarvis-webseitenprojekt.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
   feedback.textContent='Lokale Datei erstellt. Nicht veröffentlicht.';
  }catch{clearPreview();feedback.textContent='Markenname und Textlängen prüfen. Der ursprüngliche Jarvis-Entwurf bleibt unverändert.'}};
  previewButton.onclick=()=>save('preview');html.onclick=()=>save('html');project.onclick=()=>save('project');
  const builder=mk('a','Webseiten-Builder öffnen');builder.href='../programs/website-builder.html';
  area.append(title,note,brandLabel,designLabel,themeLabel,previewButton,preview,html,project,feedback,builder);article.append(area);
 }
 function render(history){
  log.replaceChildren();const newest=history[0];terminal=item.status!=='draft'||history.length>=12||history.some(x=>x.status==='draft_ready'||x.status==='unconfirmed');
  for(const entry of [...history].reverse()){
   const article=mk('article');article.append(mk('strong','Austausch '+entry.slot),mk('p',entry.status==='unconfirmed'?'Antwort nicht bestätigt. Keine Wiederholung.':entry.status==='needs_input'?'Jarvis fragt nach:':'Entwurf zur fachlichen Abnahme'));
   if(entry.status==='needs_input')for(const q of entry.outcome.questions)article.append(mk('p',q.text));
   if(entry.status==='draft_ready'){const p=entry.outcome.payload;for(const [label,value] of [['Thema',p.topic_title],['Überschrift',p.hero?.headline],['Unterzeile',p.hero?.subheadline],['Problem',p.problem],['Lösung',p.solution],['Angebot',p.offer_text],['Vorteile',p.benefits],['Ablauf',p.how_it_works]])if(typeof value==='string'||Array.isArray(value)){article.append(mk('strong',label),mk('p',Array.isArray(value)?value.join(' · '):value))}article.append(mk('p','DRAFT_ONLY – keine geprüften Aussagen, kein Live-Angebot, nicht veröffentlicht.'));mountWebsiteExport(article,entry.outcome)}
   log.append(article);
  }
  if(newest)fill(newest.input);else fill({});
  form.hidden=terminal;status.textContent=history.length+' / 12 bestätigte oder angelegte Austausche. '+(terminal?'Keine weitere Ausführung möglich.':'Angaben ergänzen und ausdrücklich freigeben.');
 }
 async function load(){if(!active()||busy)return;busy=true;verified=false;sync();try{const history=await client.history(session.token,tenant,item.id);if(!active())return;render(history);verified=true}catch(e){if(active()){log.replaceChildren();form.hidden=true;status.textContent=e.message}}finally{if(active()){busy=false;sync()}}}
 refresh.onclick=()=>lock(load);
 form.onsubmit=e=>{e.preventDefault();if(!active()||busy||!verified||terminal)return;const input=collect();if(!validNativeInput(input)){status.textContent='Angaben prüfen: Listenlänge und Textgrenzen beachten.';return}if(!window.confirm('Diese konkreten Angaben einmalig für einen nativen Landingpage-Entwurf an MASCHINE OS übermitteln? Keine Veröffentlichung oder Zahlung.'))return;lock(async()=>{if(!active()||busy||!verified||terminal)return;busy=true;verified=false;sync();try{await client.exchange(session.token,tenant,item.id,input);if(!active())return;const history=await client.history(session.token,tenant,item.id);if(!active())return;render(history);verified=true}catch(e){if(active()){form.hidden=true;status.textContent=e.message}}finally{if(active()){busy=false;sync()}}})};
 sync();
}
