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
 // The source-stage ROI test runs before generated program-logic.mjs is
 // built. Freeze exact synthetic receipts produced by the actual Studio code;
 // the built-site Chromium test separately regenerates from the real modules.
 const p=await import('./pilot-qr-reference.mjs');
 const raw="{\n  \"schema\": \"mos-qr-funnel-review-v1\",\n  \"status\": \"local_review_draft\",\n  \"review_acknowledged\": true,\n  \"source_project_sha256\": \"sha256:9e0c20d099855a8ab6e1432ebb1a0af3656209268d7892652e8d0b6fd0fd22f9\",\n  \"source_transfer_sha256\": \"sha256:0dd3dd46c5a4bbf87287de8d257414209b69e39241a2bc94fd35b57018685b5f\",\n  \"source_idea_sha256\": \"sha256:fac83758c96ac1554bb7d729ffe71332ea186b19a4281fcbe73b3b30fa83f6cb\",\n  \"native_preview_input\": {\n    \"schemaVersion\": 1,\n    \"kind\": \"mos.customer.funnel.preview_input\",\n    \"protocol\": \"customer_funnel_preview_v1\",\n    \"capabilityId\": \"funnel.draft.generate\",\n    \"mode\": \"draft_only\",\n    \"effect\": \"none\",\n    \"authority\": \"none\",\n    \"executionAuthorized\": false,\n    \"input\": {\n      \"topic\": \"Rampen-Anmeldung vorbereiten\",\n      \"audience\": \"Lagerleitung\",\n      \"minorsInvolved\": false,\n      \"cta\": \"Konzept ansehen\",\n      \"steps\": [\n        {\n          \"stage\": \"problem\",\n          \"title\": \"Ausgangslage\",\n          \"note\": \"Ausgangslage noch gemeinsam klären: Welche Informationen und welcher Ablauf werden für Rampen-Anmeldung tatsächlich benötigt?\"\n        },\n        {\n          \"stage\": \"solution\",\n          \"title\": \"Lösung\",\n          \"note\": \"Vorgesehener Ablauf laut ausgewählter Idee: Anlieferart und Slot sicher anfragen, keine Buchung ohne Prüfung. Konkrete Zielseite und Kontaktweg sind noch zu prüfen.\"\n        },\n        {\n          \"stage\": \"benefits\",\n          \"title\": \"Nutzen\",\n          \"note\": \"Ziel: relevante Informationen verständlich bereitstellen; Ziel: vorgesehenen Ablauf nachvollziehbar darstellen; Messgröße separat abstimmen: Vollständige Rampenanfragen\"\n        },\n        {\n          \"stage\": \"offer\",\n          \"title\": \"Angebot\",\n          \"note\": \"Unverbindlicher Pilotentwurf. Preis und Leistungsumfang nach Abstimmung. Keine Kontakt-, Bestell-, Buchungs- oder Trackingfunktion. QR-Zieladresse nicht verbunden oder geprüft.\"\n        }\n      ]\n    },\n    \"notice\": \"Nur lokale Briefing-Daten. Keine native Verbindung aktiv, keine Freigabe, kein Versand und keine Veröffentlichung.\"\n  },\n  \"native_preview_input_sha256\": \"sha256:e5b40e277e181832e3ed5f5903dbc19adc514011f57cfd197a1298f3d7f32888\",\n  \"external_effect\": false,\n  \"publish_authorized\": false,\n  \"execution_authorized\": false,\n  \"notice\": \"Lokaler Prüfbeleg, keine Signatur oder Freigabe. Original-QR-Webseitenübergabe und separat unverändertes Vorschau-Briefing aufbewahren. Keine Zieladresse, kein Serverauftrag, kein Versand.\",\n  \"integrity_sha256\": \"sha256:d34e7b653a2864d86f0aa74d68fab70319d21dba02ac0d8f7c649ce1c5c98d42\"\n}",receipt=JSON.parse(raw);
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
 const minorRaw="{\n  \"schema\": \"mos-qr-funnel-review-v1\",\n  \"status\": \"local_review_draft\",\n  \"review_acknowledged\": true,\n  \"source_project_sha256\": \"sha256:9e0c20d099855a8ab6e1432ebb1a0af3656209268d7892652e8d0b6fd0fd22f9\",\n  \"source_transfer_sha256\": \"sha256:0dd3dd46c5a4bbf87287de8d257414209b69e39241a2bc94fd35b57018685b5f\",\n  \"source_idea_sha256\": \"sha256:fac83758c96ac1554bb7d729ffe71332ea186b19a4281fcbe73b3b30fa83f6cb\",\n  \"native_preview_input\": {\n    \"schemaVersion\": 1,\n    \"kind\": \"mos.customer.funnel.preview_input\",\n    \"protocol\": \"customer_funnel_preview_v1\",\n    \"capabilityId\": \"funnel.draft.generate\",\n    \"mode\": \"draft_only\",\n    \"effect\": \"none\",\n    \"authority\": \"none\",\n    \"executionAuthorized\": false,\n    \"input\": {\n      \"topic\": \"Rampen-Anmeldung vorbereiten\",\n      \"audience\": \"Kinder und Jugendliche\",\n      \"minorsInvolved\": true,\n      \"cta\": \"Konzept ansehen\",\n      \"steps\": [\n        {\n          \"stage\": \"problem\",\n          \"title\": \"Ausgangslage\",\n          \"note\": \"Ausgangslage noch gemeinsam klären: Welche Informationen und welcher Ablauf werden für Rampen-Anmeldung tatsächlich benötigt?\"\n        },\n        {\n          \"stage\": \"solution\",\n          \"title\": \"Lösung\",\n          \"note\": \"Vorgesehener Ablauf laut ausgewählter Idee: Anlieferart und Slot sicher anfragen, keine Buchung ohne Prüfung. Konkrete Zielseite und Kontaktweg sind noch zu prüfen.\"\n        },\n        {\n          \"stage\": \"benefits\",\n          \"title\": \"Nutzen\",\n          \"note\": \"Ziel: relevante Informationen verständlich bereitstellen; Ziel: vorgesehenen Ablauf nachvollziehbar darstellen; Messgröße separat abstimmen: Vollständige Rampenanfragen\"\n        },\n        {\n          \"stage\": \"offer\",\n          \"title\": \"Angebot\",\n          \"note\": \"Unverbindlicher Pilotentwurf. Preis und Leistungsumfang nach Abstimmung. Keine Kontakt-, Bestell-, Buchungs- oder Trackingfunktion. QR-Zieladresse nicht verbunden oder geprüft.\"\n        }\n      ]\n    },\n    \"notice\": \"Nur lokale Briefing-Daten. Keine native Verbindung aktiv, keine Freigabe, kein Versand und keine Veröffentlichung.\"\n  },\n  \"native_preview_input_sha256\": \"sha256:35ce5dee0f8eb1b385003008d59f968185f24cb32105e73c4c3b360b97242b7d\",\n  \"external_effect\": false,\n  \"publish_authorized\": false,\n  \"execution_authorized\": false,\n  \"notice\": \"Lokaler Prüfbeleg, keine Signatur oder Freigabe. Original-QR-Webseitenübergabe und separat unverändertes Vorschau-Briefing aufbewahren. Keine Zieladresse, kein Serverauftrag, kein Versand.\",\n  \"integrity_sha256\": \"sha256:98ca19dd0586dadb1ca6f5c8f2a3ac98af137b66559099d0c20fc13297ea6522\"\n}";
 assert.match(p.formatQrPilotReference(await p.readQrPilotReceipt(minorRaw)),/Minderjährige einbezogen/);
});

