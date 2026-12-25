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
