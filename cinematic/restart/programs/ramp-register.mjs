// V112: multi-delivery register; pure operations over synthetic/local records.
import {calculateRamp} from './program-logic.mjs';
export const FIELDS=Object.freeze(['id','planned','arrival','start','end']);
const HEADER=FIELDS.join(';'),FULL=HEADER+';delayMinutes;waitMinutes;handlingMinutes';
export function validateRows(rows){
 if(!Array.isArray(rows)||rows.length>1000)throw Error('Maximal 1000 Lieferungen.');
 const seen=new Set();
 return rows.map(row=>{const r=calculateRamp(row);if(seen.has(r.id))throw Error('Doppelte Vorgangs-ID.');seen.add(r.id);return Object.fromEntries(FIELDS.map(k=>[k,r[k]]));});
}
export function parseCsv(value){
 if(typeof value!=='string'||value.length>250000)throw Error('CSV zu groß.');
 const lines=value.replace(/^\ufeff/,'').replace(/\r\n/g,'\n').split('\n');
 if(lines.at(-1)==='')lines.pop();
 const header=lines.shift();
 if(header!==HEADER&&header!==FULL)throw Error('CSV-Spalten stimmen nicht.');
 if(lines.length>1000)throw Error('Maximal 1000 Lieferungen.');
 return validateRows(lines.map(line=>{
  const parts=line.split(';');if(parts.length!==(header===FULL?8:5))throw Error('CSV-Zeile ungültig.');
  // Derived metrics in imported exports are ignored and recalculated.
  return Object.fromEntries(FIELDS.map((k,i)=>[k,parts[i]]));
 }));
}
export function exportCsv(rows){
 return FULL+'\r\n'+validateRows(rows).map(row=>{const r=calculateRamp(row);return [...FIELDS.map(k=>r[k]),r.delayMinutes,r.waitMinutes,r.handlingMinutes].join(';');}).join('\r\n')+(rows.length?'\r\n':'');
}
export function upsert(rows,row,oldId=null){
 const current=validateRows(rows),next=validateRows([row])[0];
 if(oldId!==null&&!current.some(r=>r.id===oldId))throw Error('Lieferung nicht gefunden.');
 if(current.some(r=>r.id===next.id&&r.id!==oldId))throw Error('Vorgangs-ID bereits vergeben.');
 return validateRows(oldId===null?[...current,next]:current.map(r=>r.id===oldId?next:r));
}
export function summarize(rows,{day='',filter='all',waitLimit=30}={}){
 if(day!==''&&(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day+'T00:00Z'))||new Date(day+'T00:00Z').toISOString().slice(0,10)!==day))throw Error('Datum ungültig.');
 if(!['all','late','waiting'].includes(filter)||!Number.isSafeInteger(waitLimit)||waitLimit<0||waitLimit>10080)throw Error('Filter ungültig.');
 const selected=validateRows(rows).map(calculateRamp).filter(r=>(!day||r.arrival.slice(0,10)===day)&&(filter==='all'||filter==='late'&&r.delayMinutes>0||filter==='waiting'&&r.waitMinutes>=waitLimit));
 const avg=k=>selected.length?Math.round(selected.reduce((n,r)=>n+r[k],0)/selected.length*100)/100:null;
 return {rows:selected,count:selected.length,late:selected.filter(r=>r.delayMinutes>0).length,waiting:selected.filter(r=>r.waitMinutes>=waitLimit).length,averageWait:avg('waitMinutes'),averageHandling:avg('handlingMinutes'),totalWait:selected.reduce((n,r)=>n+r.waitMinutes,0)};
}
export function demoRows(){
 return [
 {id:'DEMO-001',planned:'2026-12-15T08:00',arrival:'2026-12-15T08:10',start:'2026-12-15T08:25',end:'2026-12-15T09:00'},
 {id:'DEMO-002',planned:'2026-12-15T09:00',arrival:'2026-12-15T08:50',start:'2026-12-15T09:30',end:'2026-12-15T10:00'},
 {id:'DEMO-003',planned:'2026-12-16T08:00',arrival:'2026-12-16T08:30',start:'2026-12-16T09:30',end:'2026-12-16T10:10'}
 ];
}
// MASCHINE OS draft handoff: delivery analysis as basis for a workflow draft. No effect.
export function handoffPayload(rows,{waitLimit=30}={}){
 const s=summarize(rows,{waitLimit});
 if(!s.count)throw Error('Noch keine Lieferungen erfasst.');
 return {goal:'Workflow-Entwurf zur Reduzierung von Wartezeiten an der Rampe aus '+s.count+' Lieferungen vorbereiten (nur Entwurf).',input:{waitLimit,summary:{count:s.count,late:s.late,waiting:s.waiting,averageWait:s.averageWait,averageHandling:s.averageHandling,totalWait:s.totalWait},deliveries:s.rows.slice(0,60).map(r=>({id:r.id,arrival:r.arrival,delayMinutes:r.delayMinutes,waitMinutes:r.waitMinutes,handlingMinutes:r.handlingMinutes}))}};
}
