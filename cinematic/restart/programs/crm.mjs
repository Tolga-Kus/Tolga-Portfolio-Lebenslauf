// V119 local CRM: validated records, no external actions.
import {calculate} from './program-logic.mjs';
import {toCsv} from './local-store.mjs';
export const STAGES=Object.freeze({lead:'Interessent',qualified:'Qualifiziert',proposal:'Angebot',won:'Gewonnen (manuell)',lost:'Verloren'});
const fail=()=>{throw Error('Ungültiger CRM-Datensatz.');};
const idOk=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/.test(s);
const exact=(v,k)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const txt=(v,n,required=true)=>typeof v==='string'&&v.length<=n&&(!required||!!v.trim())&&![...v].some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127);
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00Z'))&&new Date(v+'T00:00Z').toISOString().slice(0,10)===v;
const amount=v=>Number.isSafeInteger(v)&&v>=0&&v<=100000000;
export function validateRecord(v){
 const keys=['id','company','service','stage','netCents','costCents','followUp','note'];
 if(!exact(v,keys)||!idOk(v.id)||!txt(v.company,100)||!txt(v.service,150)||!Object.hasOwn(STAGES,v.stage)||!amount(v.netCents)||!amount(v.costCents)||!(v.followUp===''||day(v.followUp))||!txt(v.note,500,false))fail();
 return {...v,company:v.company.trim(),service:v.service.trim(),note:v.note.trim()};
}
export function validateList(rows){
 if(!Array.isArray(rows)||rows.length>300)fail();
 const seen=new Set();return rows.map(v=>{const r=validateRecord(v);if(seen.has(r.id))fail();seen.add(r.id);return r;});
}
export function upsert(rows,value,oldId=null){
 const a=validateList(rows),r=validateRecord(value);
 if(oldId!==null&&!a.some(x=>x.id===oldId)||a.some(x=>x.id===r.id&&x.id!==oldId))fail();
 return validateList(oldId===null?[...a,r]:a.map(x=>x.id===oldId?r:x));
}
export function quote(row){
 const r=validateRecord(row);
 return calculate('commerce.margin.analysis',{netRevenueCents:r.netCents,variableCostCents:r.costCents,fixedCostCents:0,units:1});
}

