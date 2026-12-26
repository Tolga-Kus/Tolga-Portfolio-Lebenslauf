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

// Printable internal handover: revalidate the exact source and all denied-effect
// fields before rendering. Markings are self-reported, never external proof.
const escapeHtml=v=>String(v).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
const KICKOFF_NEXT=Object.freeze({
 scope:'Leistungsbeschreibung, überprüfbare Abnahmekriterien und offene Fragen schriftlich abstimmen.',
 access:'Nur benötigte Zugänge, berechtigte Ansprechpartner und erlaubte Testdaten klären.',
 commercial:'Separaten Auftrag, Preis, laufende Kosten und erforderliche Freigaben vor jeder Verpflichtung prüfen.',
 delivery:'Vorschlag für Starttermin, Pilotumfang, Übergabeweg und Verantwortliche abstimmen.'
});
export async function kickoffReportHtml(packet){
 if(!packet||typeof packet!=='object'||Array.isArray(packet)||typeof packet.sourceRecordJson!=='string'||packet.sourceRecordJson.length>4000||
  !Array.isArray(packet.readiness)||packet.readiness.length!==Object.keys(KICKOFF_GATES).length||
  !packet.readiness.every(g=>g&&typeof g==='object'&&typeof g.operatorReviewed==='boolean'))throw Error('Ungültiger Übergabeentwurf.');
 const row=validateRecord(JSON.parse(packet.sourceRecordJson));
 const verified=await kickoffDraft(row,packet.readiness.filter(g=>g.operatorReviewed).map(g=>g.id));
 if(JSON.stringify(packet)!==JSON.stringify(verified))throw Error('Übergabeentwurf verändert oder nicht exakt bestätigt.');
 const checked=verified.readiness.filter(g=>g.operatorReviewed).length;
 const gates=verified.readiness.map(g=>'<li><h3>'+escapeHtml(g.label)+'</h3><span class="status '+(g.operatorReviewed?'reviewed">Als geprüft markiert':'open">Offen')+'</span><p>'+escapeHtml(KICKOFF_NEXT[g.id])+'</p></li>').join('');
 const numbers=[['Kalkulierter Nettopreis',row.netCents],['Kalkulierte variable Kosten',row.costCents],['Kalkulierter Deckungsbeitrag',row.netCents-row.costCents]].map(([k,v])=>'<div><dt>'+escapeHtml(k)+'</dt><dd>'+escapeHtml(euro(v))+'</dd></div>').join('');
 return '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'; connect-src \'none\'"><title>Interner Projektübergabeentwurf – '+escapeHtml(row.id)+'</title><style>'+
 ':root{font:16px/1.5 system-ui,sans-serif;color:#14243a;background:#eef3f8}*{box-sizing:border-box}body{margin:0}main{max-width:850px;margin:24px auto;padding:clamp(16px,5vw,36px);background:#fff;border:1px solid #aebccd}h1{font-size:clamp(25px,4vw,36px);line-height:1.2}h2{font-size:22px;border-bottom:1px solid #b1c3d6;padding-bottom:5px;margin:22px 0 12px}h3{font-size:17px;margin:0 0 8px}p,dd{overflow-wrap:anywhere}dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:12px}dl div{padding:10px;border:1px solid #bcc9d7}dt{font-weight:600}dd{margin:8px 0 0}ol{padding-left:24px}li{padding:8px 0;border-bottom:1px solid #d5dee7;break-inside:avoid}li p{margin:8px 0}.status{display:inline-block;border:1px solid #527185;border-radius:6px;padding:3px 8px;font-weight:600}.open{color:#7a2c00;border-color:#ad5b2a}.reviewed{color:#164d36;border-color:#598a70}.warning{padding:12px;border:2px solid #985634;background:#fff2e4;color:#542a12;font-weight:600}.source{font-size:12px;overflow-wrap:anywhere}footer{border-top:1px solid #9eb2c7;margin-top:24px;padding-top:12px}@media print{:root{background:white;color:black}main{margin:0;max-width:none;padding:0;border:0}h2{break-after:avoid}.warning{background:white}a{color:inherit}@page{size:A4;margin:16mm}}'+
 '</style></head><body><main><header><p>MASCHINE OS · Interne Vorbereitung · Nur Entwurf</p><h1>Projektübergabe – '+escapeHtml(row.company)+'</h1><p class="warning">'+(verified.allChecksMarked?'Alle Punkte lokal markiert – kein Freigabenachweis.':'Unvollständige lokale Prüfung – offene Punkte vor Projektbeginn separat klären.')+' '+checked+' von 4 Prüfmarkierungen.</p><p>Kein Auftrag, kein Vertrag und kein Umsatznachweis. Keine Rechnung, keine Zahlung, kein Projektstart. Nichts wurde gesendet.</p></header>'+
 '<section><h2>Vorgang und Leistungsumfang</h2><dl><div><dt>Vorgangs-ID</dt><dd>'+escapeHtml(row.id)+'</dd></div><div><dt>Unternehmen (Beispieldaten)</dt><dd>'+escapeHtml(row.company)+'</dd></div><div><dt>Leistung laut CRM</dt><dd>'+escapeHtml(row.service)+'</dd></div><div><dt>CRM-Status</dt><dd>Gewonnen (manuell; kein Auftragsnachweis)</dd></div></dl><p><strong>Notiz:</strong> '+escapeHtml(row.note||'Keine Notiz erfasst.')+'</p><p>Leistungsumfang und Abnahmekriterien sind noch separat festzulegen.</p></section>'+
 '<section><h2>Kaufmännische Annahmen (intern)</h2><dl>'+numbers+'</dl><p>Alle Werte sind ausschließlich aus dem aktuellen CRM-Snapshot kalkuliert. Kein bestätigter Umsatz, Gewinn, Zahlungseingang oder verbindlicher Preis.</p></section>'+
 '<section><h2>Vier Vorbereitungsschritte</h2><p>Die Markierungen geben ausschließlich den lokalen Prüfstand des Bearbeiters wieder. Auch als geprüft markierte Punkte benötigen gegebenenfalls separate fachliche oder rechtliche Freigaben.</p><ol>'+gates+'</ol></section>'+
 '<section><h2>Nächster sinnvoller Schritt</h2><p>'+escapeHtml(verified.allChecksMarked?'Die Prüfmarkierungen gemeinsam abgleichen, einen konkreten Leistungsumfang festhalten und notwendige separate Entscheidungen einholen. Kein automatischer Start.':'Zuerst die offenen Punkte abstimmen und dokumentieren; danach den aktuellen Stand erneut prüfen. Keine Verpflichtung eingehen.')+'</p></section>'+
 '<footer><p class="source"><strong>Quellversion (lokaler SHA-256):</strong> '+escapeHtml(verified.sourceSha256)+'</p><p class="source">Der Hash bindet nur den normalisierten lokalen CRM-Snapshot; kein Nachweis einer Unterschrift, Freigabe, echten Kundenbestellung oder externen Ausführung. Intern aufbewahren. Nicht automatisch weiterleiten.</p></footer></main></body></html>';
}

