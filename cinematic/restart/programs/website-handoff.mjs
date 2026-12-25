// MASCHINE OS draft handoff mappings for the two website programs (landing_page.draft.generate).
import {landingDraftInput,FUNNEL_LOCAL_NOTICE} from './mos-handoff.mjs';
import {SECTION_CATALOG} from './sections-studio.mjs';
import {validatePage,generatePage} from './website-builder.mjs';
import {offlinePreview} from './website-offer-factory.mjs';
const MAX_SECTIONS=60;
const str=(v,max)=>typeof v==='string'&&v.length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v);
const BRIEF_BOUNDS=Object.freeze({audience:120,problem:700,solution:900,offer:600});
function validateBriefing(value){
 if(value===undefined)return {};
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!Object.hasOwn(BRIEF_BOUNDS,k)&&k!=='benefits'))throw Error('Briefing ungültig.');
 const result={};
 for(const [key,max] of Object.entries(BRIEF_BOUNDS))if(Object.hasOwn(value,key)){
  if(!str(value[key],max))throw Error('Briefing ungültig.');
  const text=value[key].trim();if(text)result[key]=text;
 }
 if(Object.hasOwn(value,'benefits')){
  if(!Array.isArray(value.benefits)||value.benefits.length>5||!value.benefits.every(x=>str(x,180)))throw Error('Vorteile ungültig.');
  const items=value.benefits.map(x=>x.trim()).filter(Boolean);
  if(items.length>0&&items.length<3)throw Error('Bitte drei bis fünf Vorteile eingeben.');
  if(items.length)result.benefits=items;
 }
 return result;
}
// Persisted Sections-Studio project: known catalog IDs, bounded texts, hex colour.
export function validateSectionsProject(v){
 if(!v||typeof v!=='object'||Array.isArray(v)||v.version!==1||!/^#[0-9a-f]{6}$/i.test(v.color)||!Array.isArray(v.sections)||v.sections.length<1||v.sections.length>MAX_SECTIONS)throw Error('Projekt ungültig.');
 const ids=new Set(SECTION_CATALOG.map(s=>s.id)),briefing=validateBriefing(v.briefing);
 return {version:1,color:v.color,sections:v.sections.map(s=>{
  if(!s||typeof s!=='object'||!ids.has(s.id)||!str(s.key,80)||!['title','body','detail','cta'].every(k=>str(s[k],2000)))throw Error('Abschnitt ungültig.');
  return {id:s.id,key:s.key,title:s.title,body:s.body,detail:s.detail,cta:s.cta};
 }),...(Object.keys(briefing).length?{briefing}:{})};
}
export function sectionsHandoff(project){
 const p=validateSectionsProject(project),s=p.sections;
 return {goal:'Landingpage-Entwurf aus '+s.length+' Abschnitten des Abschnitt-Baukastens vorbereiten (nur Entwurf, keine Veröffentlichung).',input:{
  landingDraft:landingDraftInput({topic:s[0].title,...p.briefing,pageGoal:'lead'}),
  structure:s.map(x=>({section:x.id,title:x.title.slice(0,180),cta:x.cta.slice(0,80)})),accentColor:p.color}};
}
export function websiteBuilderHandoff(page){
 if(!page||typeof page!=='object')throw Error('Bitte zuerst den HTML-Entwurf erzeugen.');
 if(page.layout==='funnel')throw Error(FUNNEL_LOCAL_NOTICE);
 return {goal:'Landingpage-Entwurf für „'+String(page.brand).slice(0,80)+'“ aus dem Webseiten-Builder vorbereiten (nur Entwurf, keine Veröffentlichung).',input:{
  landingDraft:landingDraftInput({topic:page.headline||page.brand,audience:page.audience,problem:page.problem,solution:page.solution,offer:page.offer,benefits:page.benefits,pageGoal:'lead'}),
  design:{brand:String(page.brand).slice(0,120),theme:page.theme,layout:page.layout,cta:String(page.cta).slice(0,120)}}};
}


// Local DATA-ONLY projection for a separately reviewed future native funnel preview.
// This is not a V2 handoff, request, approval, signature, job or transport envelope.
const funnelText=(v,n)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=n&&!/[<>\x00-\x1f\x7f]/.test(v)&&!/(?:https?:\/\/|[\w.+%-]+@[\w.-]+\.[a-z]{2,})/i.test(v);
export function websiteFunnelPreviewInput(page,minorsInvolved){
 const p=validatePage(page);
 if(p.layout!=='funnel'||typeof minorsInvolved!=='boolean')throw Error('Funnel-Layout und Zielgruppenangabe zu Minderjährigen ausdrücklich prüfen.');
 const mentionsMinors=/(?<![\p{L}])(?:kinder\p{L}*|jugendlich\p{L}*|kids?|teenager|teens?|schüler\p{L}*|minderjährig\p{L}*|unter\s+1[4-8])(?![\p{L}])/iu;
 if(!minorsInvolved&&mentionsMinors.test(p.headline+' '+p.audience))throw Error('Die Zielgruppenangabe verweist auf Minderjährige. Diese Angabe vor dem Export bestätigen.');
 const steps=[{stage:'problem',title:'Ausgangslage',note:p.problem},{stage:'solution',title:'Lösung',note:p.solution},{stage:'benefits',title:'Nutzen',note:p.benefits.join('; ')},{stage:'offer',title:'Angebot',note:p.offer}];
 if(!funnelText(p.headline,90)||!funnelText(p.audience,120)||!funnelText(p.cta,100)||!steps.every(s=>funnelText(s.title,120)&&funnelText(s.note,300))||
    (p.offer+' CTA „'+p.cta+'“ – nur Vorschau, keine Kontaktaufnahme.').length>300)throw Error('Funnel-Briefing prüfen: Zielgruppe, Überschrift bis 90, Schritttexte bis 300 Zeichen inklusive CTA; keine Kontaktdaten oder Links. Nichts wird gekürzt.');
 return {schemaVersion:1,kind:'mos.customer.funnel.preview_input',protocol:'customer_funnel_preview_v1',capabilityId:'funnel.draft.generate',mode:'draft_only',effect:'none',authority:'none',executionAuthorized:false,
  input:{topic:p.headline,audience:p.audience,minorsInvolved,cta:p.cta,steps},
  notice:'Nur lokale Briefing-Daten. Keine native Verbindung aktiv, keine Freigabe, kein Versand und keine Veröffentlichung.'};
}

// A QR-origin page remains the exact reviewed HTML source. The target group is
// separately supplied for this local projection and never mutates that page.
const qrHash=v=>typeof v==='string'&&/^sha256:[a-f0-9]{64}$/.test(v);
const qrContact=v=>/[^\s@]+@[^\s@]+\.[^\s@]+|https?:\/\/|www\.|(?:\+?\d[\s().\/-]*){7,}/i.test(v);
export function qrFunnelPreviewInput(origin,page,audience,minorsInvolved,reviewed){
 const p=validatePage(page);
 if(!origin||!qrHash(origin.sourceSha256)||!qrHash(origin.ideaSha256)||!qrHash(origin.integritySha256)||JSON.stringify(origin.page)!==JSON.stringify(p)||p.audience||
    reviewed!==true||!funnelText(audience,120)||qrContact(audience))throw Error('QR-Zielgruppe als nicht personenbezogene Gruppe eintragen und die Entwurfsversion ausdrücklich prüfen.');
 return websiteFunnelPreviewInput({...p,audience},minorsInvolved);
}
async function receiptSha(raw){return 'sha256:'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),x=>x.toString(16).padStart(2,'0')).join('');}
export async function createQrFunnelReviewReceipt(raw,page,audience,minorsInvolved,reviewed){
 const {readTouchpointWebsite}=await import('./touchpoint-review.mjs');
 const origin=await readTouchpointWebsite(raw),nativeInput=qrFunnelPreviewInput(origin,page,audience,minorsInvolved,reviewed);
 const body={schema:'mos-qr-funnel-review-v1',status:'local_review_draft',review_acknowledged:true,source_project_sha256:origin.sourceSha256,source_transfer_sha256:origin.integritySha256,source_idea_sha256:origin.ideaSha256,
  native_preview_input:nativeInput,native_preview_input_sha256:await receiptSha(JSON.stringify(nativeInput)),external_effect:false,publish_authorized:false,execution_authorized:false,
  notice:'Lokaler Prüfbeleg, keine Signatur oder Freigabe. Original-QR-Webseitenübergabe und separat unverändertes Vorschau-Briefing aufbewahren. Keine Zieladresse, kein Serverauftrag, kein Versand.'};
 return {...body,integrity_sha256:await receiptSha(JSON.stringify(body))};
}

