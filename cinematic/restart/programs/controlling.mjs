// V120: combine validated exports of existing programs, never invent missing data.
import {parseCsv,summarize,demoRows,validateRows} from './ramp-register.mjs';
import {importBackup as readLogistics,metrics as logisticsMetrics,demo as logisticsDemo,snapshot as logisticsSnapshot} from './logistics-workbench.mjs';
import {importBackup as readCrm,metrics as crmMetrics,demo as crmDemo,validateList as crmList} from './crm.mjs';
export const SOURCES=Object.freeze({ramp:'Lieferverwaltung (CSV)',logistics:'Schicht und Retouren (JSON)',crm:'CRM (JSON)'});
export function readSource(type,text){
 if(type==='ramp')return parseCsv(text);
 if(type==='logistics')return readLogistics(text);
 if(type==='crm')return readCrm(text);
 throw Error('Unbekannte Quelle.');
}
export function emptySources(){return {ramp:null,logistics:null,crm:null};}
export function demoSources(){return {ramp:demoRows(),logistics:logisticsDemo(),crm:crmDemo()};}
export function calculateReport(sources,asOf){
 if(typeof asOf!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(asOf)||!Number.isFinite(Date.parse(asOf+'T00:00Z'))||new Date(asOf+'T00:00Z').toISOString().slice(0,10)!==asOf)throw Error('Stichtag ungültig.');
 if(!sources||Object.keys(sources).length!==3||Object.keys(SOURCES).some(k=>!Object.hasOwn(sources,k)))throw Error('Quellen ungültig.');
 const ramp=sources.ramp===null?null:summarize(sources.ramp);
 const logistics=sources.logistics===null?null:logisticsMetrics(sources.logistics);
 const crm=sources.crm===null?null:crmMetrics(sources.crm,asOf);
 const delivery=ramp===null?null:{count:ramp.count,late:ramp.late,waitingAtLeast30:ramp.waiting,averageWait:ramp.averageWait,averageHandling:ramp.averageHandling,totalWait:ramp.totalWait,latePercent:ramp.count?Math.round(ramp.late/ramp.count*10000)/100:null};
 return {version:1,asOf,scope:'all_imported_records',delivery,logistics,crm,sourceCount:[ramp,logistics,crm].filter(x=>x!==null).length,externalExecution:false,verifiedRevenue:false,notes:['Stichtag gilt nur für CRM-Wiedervorlagen. Alle anderen Kennzahlen umfassen sämtliche importierten Datensätze.','Manuell gewonnene Aufträge sind kein Umsatz- oder Zahlungsnachweis.','Fehlende Quellen bleiben unbekannt; keine Schätzung oder automatische Synchronisierung.']};
}
// Same-device data of the other programs (already loaded from their local stores).
// Missing stores stay null; nothing is estimated.
export const LOCAL_VALIDATORS=Object.freeze({ramp:validateRows,logistics:logisticsSnapshot,crm:crmList});
export function localSources(values){
 const out=emptySources();
 for(const k of Object.keys(SOURCES))out[k]=values?.[k]===null||values?.[k]===undefined?null:LOCAL_VALIDATORS[k](values[k]);
 return out;
}
// A browser-calculated pipeline is not cash, verified revenue, a budget or approval.
// Retain the report's time scope and origin labels in the local draft-only handoff.
const ORIGIN_CODES=Object.freeze({
 'Nicht geladen':'missing',
 'Importiert (nicht extern verifiziert)':'imported_unverified',
 'Lokal aus Programm (dieses Gerät)':'local_device_unverified',
 'Synthetische Beispieldaten':'synthetic'
});
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const keys=['ramp','logistics','crm'];
const reportKeys={ramp:'delivery',logistics:'logistics',crm:'crm'};
function originInfo(report,labels){
 if(labels!==undefined&&(!plain(labels)||Object.keys(labels).length!==keys.length||keys.some(k=>!Object.hasOwn(labels,k))))throw Error('Quellenherkunft ungültig.');
 const origins={};
 for(const k of keys){
  const missing=report[reportKeys[k]]===null;
  if(labels===undefined){origins[k]=missing?'missing':'unknown_unverified';continue;}
  if(typeof labels[k]!=='string'||!Object.hasOwn(ORIGIN_CODES,labels[k]))throw Error('Quellenherkunft ungültig.');
  const origin=ORIGIN_CODES[labels[k]];
  if((origin==='missing')!==missing)throw Error('Quellenherkunft passt nicht zum Bericht.');
  origins[k]=origin;
 }
 return origins;
}
export function handoffPayload(report,sourceLabels){
 if(!report||report.version!==1||!report.sourceCount)throw Error('Noch keine Quelle geladen.');
 if(report.scope!=='all_imported_records'||report.externalExecution!==false||report.verifiedRevenue!==false||
    typeof report.asOf!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(report.asOf)||!Number.isFinite(Date.parse(report.asOf+'T00:00Z'))||
    new Date(report.asOf+'T00:00Z').toISOString().slice(0,10)!==report.asOf||
    keys.some(k=>!Object.hasOwn(report,reportKeys[k])||(report[reportKeys[k]]!==null&&!plain(report[reportKeys[k]])))||
    report.sourceCount!==keys.filter(k=>report[reportKeys[k]]!==null).length)throw Error('Berichtsumfang ungültig.');
 const sourceOrigins=originInfo(report,sourceLabels);
 return {goal:'Controlling-Daten für eine Budgetplan-Vorbereitung prüfen. Nur CRM-Wiedervorlagen zum Stichtag '+report.asOf+'. Keine bestätigten Umsätze, kein verfügbarer Budgetbetrag und keine Ausgaben; nur Entwurf.',
   input:{asOf:report.asOf,scope:report.scope,asOfAppliesTo:'crm_followup_only',sourceCount:report.sourceCount,sourceOrigins,
    delivery:report.delivery,logistics:report.logistics,crm:report.crm,verifiedRevenue:false,fundingVerified:false,
    actualRevenueCents:null,cashBalanceCents:null,availableBudgetCents:null,plannedSpendingCents:null}};
}

