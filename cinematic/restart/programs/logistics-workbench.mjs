import { demoRows, summarize, validateRows, FIELDS } from './ramp-register.mjs';
// V113: strict local shift and returns records, no network or persistent storage.
const schemas=Object.freeze({
 shift:['id','day','shift','category','priority','team','note','state'],
 returns:['id','sku','expected','received','damaged','reason','note','state']
});
const idPattern=/^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/;
const options={shift:['early','late','night'],category:['task','incident','handover'],priority:['normal','high','urgent'],team:['inbound','outbound','inventory','quality','supervision'],shiftState:['open','working','done'],reason:['damage','quantity','wrong_item','other'],returnState:['open','review','resolved']};
const fail=()=>{throw Error('Ungültiger Datensatz.');};
const one=(v,k)=>options[k].includes(v);
const validDay=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00Z'))&&new Date(v+'T00:00Z').toISOString().slice(0,10)===v;
const bounded=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000;
export function validateRecord(type,row){
 const fields=Object.hasOwn(schemas,type)?schemas[type]:null;
 if(!fields||!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).length!==fields.length||fields.some(k=>!Object.hasOwn(row,k))||typeof row.id!=='string'||!idPattern.test(row.id)||typeof row.note!=='string'||row.note.length>500||/[\u0000-\u001f\u007f]/.test(row.note))fail();
 if(type==='shift'){
  if(!validDay(row.day)||!one(row.shift,'shift')||!one(row.category,'category')||!one(row.priority,'priority')||!one(row.team,'team')||!one(row.state,'shiftState')||!row.note.trim())fail();
 }else if(typeof row.sku!=='string'||!idPattern.test(row.sku)||![row.expected,row.received,row.damaged].every(bounded)||row.damaged>row.received||!one(row.reason,'reason')||!one(row.state,'returnState'))fail();
 return Object.fromEntries(fields.map(k=>[k,k==='note'?row[k].trim():row[k]]));
}
export function validateList(type,rows){
 if(!Object.hasOwn(schemas,type)||!Array.isArray(rows)||rows.length>500)fail();
 const seen=new Set();
 return rows.map(row=>{const r=validateRecord(type,row);if(seen.has(r.id))fail();seen.add(r.id);return r;});
}
export function upsert(type,rows,row,oldId=null){
 const current=validateList(type,rows),next=validateRecord(type,row);
 if(oldId!==null&&!current.some(r=>r.id===oldId)||current.some(r=>r.id===next.id&&r.id!==oldId))fail();
 return validateList(type,oldId===null?[...current,next]:current.map(r=>r.id===oldId?next:r));
}
export function snapshot(data){
 if(!data||Object.keys(data).length!==2||!Object.hasOwn(data,'shift')||!Object.hasOwn(data,'returns'))fail();
 return {shift:validateList('shift',data.shift),returns:validateList('returns',data.returns)};
}
export function exportBackup(data){return JSON.stringify({version:1,...snapshot(data)},null,2);}
export function importBackup(text){
 if(typeof text!=='string'||text.length>1000000)fail();
 const v=JSON.parse(text.replace(/^\ufeff/,''));
 if(!v||v.version!==1||Object.keys(v).length!==3||!Object.hasOwn(v,'shift')||!Object.hasOwn(v,'returns'))fail();
 return snapshot({shift:v.shift,returns:v.returns});
}
export const LABELS=Object.freeze({early:'Früh',late:'Spät',night:'Nacht',task:'Aufgabe',incident:'Störung',handover:'Übergabe',normal:'Normal',high:'Hoch',urgent:'Dringend',inbound:'Wareneingang',outbound:'Warenausgang',inventory:'Bestand',quality:'Qualität',supervision:'Schichtleitung',open:'Offen',working:'In Arbeit',done:'Erledigt',damage:'Schaden',quantity:'Mengenabweichung',wrong_item:'Falscher Artikel',other:'Sonstiges',review:'In Prüfung',resolved:'Abgeschlossen'});
export function metrics(data){
 const s=snapshot(data),pending=s.shift.filter(r=>r.state!=='done'),returnsOpen=s.returns.filter(r=>r.state!=='resolved');
 return {shiftTotal:s.shift.length,shiftOpen:pending.length,urgentOpen:pending.filter(r=>r.priority==='urgent').length,returnsTotal:s.returns.length,returnsOpen:returnsOpen.length,received:s.returns.reduce((n,r)=>n+r.received,0),damaged:s.returns.reduce((n,r)=>n+r.damaged,0),shortage:s.returns.reduce((n,r)=>n+Math.max(0,r.expected-r.received),0),excess:s.returns.reduce((n,r)=>n+Math.max(0,r.received-r.expected),0)};
}
export function report(data){
 const s=snapshot(data),m=metrics(s),l=k=>LABELS[k]||k;
 return ['MASCHINE OS – Lokaler Logistikbericht','Schicht: '+m.shiftTotal+' Einträge, '+m.shiftOpen+' offen, '+m.urgentOpen+' dringend offen.','Retouren: '+m.returnsTotal+' Vorgänge, '+m.returnsOpen+' offen.','Empfangen: '+m.received+' · beschädigt: '+m.damaged+' · Fehlmenge: '+m.shortage+' · Mehrmenge: '+m.excess,'','SCHICHTÜBERGABE',...s.shift.map(r=>[r.id,r.day,l(r.shift),l(r.category),l(r.priority),l(r.team),l(r.state),r.note].join(' | ')),'','RETOUREN',...s.returns.map(r=>[r.id,r.sku,'Soll '+r.expected,'Ist '+r.received,'Schaden '+r.damaged,l(r.reason),l(r.state),r.note].join(' | ')),'','Lokaler Bericht; keine ERP-Buchungen oder rechtsverbindlichen Reklamationen.'].join('\n');
}
export function demo(){return {shift:[{id:'S-001',day:'2026-12-15',shift:'early',category:'incident',priority:'urgent',team:'inbound',note:'Rampe 2 prüfen',state:'open'},{id:'S-002',day:'2026-12-15',shift:'late',category:'handover',priority:'normal',team:'inventory',note:'Zählung dokumentiert',state:'done'}],returns:[{id:'R-001',sku:'ART-100',expected:10,received:8,damaged:2,reason:'quantity',note:'Menge prüfen',state:'review'},{id:'R-002',sku:'ART-200',expected:4,received:5,damaged:0,reason:'quantity',note:'Mehrmenge geklärt',state:'resolved'}]};}

