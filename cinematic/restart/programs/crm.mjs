// V119 local CRM: validated records, no external actions.
import {calculate} from './program-logic.mjs';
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
