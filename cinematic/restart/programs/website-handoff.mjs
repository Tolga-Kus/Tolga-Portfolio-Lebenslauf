// MASCHINE OS draft handoff mappings for the two website programs (landing_page.draft.generate).
import {landingDraftInput,FUNNEL_LOCAL_NOTICE} from './mos-handoff.mjs';
import {SECTION_CATALOG} from './sections-studio.mjs';
import {validatePage} from './website-builder.mjs';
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
