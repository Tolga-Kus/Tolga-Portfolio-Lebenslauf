import {test} from 'node:test';
import assert from 'node:assert/strict';
import {calculateRoi} from './roi.mjs';

const base={volume:900,before:12,after:9,rate:32,monthly:120,setup:2640};
test('capacity arithmetic and payback',()=>assert.deepEqual(calculateRoi(base),{hours:45,net:1320,payback:2}));
test('slower pilot includes the actual incremental time and costs',()=>assert.deepEqual(calculateRoi({...base,after:15}),{hours:-45,net:-1560,payback:null}));
test('no change or zero volume still includes explicit recurring cost',()=>{
 assert.deepEqual(calculateRoi({...base,after:12}),{hours:0,net:-120,payback:null});
 assert.deepEqual(calculateRoi({...base,volume:0}),{hours:0,net:-120,payback:null});
});
test('reject missing, negative, nonfinite, fractional count and unsafe results',()=>{
 for(const bad of [{volume:undefined},{monthly:-120},{rate:NaN},{before:Infinity},{volume:1.5},{volume:Number.MAX_SAFE_INTEGER+1},{rate:Number.MAX_VALUE}])assert.equal(calculateRoi({...base,...bad}),null);
 assert.equal(calculateRoi(null),null);
});
test('fractional costs and time produce currency precision; sub-cent net never implies positive payback',()=>{
 const result=calculateRoi({volume:60,before:1.1,after:1,rate:20,monthly:.25,setup:1.75});
 assert.ok(Math.abs(result.hours-.1)<1e-10);assert.equal(result.net,1.75);assert.equal(result.payback,1);
 assert.deepEqual(calculateRoi({volume:1,before:1,after:0,rate:.01,monthly:0,setup:1}),{hours:1/60,net:0,payback:null});
});

test('local handoff contains only assumptions with no authority, and recalculates exact result',async()=>{
 const roi=await import('./roi.mjs');
 assert.equal(typeof roi.createRoiBriefing,'function','missing local ROI export');
 const packet=roi.createRoiBriefing(base);
 assert.deepEqual(packet,{protocol:'mos_roi_briefing_v1',authority:'none',effect:'none',input:base});
 const loaded=roi.parseRoiBriefing(JSON.stringify(packet));
 assert.deepEqual(loaded,packet);
 assert.deepEqual(roi.calculateRoi(loaded.input),{hours:45,net:1320,payback:2});
 assert.match(roi.formatRoiBriefing(loaded),/Modellrechnung/);
 assert.match(roi.formatRoiBriefing(loaded),/1\.320,00/);
 assert.match(roi.formatRoiBriefing(loaded),/keine garantierte Einsparung/i);
});
test('reject altered envelope, fabricated results, missing fields, excessive or invalid numbers',async()=>{
 const roi=await import('./roi.mjs');
 assert.equal(typeof roi.parseRoiBriefing,'function');
 const packet=roi.createRoiBriefing(base);
 for(const bad of [{...packet,authority:'approved'},{...packet,effect:'send'},{...packet,results:{net:999999}},{...packet,protocol:'other'},{...packet,input:{...base,volume:1.5}},{...packet,input:{...base,before:12.123}},{...packet,input:{...base,rate:-1}},{...packet,input:{...base,monthly:1.123}},{...packet,input:{...base,setup:1e90}},{...packet,input:{...base,person:'private'}},{...packet,input:{...base,after:null}}])assert.equal(roi.parseRoiBriefing(JSON.stringify(bad)),null);
 assert.equal(roi.parseRoiBriefing('x'.repeat(2049)),null);
 assert.equal(roi.parseRoiBriefing('not json'),null);
});
test('negative result stays a model and no payback is invented',async()=>{
 const roi=await import('./roi.mjs');
 assert.equal(typeof roi.createRoiBriefing,'function');
 const packet=roi.createRoiBriefing({...base,after:15});
 const text=roi.formatRoiBriefing(packet);
 assert.match(text,/-45/);
 assert.match(text,/-1\.560,00/);
 assert.match(text,/Kein positiver rechnerischer Rückfluss/);
});