// Reviewed one-page offer draft for an exact open CRM case. Internal costs and
// notes remain in the version fingerprint only, never in the printable material.
export function offerSource(row){
 const r=validateRecord(row);
 if(!['qualified','proposal'].includes(r.stage))throw Error('Druckangebot nur für qualifizierte offene Vorgänge oder Angebotsentwürfe.');
 return JSON.stringify(Object.fromEntries(['id','company','service','stage','netCents','costCents','followUp','note'].map(k=>[k,r[k]])),null,2);
}
function validatedScope(scope){
 if(typeof scope!=='string'||scope.length>300||scope.split('\n').length>3||scope.split('\n').some(line=>line.length>150)||/[\x00-\x09\x0b-\x1f\x7f]/.test(scope))throw Error('Leistungsumfang prüfen: maximal drei kurze Zeilen, keine Steuerzeichen.');
 return scope.trim();
}
export async function reviewOfferDraft(row,scope,reviewed,sourceSnapshot){
 const r=validateRecord(row),source=offerSource(r),text=validatedScope(scope);
 if(reviewed!==true||sourceSnapshot!==source)throw Error('Aktuellen Angebotsentwurf zuerst lokal prüfen.');
 const bytes=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(source));
 const sourceSha256='sha256:'+Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
 const body={schemaVersion:1,kind:'mos.customer.printable_offer_draft',status:'DRAFT_ONLY',sourceSha256,
  id:r.id,company:r.company,service:r.service,netCents:r.netCents,scope:text,reviewed:true,
  priceConfirmed:false,authority:'none',executionAuthorized:false,effects:{sent:false,contractCreated:false,invoiceCreated:false,orderCreated:false,paymentReceived:false}};
 const reviewBytes=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(body)));
 return {...body,reviewSha256:'sha256:'+Array.from(new Uint8Array(reviewBytes),b=>b.toString(16).padStart(2,'0')).join('')};
}
export async function printOfferHtml(row,packet,sourceSnapshot){
 if(!packet||typeof packet!=='object'||Array.isArray(packet))throw Error('Angebotsentwurf fehlt.');
 const verified=await reviewOfferDraft(row,packet.scope,packet.reviewed,sourceSnapshot);
 if(JSON.stringify(packet)!==JSON.stringify(verified))throw Error('Angebotsentwurf wurde verändert.');
 const scope=verified.scope?'<p>Vom Bearbeiter eingetragene Beschreibung; noch abzustimmen:</p><ul>'+verified.scope.split('\n').filter(line=>line.trim()).map(line=>'<li>'+escapeHtml(line.trim())+'</li>').join('')+'</ul>':'<p>Leistungsumfang noch abzustimmen.</p>';
 return '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'; connect-src \'none\'"><title>Unverbindlicher Angebotsentwurf – '+escapeHtml(verified.id)+'</title><style>'+
 ':root{font:16px/1.5 system-ui,sans-serif;color:#14243a;background:#edf2f7}*{box-sizing:border-box}body{margin:0}main{max-width:760px;margin:20px auto;background:#fff;padding:clamp(16px,5vw,36px);border:1px solid #b1c2d5}header{border-top:5px solid #186f73;padding-top:12px}h1{font-size:clamp(25px,4vw,36px);line-height:1.13;margin:6px 0 12px}h2{font-size:21px;margin:20px 0 6px}p,dd,li{overflow-wrap:anywhere;margin:6px 0}dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:10px}dl div{border:1px solid #c0cfd9;padding:10px}dt{font-weight:600}dd{margin:5px 0 0}.price{border:2px solid #186f73;background:#e8f4f3;padding:12px;margin:16px 0}.amount{font-size:1.9rem;font-weight:650;color:#144a4b;font-variant-numeric:tabular-nums}.warning{border-left:4px solid #a85824;background:#fff1df;padding:10px;color:#653516}footer{border-top:1px solid #b1c2d5;margin-top:18px;padding-top:8px;font-size:12px}.source{overflow-wrap:anywhere}@media print{:root{background:white;color:black;font-size:10.5pt;line-height:1.35}main{margin:0;max-width:none;padding:0;border:0}h1{font-size:24pt}h2{font-size:14pt;margin:12px 0 4px}p,li{margin:4px 0}.price{background:white;padding:8px}.warning{background:white}header,section,footer{break-inside:avoid}@page{size:A4;margin:14mm}}'+
 '</style></head><body><main><header><p>MASCHINE OS · Interner Entwurf · Nicht versenden</p><h1>Unverbindlicher Angebotsentwurf</h1><p>Für '+escapeHtml(verified.company)+' · Vorgang '+escapeHtml(verified.id)+'</p><p class="warning">Lokale Textprüfung abgeschlossen – kein Angebot freigegeben. Kein Vertrag und keine Beauftragung.</p></header>'+
 '<section><h2>Vorgesehene Leistung</h2><p><strong>'+escapeHtml(verified.service)+'</strong></p>'+scope+'<p>Konkrete Leistungen, Abnahmekriterien, Termine und Voraussetzungen vor externer Verwendung separat festlegen.</p></section>'+
 '<section class="price"><h2>Kalkulierter Nettopreis</h2><div class="amount">'+escapeHtml(euro(verified.netCents))+'</div><p>Preis noch nicht bestätigt. Steuern, Zahlungsbedingungen, Gültigkeit und vollständige Anbieter-/Empfängerangaben separat klären.</p></section>'+
 '<section><h2>Nächster Schritt</h2><p>Leistungsumfang und Konditionen gemeinsam abstimmen, vollständige Angaben prüfen und erforderliche Freigaben einholen. Keine Rechnung, keine Bestellung, keine Zahlung und kein automatischer Versand.</p></section>'+
 '<footer><p class="source"><strong>Quellversion des CRM-Vorgangs:</strong> '+escapeHtml(verified.sourceSha256)+'</p><p>Prüfversion des Textentwurfs: '+escapeHtml(verified.reviewSha256)+'</p><p>Lokale SHA-256-Prüfsummen des CRM-Quellstands und der lokalen Textprüfung. Kein Unterschrifts- oder Freigabenachweis. Ausschließlich interner Entwurf mit Beispiel- oder ausdrücklich erlaubten Daten.</p></footer></main></body></html>';
}

