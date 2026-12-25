import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as a from './advisor.mjs';
const id='01234567-89ab-cdef-0123-456789abcdef',now=1700000000000;
const input={sector:'industrie',service:'logistik',problem:'Muster: Lieferscheine doppelt',goal:'Muster: weniger Nacharbeit',volume:'900',current:'8',target:'5',rate:'32'};
const source={...input};
const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
test('validated handoff transfers only explicit fields and recalculates capacity without cost claims',()=>{
 const v=a.makeAdvisorHandoff(source,id,now);assert.equal(v.fields.branche,'industrie');assert.equal(v.fields.projekt,'logistik');assert.equal(v.fields.volumen,'900');assert.equal(v.fields.minuten,'8');assert.equal(v.fields.problem,source.problem);assert.equal(v.fields.ziel,source.goal);
 assert.deepEqual(v.assumptions,{volume:900,current:8,target:5,rate:32});assert.match(a.advisorHandoffNote(v),/45 Std.*1.440,00/);assert.match(a.advisorHandoffNote(v),/keine.*Kosten/i);
});
test('handoff storage is single use, bound to nonce and short lifetime, no stale or malformed transfer',()=>{
 const s=store(),v=a.makeAdvisorHandoff(source,id,now);s.setItem(a.advisorHandoffKey,JSON.stringify(v));assert.deepEqual(a.takeAdvisorHandoff(s,id,now+1000),v);assert.equal(a.takeAdvisorHandoff(s,id,now+1000),null);
 for(const [marker,time] of [[id,now+120001],['bad-id',now],[id,now-1]]){s.setItem(a.advisorHandoffKey,JSON.stringify(v));assert.equal(a.takeAdvisorHandoff(s,marker,time),null);assert.equal(s.getItem(a.advisorHandoffKey),null)}
 const tampered={...v,fields:{...v.fields,volumen:'901'}};s.setItem(a.advisorHandoffKey,JSON.stringify(tampered));assert.equal(a.takeAdvisorHandoff(s,id,now),null);
});
test('empty economics stays unknown; invalid/reversed input and authority fields never transferred',()=>{
 const v=a.makeAdvisorHandoff({...source,volume:'',current:'',target:'',rate:''},id,now);assert.equal(v.assumptions,null);assert.equal(v.fields.volumen,'');assert.equal(a.advisorHandoffNote(v),'');
 for(const change of [{target:'9'},{sector:'bad/path'},{problem:'x'.repeat(801)},{volume:'0.3'}])assert.throws(()=>a.makeAdvisorHandoff({...source,...change},id,now));
 const s=store(),v2=a.makeAdvisorHandoff(source,id,now);s.setItem(a.advisorHandoffKey,JSON.stringify({...v2,executionAuthorized:true}));assert.equal(a.takeAdvisorHandoff(s,id,now),null);
});
test('all catalog alternatives are allowed exactly; unknowns refused',()=>{
 const catalog=JSON.parse(readFileSync(new URL('./advisor-data.json',import.meta.url),'utf8'));
 for(const sector of catalog.sectors.map(x=>x.id))for(const service of catalog.services.map(x=>x.id))assert.equal(a.makeAdvisorHandoff({...source,sector,service},id,now).fields.projekt,service);
});