export function metrics(rows,asOf){
 if(!day(asOf))fail();
 const a=validateList(rows),open=a.filter(x=>!['won','lost'].includes(x.stage)),won=a.filter(x=>x.stage==='won');
 return {count:a.length,openCount:open.length,proposalCount:a.filter(x=>x.stage==='proposal').length,wonCount:won.length,openNetCents:open.reduce((n,x)=>n+x.netCents,0),wonNetCents:won.reduce((n,x)=>n+x.netCents,0),openContributionCents:open.reduce((n,x)=>n+x.netCents-x.costCents,0),dueCount:open.filter(x=>x.followUp!==''&&x.followUp<=asOf).length};
}
export function exportBackup(rows){return JSON.stringify({version:1,records:validateList(rows)},null,2);}
export function importBackup(s){
 if(typeof s!=='string'||s.length>500000)fail();
 const v=JSON.parse(s.replace(/^\ufeff/,''));if(!exact(v,['version','records'])||v.version!==1)fail();
 return validateList(v.records);
}
export const euro=n=>(n/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
export function offer(row){
 const r=validateRecord(row),q=quote(r);
 return ['MASCHINE OS – Unverbindlicher Angebotsentwurf','Vorgang: '+r.id,'Unternehmen: '+r.company,'Leistung: '+r.service,'Kalkulierter Nettopreis: '+euro(q.revenueCents),'','Leistungsumfang, Steuern, Zahlungsbedingungen, Gültigkeit und rechtliche Angaben vor Versand prüfen.','Kein verbindliches Angebot, keine Rechnung, keine Bestellung, keine automatische Übermittlung.'].join('\n');
}
export function demo(){return [{id:'CRM-001',company:'Musterlogistik A',service:'RampenControl Pilot',stage:'proposal',netCents:79000,costCents:25000,followUp:'2026-12-15',note:'Pilotumfang klären'},{id:'CRM-002',company:'Musterhandel B',service:'Landingpage',stage:'qualified',netCents:120000,costCents:40000,followUp:'2026-12-20',note:'Anforderungen prüfen'},{id:'CRM-003',company:'Musterbetrieb C',service:'Prozessanalyse',stage:'won',netCents:50000,costCents:15000,followUp:'',note:'Synthetischer Status, kein Umsatznachweis'}];}
export function pipelineCsv(rows){
 return toCsv(['ID','Unternehmen','Leistung','Phase','Netto EUR','Kosten EUR','Deckungsbeitrag EUR','Wiedervorlage','Notiz'],validateList(rows).map(r=>[r.id,r.company,r.service,STAGES[r.stage],(r.netCents/100).toFixed(2),(r.costCents/100).toFixed(2),((r.netCents-r.costCents)/100).toFixed(2),r.followUp,r.note]));
}
// MASCHINE OS draft handoff: follow-up drafts for open records due by asOf. No sending.
export function handoffPayload(rows,asOf){
 const a=validateList(rows);if(!a.length)throw Error('Noch keine Vorgänge im CRM.');
 const m=metrics(a,asOf),open=a.filter(x=>!['won','lost'].includes(x.stage));
 if(!open.length)throw Error('Keine offenen Vorgänge für Nachfass-Entwürfe.');
 return {goal:'Nachfass-Entwürfe für '+open.length+' offene CRM-Vorgänge vorbereiten (nur Entwurf, kein Versand).',input:{asOf,metrics:m,records:open.slice(0,40).map(r=>({id:r.id,company:r.company,service:r.service,stage:r.stage,netCents:r.netCents,followUp:r.followUp,due:r.followUp!==''&&r.followUp<=asOf}))}};
}

// A manually won CRM entry is not an order. This portable internal checklist
// binds exactly the normalized source snapshot and keeps authority denied.
export const KICKOFF_GATES=Object.freeze({
 scope:'Leistungsumfang und Abnahmekriterien separat abstimmen',
 access:'Zugänge, Datenrechte und Ansprechpartner separat klären',
 commercial:'Auftrag, Konditionen und Freigabe separat prüfen',
 delivery:'Starttermin und Übergabeweg separat abstimmen'
});
export function kickoffSource(row){
 const r=validateRecord(row);if(r.stage!=='won')throw Error('Nur manuell gewonnene Vorgänge können für eine Projektübergabe vorbereitet werden.');
 return JSON.stringify(Object.fromEntries(['id','company','service','stage','netCents','costCents','followUp','note'].map(k=>[k,r[k]])),null,2);
}
export async function kickoffDraft(row,reviewed=[]){
 const source=kickoffSource(row);
 if(!Array.isArray(reviewed)||reviewed.length>Object.keys(KICKOFF_GATES).length||new Set(reviewed).size!==reviewed.length||
  !reviewed.every(k=>typeof k==='string'&&Object.hasOwn(KICKOFF_GATES,k)))throw Error('Lokale Prüfmarkierungen ungültig.');
 const marked=new Set(reviewed);
 const bytes=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(source));
 return {schemaVersion:1,kind:'mos.customer.project_kickoff_draft',status:'DRAFT_ONLY',
  sourceRecordJson:source,sourceSha256:'sha256:'+Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join(''),
  readiness:Object.entries(KICKOFF_GATES).map(([id,label])=>({id,label,operatorReviewed:marked.has(id)})),
  allChecksMarked:marked.size===Object.keys(KICKOFF_GATES).length,
  authority:'none',executionAuthorized:false,effects:{orderCreated:false,invoiceCreated:false,paymentReceived:false,projectStarted:false,sent:false},
  notice:'Interner lokaler Übergabeentwurf. Der manuelle CRM-Status und Prüfmarkierungen sind kein Vertrags-, Umsatz- oder Auftragsnachweis. Keine Ausführung oder externe Wirkung.'};
}