/* Local working list derived from the exact unmarked kickoff gates, not an assignment or project. */
export const TASK_PRIORITIES=Object.freeze({normal:'Normal',high:'Hoch',low:'Niedrig'});
export const TASK_STATUSES=Object.freeze({open:'Offen',clarify:'In Klärung',waiting:'Wartet auf Rückmeldung'});
export const TASK_ROLES=Object.freeze({scope:'Fachliche Abstimmung',access:'Technische Abstimmung / Datenverantwortung',commercial:'Kaufmännische Abstimmung',delivery:'Koordination der Übergabe'});
export const kickoffTaskAction=id=>Object.hasOwn(KICKOFF_NEXT,id)?KICKOFF_NEXT[id]:'';
export async function kickoffTasks(row,reviewed,selections){
 const draft=await kickoffDraft(row,reviewed);
 const open=draft.readiness.filter(g=>!g.operatorReviewed).map(g=>g.id);
 if(!Array.isArray(selections)||!selections.length||selections.length>open.length||
  !selections.every(x=>exact(x,['id','priority','status'])&&open.includes(x.id)&&typeof x.priority==='string'&&Object.hasOwn(TASK_PRIORITIES,x.priority)&&typeof x.status==='string'&&Object.hasOwn(TASK_STATUSES,x.status))||
  new Set(selections.map(x=>x.id)).size!==selections.length)throw Error('Nur eindeutige offene Vorbereitungspunkte können ausgewählt werden.');
 const byId=new Map(selections.map(x=>[x.id,x]));
 const tasks=open.filter(id=>byId.has(id)).map(id=>({id,priority:byId.get(id).priority,status:byId.get(id).status}));
 const r=validateRecord(row);
 const body={schemaVersion:1,kind:'mos.customer.kickoff_task_draft',status:'DRAFT_ONLY',sourceSha256:draft.sourceSha256,
  recordId:r.id,company:r.company,service:r.service,reviewedIds:draft.readiness.filter(g=>g.operatorReviewed).map(g=>g.id),openCount:open.length,
  unselectedOpenCount:open.length-tasks.length,tasks,authority:'none',executionAuthorized:false,
  effects:{projectCreated:false,taskAssigned:false,calendarCreated:false,orderCreated:false,invoiceCreated:false,paymentReceived:false,sent:false}};
 const bytes=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(body)));
 return {...body,planSha256:'sha256:'+Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')};
}
export async function kickoffTasksHtml(row,reviewed,packet){
 if(!packet||typeof packet!=='object'||Array.isArray(packet))throw Error('Arbeitsliste fehlt.');
 const verified=await kickoffTasks(row,reviewed,packet.tasks);
 if(JSON.stringify(packet)!==JSON.stringify(verified))throw Error('Arbeitsliste verändert oder nicht aktuell.');
 const ordered=[...verified.tasks].sort((a,b)=>['high','normal','low'].indexOf(a.priority)-['high','normal','low'].indexOf(b.priority));
 const cards=ordered.map(t=>'<li><h2>'+escapeHtml(KICKOFF_GATES[t.id])+'</h2><p><strong>'+escapeHtml(TASK_PRIORITIES[t.priority])+'</strong> · '+escapeHtml(TASK_STATUSES[t.status])+'</p><p>'+escapeHtml(KICKOFF_NEXT[t.id])+'</p><p>Vorgeschlagener Abstimmungsbereich: '+escapeHtml(TASK_ROLES[t.id])+' (Person noch offen).</p></li>').join('');
 return '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'; connect-src \'none\'"><title>Interne Arbeitsliste – '+escapeHtml(verified.recordId)+'</title><style>'+
 ':root{font:16px/1.5 system-ui,sans-serif;color:#14243a;background:#edf2f7}*{box-sizing:border-box}body{margin:0}main{max-width:760px;margin:20px auto;background:#fff;padding:clamp(16px,5vw,36px);border:1px solid #b1c2d5}header{border-top:5px solid #186f73}h1{font-size:clamp(25px,4vw,36px);line-height:1.15}h2{font-size:17px;margin:0 0 5px}p{overflow-wrap:anywhere;margin:5px 0}ol{padding-left:22px}li{padding:9px 0;border-bottom:1px solid #b1c2d5;break-inside:avoid}.warning{border-left:4px solid #a85824;padding:8px;background:#fff1df}footer{margin-top:16px;font-size:12px;overflow-wrap:anywhere}@media print{:root{background:white;color:black;font-size:10.5pt;line-height:1.35}main{margin:0;padding:0;max-width:none;border:0}h1{font-size:22pt}.warning{background:white}@page{size:A4;margin:14mm}}'+
 '</style></head><body><main><header><p>MASCHINE OS · Interne Vorbereitung · Nur Entwurf</p><h1>Arbeitsliste für '+escapeHtml(verified.company)+'</h1><p>'+escapeHtml(verified.recordId)+' · '+escapeHtml(verified.service)+'</p><p class="warning">'+verified.tasks.length+' ausgewählt von '+verified.openCount+' offenen Punkten. '+verified.unselectedOpenCount+' offene Punkte nicht eingeplant; Auswahl ist keine Erledigung.</p><p>Keine Aufgabe zugewiesen. Kein Projekt, Termin, Auftrag, Vertrag, Umsatz, Zahlung oder Versand ausgelöst.</p></header><ol>'+cards+'</ol><footer><p>Quellversion des CRM-Vorgangs: '+escapeHtml(verified.sourceSha256)+'</p><p>Version der Arbeitsliste: '+escapeHtml(verified.planSha256)+'</p><p>Lokale SHA-256-Prüfsummen; keine Signatur oder Freigabe. Arbeitsliste intern verwenden und Verantwortliche, Termine und notwendige Entscheidungen separat abstimmen.</p></footer></main></body></html>';
}