test('client pilot brief is concise local A4 from exact manual baseline, optional model and QR receipt',async()=>{
 const p=await import('./pilot-client-report.mjs');
 const qr="{\n  \"schema\": \"mos-qr-funnel-review-v1\",\n  \"status\": \"local_review_draft\",\n  \"review_acknowledged\": true,\n  \"source_project_sha256\": \"sha256:9e0c20d099855a8ab6e1432ebb1a0af3656209268d7892652e8d0b6fd0fd22f9\",\n  \"source_transfer_sha256\": \"sha256:0dd3dd46c5a4bbf87287de8d257414209b69e39241a2bc94fd35b57018685b5f\",\n  \"source_idea_sha256\": \"sha256:fac83758c96ac1554bb7d729ffe71332ea186b19a4281fcbe73b3b30fa83f6cb\",\n  \"native_preview_input\": {\n    \"schemaVersion\": 1,\n    \"kind\": \"mos.customer.funnel.preview_input\",\n    \"protocol\": \"customer_funnel_preview_v1\",\n    \"capabilityId\": \"funnel.draft.generate\",\n    \"mode\": \"draft_only\",\n    \"effect\": \"none\",\n    \"authority\": \"none\",\n    \"executionAuthorized\": false,\n    \"input\": {\n      \"topic\": \"Rampen-Anmeldung vorbereiten\",\n      \"audience\": \"Lagerleitung\",\n      \"minorsInvolved\": false,\n      \"cta\": \"Konzept ansehen\",\n      \"steps\": [\n        {\n          \"stage\": \"problem\",\n          \"title\": \"Ausgangslage\",\n          \"note\": \"Ausgangslage noch gemeinsam klären: Welche Informationen und welcher Ablauf werden für Rampen-Anmeldung tatsächlich benötigt?\"\n        },\n        {\n          \"stage\": \"solution\",\n          \"title\": \"Lösung\",\n          \"note\": \"Vorgesehener Ablauf laut ausgewählter Idee: Anlieferart und Slot sicher anfragen, keine Buchung ohne Prüfung. Konkrete Zielseite und Kontaktweg sind noch zu prüfen.\"\n        },\n        {\n          \"stage\": \"benefits\",\n          \"title\": \"Nutzen\",\n          \"note\": \"Ziel: relevante Informationen verständlich bereitstellen; Ziel: vorgesehenen Ablauf nachvollziehbar darstellen; Messgröße separat abstimmen: Vollständige Rampenanfragen\"\n        },\n        {\n          \"stage\": \"offer\",\n          \"title\": \"Angebot\",\n          \"note\": \"Unverbindlicher Pilotentwurf. Preis und Leistungsumfang nach Abstimmung. Keine Kontakt-, Bestell-, Buchungs- oder Trackingfunktion. QR-Zieladresse nicht verbunden oder geprüft.\"\n        }\n      ]\n    },\n    \"notice\": \"Nur lokale Briefing-Daten. Keine native Verbindung aktiv, keine Freigabe, kein Versand und keine Veröffentlichung.\"\n  },\n  \"native_preview_input_sha256\": \"sha256:e5b40e277e181832e3ed5f5903dbc19adc514011f57cfd197a1298f3d7f32888\",\n  \"external_effect\": false,\n  \"publish_authorized\": false,\n  \"execution_authorized\": false,\n  \"notice\": \"Lokaler Prüfbeleg, keine Signatur oder Freigabe. Original-QR-Webseitenübergabe und separat unverändertes Vorschau-Briefing aufbewahren. Keine Zieladresse, kein Serverauftrag, kein Versand.\",\n  \"integrity_sha256\": \"sha256:d34e7b653a2864d86f0aa74d68fab70319d21dba02ac0d8f7c649ce1c5c98d42\"\n}";
 const base={sector:'industrie',project:'logistik',volume:900,before:12,roi:null,problem:'Wareneingang A & B prüfen.',goal:'Soll-Ist-Abgleich < 5 Minuten.',qr:null};
 const plain=await p.createPilotClientReport(base);
 assert.match(plain.html,/Wareneingang A &amp; B prüfen/);assert.match(plain.html,/Soll-Ist-Abgleich &lt; 5 Minuten/);
 assert.match(plain.html,/Keine validierten Messwerte/);assert.doesNotMatch(plain.html,/Optionale Modellrechnung|Vorgesehener QR-Kundenweg/);assert.match(plain.html,/Unverbindlicher Gesprächsentwurf/);
 assert.equal(plain.external_effect,false);assert.equal(plain.publish_authorized,false);assert.equal(plain.execution_authorized,false);assert.ok(plain.html.includes(plain.sourceHash));
 const roi={protocol:'mos_roi_briefing_v1',authority:'none',effect:'none',input:{volume:900,before:12,after:9,rate:32,monthly:120,setup:2640}};
 const full=await p.createPilotClientReport({...base,roi,qr});assert.match(full.html,/Vollständige Rampenanfragen/);assert.match(full.html,/Lagerleitung/);assert.match(full.html,/1\.320,00/);assert.match(full.html,/Modell, keine gemessene Wirkung/);
 assert.doesNotMatch(full.html,/example\.invalid|https?:\/\/|<script\b|<form\b|<iframe\b/);assert.match(full.html,/\.provenance\{display:none!important\}/);
 assert.notEqual(full.sourceHash,plain.sourceHash);
 for(const wrong of [{...base,problem:'test@example.invalid'},{...base,goal:'x'.repeat(401)},{...base,problem:''},{...base,sector:'unknown'},{...base,volume:901,roi},{...base,qr:qr.replace('local_review_draft','changed')}])await assert.rejects(p.createPilotClientReport(wrong));
 const unknown=await p.createPilotClientReport({...base,volume:null,before:null});assert.match(unknown.html,/Noch zu messen/);
});