// Shared by the actual editor and the offline dossier, so the exact HTML source
// can be regenerated independently instead of trusting arbitrary iframe markup.
export function generateQrBoundWebsite(page,origin){
 const p=validatePage(page);
 if(!origin||JSON.stringify(origin.page)!==JSON.stringify(p)||!qrHash(origin.sourceSha256)||!qrHash(origin.integritySha256))throw Error('QR-Quellversion passt nicht.');
 return generatePage(p,null).replace('</head>','<meta name="mos-qr-source-sha256" content="'+origin.sourceSha256+'"><meta name="mos-qr-transfer-sha256" content="'+origin.integritySha256+'"></head>');
}
const dossierEsc=v=>String(v).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
export async function createQrFunnelDossier(raw,page,audience,minorsInvolved,reviewed,expectedHtml){
 const {readTouchpointWebsite}=await import('./touchpoint-review.mjs');
 const origin=await readTouchpointWebsite(raw),receipt=await createQrFunnelReviewReceipt(raw,page,audience,minorsInvolved,reviewed);
 const sourceHtml=generateQrBoundWebsite(page,origin);
 if(typeof expectedHtml!=='string'||expectedHtml!==sourceHtml)throw Error('Aktuelle HTML-Quellversion passt nicht.');
 const {idea}=JSON.parse(raw),native=receipt.native_preview_input.input,preview=offlinePreview(sourceHtml),sourceHash=await receiptSha(sourceHtml),previewHash=await receiptSha(preview);
 const e=dossierEsc,steps=native.steps.map((step,i)=>'<article><p class="number">0'+(i+1)+'</p><h3>'+e(step.title)+'</h3><p>'+e(step.note)+'</p></article>').join('');
 const checks=['Ausgangslage und tatsächlichen Bedarf bestätigen.','Zielgruppe und Darstellung auf Mobilgeräten gemeinsam prüfen.','Zielseite und Kontaktweg separat festlegen; Datenschutz und gegebenenfalls Einwilligungen klären.','Messgröße, Zeitraum und Abnahme vereinbaren; Umfang und Preis separat abstimmen.'];
 const html='<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'none\'; style-src \'unsafe-inline\'; img-src data:; frame-src about:; connect-src \'none\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'"><title>QR-Kundenkonzept | '+e(page.brand)+'</title><style>'+
 ':root{font:16px/1.5 system-ui,sans-serif;color:#142d34;background:#edf3f1;--teal:#165d5d;--line:#c0d0cf}*{box-sizing:border-box}body{margin:0}main{width:100%;max-width:980px;margin:auto;padding:clamp(12px,4vw,36px);min-width:0}h1,h2,h3,p,label,span{overflow-wrap:anywhere}header{background:#102d32;color:#fff;padding:clamp(18px,4vw,32px);border-radius:16px}header h1{font-size:clamp(28px,5vw,47px);line-height:1.08;letter-spacing:-.03em;margin:8px 0}.kicker{color:#9fe2d7;font-weight:650;font-size:.8rem;letter-spacing:.09em;text-transform:uppercase}.panel,article{background:white;border:1px solid var(--line);border-radius:12px;padding:clamp(13px,3vw,20px);min-width:0}section{margin-top:16px;min-width:0}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.number{font-size:.77rem;font-weight:750;color:var(--teal);margin:0}h2,h3{line-height:1.2;margin:5px 0 8px}article p{margin:5px 0}.status{border-left:4px solid #d5ab73;background:#fff2df;padding:10px;color:#604016}.label{display:flex;align-items:flex-start;gap:8px;margin:6px 0;cursor:pointer}.label input{flex:none;accent-color:#165d5d;margin-top:5px}input:focus-visible{outline:2px solid #19766e}iframe{display:block;width:100%;height:clamp(480px,76vh,760px);border:1px solid #b2c5c2;border-radius:8px;background:white}.hash{font-size:.75rem;overflow-wrap:anywhere;margin:3px 0}footer{margin-top:15px;border-top:1px solid var(--line);padding-top:8px;color:#466167}@media(max-width:520px){.grid{grid-template-columns:1fr}iframe{height:64vh;min-height:440px}}@media print{:root{background:white;color:#142d34;font-size:10pt;line-height:1.25}main{padding:0;max-width:none}header{background:white;color:#142d34;border-top:3px solid #165d5d;padding:4px 0;border-radius:0}header .kicker{color:#165d5d;font-size:8pt}header h1{font-size:22pt;line-height:1.1;margin:4px 0}header p{margin:3px 0}h2{font-size:13pt;margin:3px 0 5px}h3{font-size:11pt;margin:2px 0 3px}p{margin:3px 0}section{margin-top:7px}.panel,article{padding:6px;border-radius:4px}article{break-inside:avoid}article p{margin:2px 0}.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}.check-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px 10px}.label{margin:1px 0;gap:5px;break-inside:avoid}.label input{margin-top:2px}.screen-preview{display:none!important}.hash{font-size:8pt;line-height:1.25;margin:1px 0}.status{background:white;padding:5px;margin:5px 0}footer{margin-top:7px;padding-top:5px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2px 10px;color:#29474b}footer p:last-child{grid-column:1/-1;font-size:8.5pt;margin:3px 0;break-inside:avoid}@page{size:A4;margin:12mm}}'+
 '</style></head><body><main><header><p class="kicker">MASCHINE OS / Unveröffentlichte Konzeptstudie</p><h1>'+e(page.brand)+' · '+e(idea.title)+'</h1><p>'+e(idea.category)+' · '+e(idea.format)+'</p><p><strong>'+e(page.headline)+'</strong></p><p>Vorgesehene Zielgruppe: '+e(native.audience)+'. '+(native.minorsInvolved?'Minderjährige einbezogen – zusätzliche Prüfung erforderlich.':'Minderjährige laut lokaler Angabe nicht einbezogen.')+'</p></header>'+
 '<p class="status">Vorläufiger Gesprächsentwurf, kein verbindliches Angebot. Ausgangslage noch prüfen. Kein Scan, keine Zieladresse, Kontakt-, Buchungs-, Tracking- oder Zahlungsfunktion; kein Versand oder Veröffentlichung.</p>'+
 '<section><h2>Vorgesehener Kundenweg</h2><div class="grid">'+steps+'</div><p><strong>Messgröße zur Abstimmung:</strong> '+e(idea.measure)+'. Keine tatsächlichen Ergebnisse gemessen.</p></section>'+
 '<section class="panel"><h2>Gemeinsam abnehmen</h2><div class="check-grid">'+checks.map(x=>'<label class="label"><input type="checkbox"><span>'+e(x)+'</span></label>').join('')+'</div><p>Markierungen bleiben ausschließlich in dieser Ansicht; kein Nachweis einer Freigabe. Preis und Leistungsumfang nach Abstimmung.</p></section>'+
 '<section class="panel screen-preview"><h2>Interaktiver 4-Schritt-Entwurf</h2><p>Öffnen Sie im Rahmen die nächste Stufe. Die unveränderte HTML-Quelle wurde für lokale, sichere Rahmennavigation angepasst. Beim Drucken erscheint die kompakte Gesprächsübersicht.</p><iframe title="Vierstufige QR-Konzeptvorschau" sandbox="" referrerpolicy="no-referrer" srcdoc="'+e(preview)+'"></iframe></section>'+
 '<footer><p class="hash">QR-Projekt: '+receipt.source_project_sha256+'</p><p class="hash">QR-Übergabe: '+receipt.source_transfer_sha256+'</p><p class="hash">Geprüftes Briefing: '+receipt.native_preview_input_sha256+'</p><p class="hash">Lokaler Prüfbeleg: '+receipt.integrity_sha256+'</p><p class="hash">HTML-Quellversion: '+sourceHash+'</p><p class="hash">Offline-Vorschauversion: '+previewHash+'</p><p>Lokale Prüfsummen, keine Signatur oder Ausführungsberechtigung. Originaldateien aufbewahren. Nicht automatisch weiterleiten.</p></footer></main></body></html>';
 return {html,sourceHtmlSha256:sourceHash,previewSha256:previewHash,reviewReceipt:receipt,external_effect:false,publish_authorized:false,execution_authorized:false};
}