/* Internal printable management overview. The complete checked source snapshot
 * stays local; only aggregates, allowed provenance and deterministic suggestions
 * are included in the exported document. Neither a budget nor an execution grant. */
const sha=async value=>'sha256:'+Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)))),b=>b.toString(16).padStart(2,'0')).join('');
const esc=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
const de=value=>value===null?'Keine Daten':Number(value).toLocaleString('de-DE',{maximumFractionDigits:2});
const money=value=>(value/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
export function managementActions(report){
 const out=[],d=report.delivery,l=report.logistics,c=report.crm;
 if(l?.shiftOpen>0)out.push({id:'shift',priority:l.urgentOpen?'Jetzt prüfen':'Danach prüfen',reason:l.shiftOpen+' offene Schichtaufgaben, davon '+l.urgentOpen+' dringend.',action:'Offene Schichtaufgaben mit dem zuständigen Team sichten und nächste Klärung festlegen.'});
 if(l&&(l.returnsOpen>0||l.damaged>0||l.shortage>0||l.excess>0))out.push({id:'returns',priority:l.damaged||l.shortage||l.excess?'Jetzt prüfen':'Danach prüfen',reason:l.returnsOpen+' offene Retouren; alle Datensätze: '+l.damaged+' beschädigt, '+l.shortage+' Fehlmenge, '+l.excess+' Mehrmenge.',action:'Offene Retouren und dokumentierte Abweichungen abgleichen; keine Bestandsbuchung ableiten.'});
 if(d&&(d.late>0||d.waitingAtLeast30>0))out.push({id:'delivery',priority:'Danach prüfen',reason:d.late+' verspätete Lieferungen, '+d.waitingAtLeast30+' Wartezeiten ab 30 Minuten.',action:'Verspätungen und lange Wartezeiten nach Ursache prüfen; mögliche Änderungen erst abstimmen.'});
 if(c?.dueCount>0)out.push({id:'crm',priority:'Danach prüfen',reason:c.dueCount+' fällige Wiedervorlagen zum CRM-Stichtag.',action:'Fällige Vorgänge sichten und nächste Rückmeldung vorbereiten. Kein Versand.'});
 if(report.sourceCount<3)out.push({id:'coverage',priority:'Daten ergänzen',reason:(3-report.sourceCount)+' fehlende Quelle(n); dort ist der Stand unbekannt.',action:'Fehlende, erlaubte Programmexporte ergänzen und neu berechnen.'});
 return out.sort((a,b)=>['Jetzt prüfen','Danach prüfen','Daten ergänzen'].indexOf(a.priority)-['Jetzt prüfen','Danach prüfen','Daten ergänzen'].indexOf(b.priority));
}
export async function createManagementReport(sources,asOf,sourceLabels){
 if(!plain(sources)||Object.keys(sources).length!==keys.length||keys.some(k=>!Object.hasOwn(sources,k)))throw Error('Quellen ungültig.');
 const normalized=localSources(sources),report=calculateReport(normalized,asOf);
 if(!report.sourceCount||sourceLabels===undefined)throw Error('Mindestens eine Quelle und Herkunftsangaben erforderlich.');
 originInfo(report,sourceLabels);
 const labels=Object.fromEntries(keys.map(k=>[k,sourceLabels[k]]));
 const sourceSha256=await sha({sources:normalized,asOf,sourceLabels:labels});
 const body={schemaVersion:1,kind:'mos.customer.management_report_draft',status:'DRAFT_ONLY',sourceSha256,sourceLabels:labels,
  report,actions:managementActions(report),verifiedRevenue:false,authority:'none',executionAuthorized:false,
  effects:{sent:false,taskAssigned:false,budgetCreated:false,paymentReceived:false}};
 return {...body,reportSha256:await sha(body)};
}
export async function printManagementReport(sources,asOf,sourceLabels,packet){
 if(!plain(packet))throw Error('Managementbericht fehlt.');
 const verified=await createManagementReport(sources,asOf,sourceLabels);
 if(JSON.stringify(packet)!==JSON.stringify(verified))throw Error('Bericht verändert oder Quellen nicht aktuell.');
 const r=verified.report,d=r.delivery,l=r.logistics,c=r.crm;
 const source=(id,title,metrics)=>'<section><h2>'+esc(title)+'</h2><p class="origin">'+esc(verified.sourceLabels[id])+'</p>'+
 (metrics?'<dl>'+metrics.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>':'<p class="unknown">Unbekannt – keine Quelle geladen, nicht Null.</p>')+'</section>';
 const actionHtml=verified.actions.length?'<ol>'+verified.actions.map(a=>'<li><strong>'+esc(a.priority)+'</strong> · '+esc(a.reason)+'<br>'+esc(a.action)+'</li>').join('')+'</ol>':'<p>In den vorhandenen Daten wurde keine dieser festen Prüfregeln ausgelöst. Das beweist keinen störungsfreien Betrieb.</p>';
 return '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'; connect-src \'none\'"><title>Interne Management-Übersicht</title><style>'+
 ':root{font:16px/1.45 system-ui,sans-serif;color:#14243a;background:#edf2f7}*{box-sizing:border-box}body{margin:0}main{width:100%;min-width:0;max-width:820px;margin:20px auto;background:#fff;padding:clamp(16px,5vw,36px);border:1px solid #b1c2d5;overflow-wrap:anywhere}header{border-top:5px solid #186f73}h1{font-size:clamp(25px,4vw,36px);line-height:1.15;margin:6px 0 12px}h2{font-size:18px;margin:0 0 4px}h1,h2,dt,dd,li,p{overflow-wrap:anywhere;hyphens:auto}p,dd,li{margin:5px 0}section{min-width:0;max-width:100%;border-top:1px solid #b1c2d5;padding:9px 0}dl{display:grid;min-width:0;max-width:100%;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:6px;margin:4px 0}dl div{min-width:0;max-width:100%;padding:5px;border:1px solid #c0cfd9;overflow-wrap:anywhere}dt{font-weight:600;font-size:.81em}dd{font-weight:650;font-variant-numeric:tabular-nums;margin:2px 0}.origin{font-size:.82em}.warning,.unknown{border-left:3px solid #a85824;padding:6px;background:#fff1df}ol{padding-left:22px;margin:4px 0}li{break-inside:avoid}footer{border-top:1px solid #b1c2d5;padding-top:6px;font-size:12px;overflow-wrap:anywhere}@media print{:root{background:white;color:black;font-size:9.5pt;line-height:1.24}main{margin:0;padding:0;max-width:none;border:0}h1{font-size:21pt}h2{font-size:12pt}dl{grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}section{padding:6px 0;break-inside:avoid}.warning,.unknown{background:white}footer{font-size:8pt}@page{size:A4;margin:13mm}}@media print and (max-width:520px){dl{grid-template-columns:repeat(2,minmax(0,1fr))}}'+
 '</style></head><body><main><header><p>MASCHINE OS · Interne Entscheidungsgrundlage · Nur lokale Auswertung</p><h1>Management-Übersicht</h1><p><strong>'+r.sourceCount+' von 3 Quellen geladen.</strong> CRM-Stichtag: '+esc(r.asOf)+'.</p><p>Stichtag gilt nur für CRM-Wiedervorlagen; übrige Kennzahlen beziehen sich auf alle importierten Datensätze.</p><p class="warning">Kein bestätigter Umsatz, keine Zahlung, kein verfügbarer Budgetbetrag. Quellen sind nicht extern bestätigt; keine automatische Synchronisierung.</p></header>'+
 source('ramp','Lieferverwaltung',d?[['Lieferungen',de(d.count)],['Verspätet',de(d.late)+' ('+(d.latePercent===null?'Keine Daten':de(d.latePercent)+' %')+')'],['Wartezeit ≥ 30 min',de(d.waitingAtLeast30)],['Gesamtwartezeit',de(d.totalWait)+' min'],['Ø Wartezeit',d.averageWait===null?'Keine Daten':de(d.averageWait)+' min'],['Ø Abfertigung',d.averageHandling===null?'Keine Daten':de(d.averageHandling)+' min']]:null)+
 source('logistics','Schicht und Retouren',l?[['Offene Schichtaufgaben',de(l.shiftOpen)+' / '+de(l.shiftTotal)],['Dringend offen',de(l.urgentOpen)],['Offene Retouren',de(l.returnsOpen)+' / '+de(l.returnsTotal)],['Erhalten',de(l.received)],['Beschädigt',de(l.damaged)],['Fehlmenge',de(l.shortage)],['Mehrmenge',de(l.excess)]]:null)+
 source('crm','Vertrieb (interne Annahmen)',c?[['Offen',de(c.openCount)+' / '+de(c.count)],['Angebote',de(c.proposalCount)],['Offenes Nettovolumen',money(c.openNetCents)],['Kalkulierter Deckungsbeitrag',money(c.openContributionCents)],['Manuell gewonnene Vorgänge',de(c.wonCount)],['Manuell gewonnenes Nettovolumen',money(c.wonNetCents)],['Wiedervorlagen fällig',de(c.dueCount)]]:null)+
 '<section><h2>Nächste sinnvolle Prüfungen</h2><p>Vorschläge aus den angezeigten Zählwerten, keine automatisch zugewiesenen Aufgaben oder bestätigten Ursachen.</p>'+actionHtml+'</section><footer><p>Quellversion (lokaler SHA-256): '+esc(verified.sourceSha256)+'</p><p>Berichtsversion: '+esc(verified.reportSha256)+'</p><p>Quellhash bindet den normalisierten lokalen Datenstand; keine Signatur oder externe Bestätigung. Nichts gesendet, budgetiert oder ausgeführt.</p></footer></main></body></html>';
}