// Explicitly selected, synthetic delivery only; caller reviews draft before registering it.

export function draftRampHandover(id){
 const row=summarize(demoRows()).rows.find(item=>item.id===id);
 if(!row)return null;
 return validateRecord('shift',{id:'SHIFT-'+row.id,day:row.arrival.slice(0,10),shift:'early',category:row.waitMinutes>=30?'incident':'handover',priority:row.waitMinutes>=30?'high':'normal',team:'inbound',state:'open',note:'Demo '+row.id+': Terminabweichung '+row.delayMinutes+' Min., Wartezeit '+row.waitMinutes+' Min., Entladung '+row.handlingMinutes+' Min. '+(row.waitMinutes>=30?'Rampenbelegung prüfen.':'Ablauf dokumentieren.')});
}

// User-selected local row transfer. The exchanged file contains only validated ramp inputs,
// never free-text, derived numbers, credentials or automatic save/ERP instructions.
const exact=(value,keys)=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
function validateRampDraft(value){
 if(!exact(value,['version','kind','row','waitLimit'])||value.version!==1||value.kind!=='mos-ramp-handover-draft'||!exact(value.row,FIELDS))fail();
 const row=validateRows([value.row])[0];
 const {rows:[result]}=summarize([row],{waitLimit:value.waitLimit});
 return {row,result,waitLimit:value.waitLimit};
}
export function exportRampHandover(row,waitLimit=30){
 const input=validateRampDraft({version:1,kind:'mos-ramp-handover-draft',row,waitLimit});
 return JSON.stringify({version:1,kind:'mos-ramp-handover-draft',row:input.row,waitLimit:input.waitLimit},null,2);
}
export function importRampHandover(text,existingShift){
 if(typeof text!=='string'||text.length>4096)fail();
 const {row,result,waitLimit}=validateRampDraft(JSON.parse(text.replace(/^\ufeff/,'')));
 // Reuse the exact unique source ID (including 40-character IDs), without
 // truncation or collision-prone synthetic IDs. Reject also legacy demo IDs.
 const current=validateList('shift',existingShift);
 if(current.some(r=>r.id===row.id||r.id==='SHIFT-'+row.id))fail();
 const long=result.waitMinutes>=waitLimit,late=result.delayMinutes>0;
 return validateRecord('shift',{id:row.id,day:row.arrival.slice(0,10),shift:'early',category:long||late?'incident':'handover',priority:long?'high':'normal',team:'inbound',state:'open',note:'Rampe '+row.id+': Terminabweichung '+result.delayMinutes+' Min., Wartezeit '+result.waitMinutes+' Min. (Grenzwert '+waitLimit+'), Abfertigung '+result.handlingMinutes+' Min. '+(long?'Rampenbelegung prüfen.':late?'Terminabweichung klären.':'Ablauf dokumentieren.')+' Schicht fachlich prüfen.'});
}
// MASCHINE OS draft handoff: open shift items + returns as basis for a workflow draft. No effect.
export function handoffPayload(data){
 const s=snapshot(data),m=metrics(s);
 if(!m.shiftTotal&&!m.returnsTotal)throw Error('Noch keine Schicht- oder Retourendaten.');
 return {goal:'Workflow-Entwurf für '+m.shiftOpen+' offene Schichtpunkte und '+m.returnsOpen+' offene Retouren vorbereiten (nur Entwurf).',input:{metrics:m,openShift:s.shift.filter(r=>r.state!=='done').slice(0,40).map(r=>({id:r.id,day:r.day,shift:r.shift,category:r.category,priority:r.priority,team:r.team,state:r.state})),openReturns:s.returns.filter(r=>r.state!=='resolved').slice(0,40).map(r=>({id:r.id,sku:r.sku,expected:r.expected,received:r.received,damaged:r.damaged,reason:r.reason,state:r.state}))}};
}
