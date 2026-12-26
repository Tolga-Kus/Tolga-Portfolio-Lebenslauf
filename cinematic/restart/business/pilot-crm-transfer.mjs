// Local pilot-to-CRM opportunity handoff. No free text, personal data, price,
// externally actionable authority, native jobs or auto-save in this receipt.
import {createRoiBriefing,parseRoiBriefing,calculateRoi,formatRoiBriefing} from './roi.mjs';
export const PILOT_CRM_KEY='mos.pilot.crm.v1';
export const PILOT_CRM_SECTORS=Object.freeze({industrie:'Industrie & Logistik',handel:'Handel & Online-Shops',dienstleistung:'Dienstleister & Verwaltung',handwerk:'Handwerk & Bau',agenturen:'Agenturen & Marketing',software:'Softwareteams & IT'});
export const PILOT_CRM_PROJECTS=Object.freeze({logistik:'Logistik & Warenfluss',office:'Büro & E-Mail',sales:'Vertrieb & Akquise',shop:'E-Commerce',social:'Social Media',web:'Webseiten & Funnel',dev:'KI-Coding',automation:'Workflow-Automatisierung',production:'Medienproduktion',control:'Unternehmenssteuerung'});
const nonce=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const numberOrNull=(n,max,digits)=>n===null||typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=max&&/^\d+(?:\.\d+)?$/.test(String(n))&&Number.isSafeInteger(Math.round(n*10**digits))&&(String(n).split('.')[1]?.length||0)<=digits;
const fail=()=>{throw Error('Pilotdaten ungültig oder nicht für eine lokale Übergabe geeignet.');};
const digest=async text=>'sha256:'+Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');
export function pilotCrmProjection(v){
 if(!exact(v,['sector','project','volume','before','roi'])||typeof v.sector!=='string'||typeof v.project!=='string'||!Object.hasOwn(PILOT_CRM_SECTORS,v.sector)||!Object.hasOwn(PILOT_CRM_PROJECTS,v.project)||!numberOrNull(v.volume,10000000,0)||!numberOrNull(v.before,1440,1))fail();
 let roi=null;
 if(v.roi!==null){
  roi=parseRoiBriefing(JSON.stringify(v.roi));
  if(!roi||v.volume!==roi.input.volume||v.before!==roi.input.before||!numberOrNull(roi.input.after,1440,1)||!numberOrNull(roi.input.rate,10000,2)||!numberOrNull(roi.input.monthly,100000000,2)||!numberOrNull(roi.input.setup,100000000,2))fail();
  roi=createRoiBriefing(roi.input);
 }
 return {sector:v.sector,project:v.project,volume:v.volume,before:v.before,roi};
}
export async function makePilotCrmReceipt(v,id,createdAt){
 if(typeof id!=='string'||!nonce.test(id)||!Number.isSafeInteger(createdAt)||createdAt<0)fail();
 const source=pilotCrmProjection(v),sourceSha256=await digest(JSON.stringify(source,null,2));
 const body={schema:'mos.pilot.crm.v1',id,createdAt,source,sourceSha256,authority:'none',effect:'none',executionAuthorized:false};
 return {...body,integrity:await digest(JSON.stringify(body))};
}
async function verifyReceipt(receipt,now){
 if(!receipt||typeof receipt!=='object'||Array.isArray(receipt)||!Number.isSafeInteger(now)||now<receipt.createdAt||now-receipt.createdAt>120000)fail();
 const verified=await makePilotCrmReceipt(receipt.source,receipt.id,receipt.createdAt);
 if(JSON.stringify(verified)!==JSON.stringify(receipt))fail();
 return verified;
}
export async function takePilotCrmReceipt(storage,id,now=Date.now()){
 try{
  if(typeof id!=='string'||!nonce.test(id))return null;
  const raw=storage.getItem(PILOT_CRM_KEY);
  if(typeof raw!=='string'||raw.length>4096)return null;
  const receipt=JSON.parse(raw);
  if(receipt?.id!==id)return null;
  // Consume in this same tab before asynchronous validation; never replay.
  storage.removeItem(PILOT_CRM_KEY);
  if(storage.getItem(PILOT_CRM_KEY)!==null)return null;
  return await verifyReceipt(receipt,now);
 }catch{return null;}
}
const fmt=n=>n.toLocaleString('de-DE',{maximumFractionDigits:1});
const money=n=>n.toLocaleString('de-DE',{style:'currency',currency:'EUR'});
export async function pilotCrmPreview(receipt,now=Date.now()){
 const {source:s,sourceSha256}=await verifyReceipt(receipt,now);
 return ['Branche: '+PILOT_CRM_SECTORS[s.sector],'Projektbereich: '+PILOT_CRM_PROJECTS[s.project],
  'Vorgänge/Monat: '+(s.volume===null?'Noch zu messen':fmt(s.volume)),
  'Heutige Minuten/Vorgang: '+(s.before===null?'Noch zu messen':fmt(s.before)),
  s.roi?formatRoiBriefing(s.roi):'Keine Modellrechnung aus dem Pilot übernommen.',
  'Quellversion der übertragenen strukturierten Angaben: '+sourceSha256+' (lokale Prüfsumme, kein Freigabe- oder Authentizitätsnachweis)',
  'Nur diese Auswahl und Zahlen werden übertragen. Problem-/Zieltexte, Unternehmen, Ansprechpartner, Verkaufspreis und CRM-Kostenfelder bleiben leer; ROI-Kosten sind lediglich Modellannahmen. Kein Preisangebot, kein Projektauftrag, keine automatische Speicherung.'].join('\n');
}
export async function pilotCrmDraft(receipt,now=Date.now()){
 const v=await verifyReceipt(receipt,now),s=v.source;
 const calc=s.roi?calculateRoi(s.roi.input):null;
 const note=['Pilotentwurf · '+PILOT_CRM_SECTORS[s.sector],s.volume===null?'Menge noch zu messen':fmt(s.volume)+' Vorgänge/Monat',s.before===null?'Zeit noch zu messen':fmt(s.before)+' Min./Vorgang',
  calc?'Modell: '+fmt(calc.hours)+' Std./Monat, '+money(calc.net)+'/Monat rechnerischer Zeitwert, keine garantierte Einsparung oder Preisangabe.':'Keine ROI-Modellrechnung.',
  'Teilquellversion '+v.sourceSha256].join(' · ');
 if(note.length>500)fail();
 return {id:'P-'+v.id,company:'',service:PILOT_CRM_PROJECTS[s.project],stage:'lead',netCents:'',costCents:'',followUp:'',note};
}