test('all existing project areas provide three distinct proposed local tests and preserve selected scope',async()=>{
 const p=await import('./pilot-scope.mjs'),r=await import('./pilot-client-report.mjs'),{PILOT_CRM_PROJECTS}=await import('./pilot-crm-transfer.mjs');
 assert.deepEqual(Object.keys(p.PILOT_TESTS).sort(),Object.keys(PILOT_CRM_PROJECTS).sort());
 for(const key of Object.keys(PILOT_CRM_PROJECTS)){
  const tests=p.PILOT_TESTS[key];assert.equal(tests.length,3);assert.equal(new Set(tests.map(x=>x[0])).size,3);
  const scope=p.pilotScope(key,[tests[2][0],tests[0][0]]);assert.deepEqual(scope.selected,[tests[0][0],tests[2][0]]);
  assert.equal(p.pilotScopeTests(scope).length,2);assert.match(p.formatPilotScope(scope),/noch nicht durchgeführt/);
  assert.throws(()=>p.pilotScope(key,['unknown']));assert.throws(()=>p.pilotScope(key,[tests[0][0],tests[0][0]]));
 }
 const input={sector:'industrie',project:'logistik',volume:24,before:12,roi:null,problem:'Wareneingang prüfen.',goal:'Soll-Ist-Abgleich.',qr:null,scope:{project:'logistik',selected:['wareneingang','uebergabe']}};
 const report=await r.createPilotClientReport(input);assert.match(report.html,/Wareneingang abstimmen/);assert.match(report.html,/Schichtübergabe strukturieren/);assert.doesNotMatch(report.html,/Bestandsabweichung prüfen/);assert.match(report.html,/noch nicht durchgeführt/);assert.match(report.html,/keine Buchung/);
 const blank=await r.createPilotClientReport({...input,scope:null});assert.notEqual(blank.sourceHash,report.sourceHash);assert.doesNotMatch(blank.html,/Wareneingang abstimmen/);
 await assert.rejects(r.createPilotClientReport({...input,project:'web'}));await assert.rejects(r.createPilotClientReport({...input,scope:{project:'logistik',selected:['wareneingang','invalid']}}));
 assert.equal(report.execution_authorized,false);assert.equal(report.external_effect,false);
});