import {createHash} from 'node:crypto';
test('pilot CRM transfer exact projection/ROI, privacy, expiry, tamper, blank pricing',async()=>{
const lib=await import('./pilot-crm-transfer.mjs');
const {makePilotCrmReceipt,takePilotCrmReceipt,pilotCrmPreview,pilotCrmDraft,PILOT_CRM_KEY}=lib;
const id='12345678-1234-1234-1234-123456789012',now=100000;
const roi={protocol:'mos_roi_briefing_v1',authority:'none',effect:'none',input:{volume:900,before:8,after:5,rate:32,monthly:120,setup:2640}};
const source={sector:'industrie',project:'logistik',volume:900,before:8,roi};
const receipt=await makePilotCrmReceipt(source,id,now);
assert.equal(receipt.sourceSha256,'sha256:'+createHash('sha256').update(JSON.stringify(receipt.source,null,2)).digest('hex'));
assert.equal(receipt.executionAuthorized,false);assert.equal(receipt.effect,'none');assert.equal(receipt.authority,'none');
const storage=new Map(),session={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
session.setItem(PILOT_CRM_KEY,JSON.stringify(receipt));const verified=await takePilotCrmReceipt(session,id,now+1);assert.deepEqual(verified,receipt);assert.equal(await takePilotCrmReceipt(session,id,now+2),null);
const preview=await pilotCrmPreview(verified,now+1);assert.match(preview,/45 Std/);assert.match(preview,/1\.320,00/);assert.match(preview,/keine garantierte Einsparung/i);
const draft=await pilotCrmDraft(verified,now+1);assert.equal(draft.company,'');assert.equal(draft.netCents,'');assert.equal(draft.costCents,'');assert.equal(draft.stage,'lead');assert.equal(draft.service,'Logistik & Warenfluss');assert.ok(draft.note.includes(receipt.sourceSha256));assert.doesNotMatch(JSON.stringify(receipt),/Ausgangsproblem|Zieltext|company|customer|netCents|costCents/);
for(const bad of [{...receipt,sourceSha256:'sha256:'+'x'.repeat(64)},{...receipt,source:{...source,volume:901}},{...receipt,executionAuthorized:true},{...receipt,extra:true},{...receipt,createdAt:now-1}]){
 session.setItem(PILOT_CRM_KEY,JSON.stringify(bad));assert.equal(await takePilotCrmReceipt(session,id,now+1),null);
}
session.setItem(PILOT_CRM_KEY,JSON.stringify(receipt));assert.equal(await takePilotCrmReceipt(session,id,now+120001),null);
for(const bad of [{...source,problem:'private'},{...source,sector:['industrie']},{...source,volume:1e-7,roi:null},{...source,before:1e-7,roi:null},{...source,sector:'unknown'},{...source,volume:901},{...source,roi:{...roi,effect:'send'}},{...source,roi:{...roi,results:{net:999}}}])await assert.rejects(makePilotCrmReceipt(bad,id,now));
await assert.rejects(pilotCrmDraft({...receipt,source:{...source,project:'sales'}},now+1));
const noRoi=await makePilotCrmReceipt({sector:'handwerk',project:'web',volume:null,before:null,roi:null},id,now);
assert.match(await pilotCrmPreview(noRoi,now+1),/Keine Modellrechnung/);assert.equal((await pilotCrmDraft(noRoi,now+1)).netCents,'');


});

test('QR pilot imports exact Studio receipt as local reference without target, price or authority',async()=>{
 const qr=await import('../programs/touchpoint-review.mjs'),web=await import('../programs/website-handoff.mjs'),p=await import('./pilot-qr-reference.mjs');
 const source=JSON.stringify({schema:'mos-qr-touchpoint-v1',status:'local_draft',idea_id:71,brand:'Musterlager Nord',headline:'Rampen-Anmeldung vorbereiten',target_url:'https://example.invalid/rampen-anmeldung',theme:'dark',external_effect:false,publish_authorized:false},null,2);
 const idea={id:71,category:'Lager, Logistik & Industrie',title:'Rampen-Anmeldung',format:'Tor-Schild',experience:'Anlieferart und Slot sicher anfragen, keine Buchung ohne Prüfung',measure:'Vollständige Rampenanfragen'};
 const original=await qr.buildTouchpointWebsite(source,()=>idea),receipt=await web.createQrFunnelReviewReceipt(JSON.stringify(original,null,2),original.page,'Lagerleitung',false,true),raw=JSON.stringify(receipt,null,2);
 const accepted=await p.readQrPilotReceipt(raw);assert.deepEqual(accepted,receipt);
 const formatted=p.formatQrPilotReference(accepted);assert.match(formatted,/Vollständige Rampenanfragen/);assert.match(formatted,/Keine gemessene Wirkung/);assert.match(formatted,/Nur Datei-Integrität, keine Signatur/);
 assert.ok(formatted.includes(receipt.source_project_sha256));assert.ok(formatted.includes(receipt.integrity_sha256));assert.doesNotMatch(formatted,/example\.invalid|https?:\/\/|Musterlager Nord/);
 await assert.rejects(p.readQrPilotReceipt(JSON.stringify({...receipt,execution_authorized:true},null,2)));
 await assert.rejects(p.readQrPilotReceipt(JSON.stringify({...receipt,source_project_sha256:'sha256:'+'a'.repeat(64)},null,2)));
 await assert.rejects(p.readQrPilotReceipt(JSON.stringify(receipt)));
 const changed=structuredClone(receipt);changed.native_preview_input.input.steps[3].note='Verbindlich 790 EUR';
 const sha=async v=>'sha256:'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)))),b=>b.toString(16).padStart(2,'0')).join('');
 changed.native_preview_input_sha256=await sha(changed.native_preview_input);const {integrity_sha256,...body}=changed;changed.integrity_sha256=await sha(body);
 await assert.rejects(p.readQrPilotReceipt(JSON.stringify(changed,null,2)));
 const minor=await web.createQrFunnelReviewReceipt(JSON.stringify(original,null,2),original.page,'Kinder und Jugendliche',true,true);
 assert.match(p.formatQrPilotReference(await p.readQrPilotReceipt(JSON.stringify(minor,null,2))),/Minderjährige einbezogen/);
});
