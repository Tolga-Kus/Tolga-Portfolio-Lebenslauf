// V120: combine validated exports of existing programs, never invent missing data.
import {parseCsv,summarize,demoRows} from './ramp-register.mjs';
import {importBackup as readLogistics,metrics as logisticsMetrics,demo as logisticsDemo} from './logistics-workbench.mjs';
import {importBackup as readCrm,metrics as crmMetrics,demo as crmDemo} from './crm.mjs';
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