test('manual pilot observation receipt is source-bound, explicit and fail-closed',async()=>{
 const p=await import('./pilot-observations.mjs');
 const source={sector:'industrie',project:'logistik',volume:24,before:12,roi:null,problem:'Wareneingang prüfen.',goal:'Soll-Ist-Abgleich.',qr:null,scope:{project:'logistik',selected:['wareneingang','uebergabe']}};
 const a=[{id:'wareneingang',status:'pass',note:'24 erwartet, 22 erhalten; Differenz sichtbar.'},{id:'uebergabe',status:'unchecked',note:''}];
 const out=await p.makePilotObservationReceipt(source,a);
 assert.equal(out.evidence_kind,'manual_self_report');assert.equal(out.independent_execution_verified,false);assert.equal(out.customer_acceptance,false);assert.equal(out.external_effect,false);assert.equal(out.execution_authorized,false);
 assert.equal(out.rows[0].status,'pass');assert.equal(out.rows[1].status,'unchecked');assert.match(out.source_sha256,/^[a-f0-9]{64}$/);assert.notEqual(out.source_sha256,(await p.makePilotObservationReceipt({...source,volume:25},a)).source_sha256);
 assert.equal((await p.makePilotObservationReceipt(source,[a[0],{...a[1],status:'fail',note:'Eine Testaufgabe fehlt.'}])).rows[1].status,'fail');
 for(const bad of [[{...a[0],note:''},a[1]],[a[0],{...a[1],note:'not observed'}],[{...a[0],note:'user@example.invalid'},a[1]],[a[1],a[0]],[a[0]],[{...a[0],executed:true},a[1]]])await assert.rejects(p.makePilotObservationReceipt(source,bad));
 await assert.rejects(p.makePilotObservationReceipt({...source,scope:null},a));
});

test('printable manual observations show exact selected rows, safe text and no automatic evidence',async()=>{
 const p=await import('./pilot-observations.mjs');
 const source={sector:'industrie',project:'logistik',volume:24,before:12,roi:null,problem:'Vertraulicher Beispielwert A',goal:'Soll-Ist-Abgleich.',qr:null,scope:{project:'logistik',selected:['wareneingang','uebergabe']}};
 const a=[{id:'wareneingang',status:'fail',note:'<img src=x onerror=alert(1)> Differenz.'},{id:'uebergabe',status:'unchecked',note:''}];
 const out=await p.makePilotObservationReport(source,a);
 assert.deepEqual(out.receipt,await p.makePilotObservationReceipt(source,a));
 assert.match(out.html,/Logistik &amp; Warenfluss/);assert.match(out.html,/Nicht bestanden · eigene Beobachtung/);assert.match(out.html,/Noch nicht geprüft/);
 assert.match(out.html,/&lt;img src=x onerror=alert\(1\)&gt; Differenz\./);
 assert.match(out.html,/Manuelle Selbstauskunft/);assert.match(out.html,/kein(?:e|en)? Kundenabnahme/i);assert.match(out.html,/nicht unabhängig geprüft/);
 assert.match(out.html,/\.provenance\{display:none!important\}/);assert.match(out.html,/@page\{size:A4/);
 assert.match(out.html,new RegExp(out.receipt.source_sha256));assert.doesNotMatch(out.html,/Bestandsabweichung prüfen|Vertraulicher Beispielwert A|Soll-Ist-Abgleich\.|<img\b|<script\b|<form\b|<iframe\b|https?:\/\//);
 assert.equal(out.receipt.independent_execution_verified,false);assert.equal(out.receipt.customer_acceptance,false);assert.equal(out.receipt.external_effect,false);
 await assert.rejects(p.makePilotObservationReport(source,[{...a[0],note:'mail@example.invalid'},a[1]]));
});

test('observation report prioritizes failed, unchecked and passed next work without changing the technical receipt',async()=>{
 const p=await import('./pilot-observations.mjs');
 const source={sector:'industrie',project:'logistik',volume:24,before:12,roi:null,problem:'Wareneingang prüfen.',goal:'Soll-Ist-Abgleich.',qr:null,scope:{project:'logistik',selected:['wareneingang','inventur','uebergabe']}};
 const a=[{id:'wareneingang',status:'pass',note:'Differenz sichtbar.'},{id:'inventur',status:'unchecked',note:''},{id:'uebergabe',status:'fail',note:'Dringender Vorgang fehlt.'}];
 const out=await p.makePilotObservationReport(source,a);
 const list=out.html.match(/<section class="followup"[\s\S]*?<\/section>/)[0];
 assert.deepEqual([...list.matchAll(/<li data-status="([^"]+)"><strong>([^<]+)<\/strong>/g)].map(m=>[m[1],m[2]]),[['fail','Schichtübergabe strukturieren'],['unchecked','Bestandsabweichung prüfen'],['pass','Wareneingang abstimmen']]);
 assert.match(list,/Korrekturbedarf klären und erneut prüfen/);assert.match(list,/Testdaten und Freigabe klären/);assert.match(list,/Nachweis gegenprüfen/);
 assert.match(list,/keine Aufgaben erstellt oder abgeschlossen/);assert.doesNotMatch(list,/Dringender Vorgang fehlt|Differenz sichtbar|<input|<button/);
 assert.deepEqual(out.receipt,await p.makePilotObservationReceipt(source,a));
 assert.deepEqual(out.receipt.rows.map(row=>row.status),['pass','unchecked','fail']);assert.equal(out.receipt.customer_acceptance,false);assert.equal(out.receipt.execution_authorized,false);
 assert.match(out.html,/Dringender Vorgang fehlt/);assert.match(out.html,/Differenz sichtbar/);
 const passed=await p.makePilotObservationReport({...source,scope:{project:'logistik',selected:['wareneingang']}},[a[0]]);
 assert.match(passed.html,/<li data-status="pass"><strong>Wareneingang abstimmen<\/strong>/);assert.doesNotMatch(passed.html,/<li data-status="(?:fail|unchecked)"|Bestandsabweichung prüfen|Schichtübergabe strukturieren/);
});
