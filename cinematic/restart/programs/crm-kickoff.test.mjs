import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {demo,kickoffSource,kickoffDraft,KICKOFF_GATES,kickoffReportHtml,offerSource,reviewOfferDraft,printOfferHtml,kickoffTasks,kickoffTasksHtml} from '../../../public/programs/crm.mjs';
test('won-only kickoff is exact-source local draft; no legal or execution authority', async()=>{
 const [proposal,qualified,won]=demo();
 for(const row of [proposal,qualified,{...won,stage:'lead'},{...won,stage:'lost'},{...won,executionAuthorized:true}])await assert.rejects(kickoffDraft(row));
 const draft=await kickoffDraft(won,['scope']);
 assert.equal(draft.sourceRecordJson,kickoffSource(won));
 assert.deepEqual(JSON.parse(draft.sourceRecordJson),won);
 assert.equal(draft.sourceSha256,'sha256:'+createHash('sha256').update(draft.sourceRecordJson).digest('hex'));
 assert.deepEqual(draft.readiness.map(x=>[x.id,x.operatorReviewed]),[['scope',true],['access',false],['commercial',false],['delivery',false]]);
 assert.equal(draft.allChecksMarked,false);
 const all=await kickoffDraft(won,Object.keys(KICKOFF_GATES));
 assert.equal(all.allChecksMarked,true);assert.equal(all.sourceSha256,draft.sourceSha256);
 assert.equal(all.status,'DRAFT_ONLY');assert.equal(all.authority,'none');assert.equal(all.executionAuthorized,false);
 assert.deepEqual(all.effects,{orderCreated:false,invoiceCreated:false,paymentReceived:false,projectStarted:false,sent:false});
 for(const marks of [['scope','scope'],['__proto__'],['unknown'],null])await assert.rejects(kickoffDraft(won,marks));
 assert.notEqual((await kickoffDraft({...won,netCents:won.netCents+1})).sourceSha256,draft.sourceSha256);
});

test('printable project handover is exact-source, escaped, internally estimated and never authorized', async()=>{
const won=demo()[2];const partial=await kickoffDraft({...won,company:'Muster <script>alert("x")</script> & Co',service:'A & B <img src=x>',note:'"nicht versenden" <svg onload=alert(1)>'},['scope']);
const html=await kickoffReportHtml(partial);
assert.match(html,/Unvollständige lokale Prüfung/);assert.match(html,/1 von 4/);
assert.match(html,/Muster &lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt; &amp; Co/);
assert.match(html,/A &amp; B &lt;img src=x&gt;/);
assert.doesNotMatch(html,/<script\b|<img\b|<svg\b|<iframe\b|<form\b/i);
assert.match(html,/500,00/);assert.match(html,/150,00/);assert.match(html,/350,00/);assert.match(html,/kalkuliert|Kalkulierter/);
assert.ok(html.includes(partial.sourceSha256));assert.match(html,/Kein Auftrag, kein Vertrag/);assert.match(html,/Keine Rechnung, keine Zahlung, kein Projektstart/);
assert.match(html,/class="status reviewed">Als geprüft markiert/);assert.equal((html.match(/class="status open">Offen/g)||[]).length,3);
const all=await kickoffDraft(won,Object.keys(KICKOFF_GATES));const complete=await kickoffReportHtml(all);
assert.match(complete,/4 von 4/);assert.match(complete,/Alle Punkte lokal markiert/);assert.match(complete,/kein Freigabenachweis/i);
assert.equal((complete.match(/class="status reviewed">Als geprüft markiert/g)||[]).length,4);
for(const v of [{...partial,sourceRecordJson:partial.sourceRecordJson+' '},{...partial,sourceSha256:'sha256:'+'1'.repeat(64)},{...partial,executionAuthorized:true},{...partial,allChecksMarked:true},{...partial,effects:{...partial.effects,projectStarted:true}},{...partial,unknown:true},{...partial,readiness:[...partial.readiness,{id:'extra',label:'extra',operatorReviewed:true}]},{...partial,readiness:partial.readiness.map((x,i)=>i===0?{...x,label:'falscher Text'}:x)}])await assert.rejects(kickoffReportHtml(v));


});

test('print offer exact selected source, scope, no internal data or authority, and stale/tamper safety', async()=>{
const [proposal,qualified,won]=demo();
const row={...proposal,company:'Muster <script>alert("x")</script> & Co',service:'A & B <img src=x>',note:'INTERNE_NOTIZ_NICHT_EXPORTIEREN',costCents:123456};
const source=offerSource(row);
await assert.rejects(reviewOfferDraft(row,'Keine Freigabe',false,source));
for(const invalid of [{...row,stage:'lead'},{...row,stage:'lost'},won])assert.throws(()=>offerSource(invalid));
const packet=await reviewOfferDraft(row,'Pilot <svg onload=alert(1)>\nUmfang abstimmen',true,source);
assert.equal(packet.sourceSha256,'sha256:'+createHash('sha256').update(source).digest('hex'));
assert.equal(packet.priceConfirmed,false);assert.equal(packet.executionAuthorized,false);assert.ok(Object.values(packet.effects).every(x=>x===false));
assert.doesNotMatch(JSON.stringify(packet),/INTERNE_NOTIZ_NICHT_EXPORTIEREN|123456|costCents/);
const html=await printOfferHtml(row,packet,source);assert.match(html,/Unverbindlicher Angebotsentwurf/);assert.match(html,/Muster &lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt; &amp; Co/);
assert.match(html,/790,00/);assert.match(html,/Preis noch nicht bestätigt/);assert.match(html,/&lt;svg onload=alert\(1\)&gt;/);assert.match(html,/Kein Vertrag/);assert.match(html,/Keine Rechnung, keine Bestellung/);
assert.ok(html.includes(packet.sourceSha256));assert.ok(html.includes(packet.reviewSha256));assert.doesNotMatch(html,/<script\b|<form\b|<img\b|<svg\b|INTERNE_NOTIZ_NICHT_EXPORTIEREN|123456|Deckungsbeitrag|variable Kosten/i);
const blank=await reviewOfferDraft(qualified,'',true,offerSource(qualified));assert.match(await printOfferHtml(qualified,blank,offerSource(qualified)),/Leistungsumfang noch abzustimmen/);
for(const changed of [{...packet,scope:'nachträglich verändert'},{...packet,reviewSha256:'sha256:'+'1'.repeat(64)},{...packet,priceConfirmed:true},{...packet,executionAuthorized:true},{...packet,netCents:1},{...packet,reviewed:false},{...packet,sourceSha256:'sha256:'+'1'.repeat(64)},{...packet,extra:true}])await assert.rejects(printOfferHtml(row,changed,source));
await assert.rejects(printOfferHtml({...row,netCents:row.netCents+100},packet,source));await assert.rejects(printOfferHtml({...row,note:'changed'},packet,source));
await assert.rejects(reviewOfferDraft(row,'x'.repeat(301),true,source));await assert.rejects(reviewOfferDraft(row,'1\n2\n3\n4',true,source));


});

test('open kickoff gates become selected owner-neutral task sheet, with no external action', async()=>{
 const row={...demo()[2],company:'Muster <svg onload=alert(1)>',note:'INTERN_NICHT_EXPORTIEREN'};
 const tasks=[{id:'access',priority:'high',status:'clarify'},{id:'delivery',priority:'normal',status:'waiting'}];
 const packet=await kickoffTasks(row,['scope'],tasks);
 assert.equal(packet.sourceSha256,'sha256:'+createHash('sha256').update(kickoffSource(row)).digest('hex'));
 assert.deepEqual(packet.tasks.map(t=>[t.id,t.priority,t.status]),[['access','high','clarify'],['delivery','normal','waiting']]);
 assert.equal(packet.unselectedOpenCount,1);assert.equal(packet.executionAuthorized,false);assert.equal(packet.authority,'none');
 assert.ok(Object.values(packet.effects).every(v=>v===false));assert.doesNotMatch(JSON.stringify(packet),/INTERN_NICHT_EXPORTIEREN|netCents|costCents/);
 const html=await kickoffTasksHtml(row,['scope'],packet);
 assert.match(html,/Arbeitsliste/);assert.match(html,/Muster &lt;svg onload=alert\(1\)&gt;/);
 assert.match(html,/2 ausgewählt von 3 offenen Punkten/);assert.match(html,/Zugänge/);assert.match(html,/In Klärung/);assert.match(html,/Wartet auf Rückmeldung/);assert.match(html,/Hoch/);
 assert.ok(html.includes(packet.sourceSha256));assert.ok(html.includes(packet.planSha256));assert.match(html,/Keine Aufgabe zugewiesen/);
 assert.doesNotMatch(html,/<svg\b|<form\b|<script\b|INTERN_NICHT_EXPORTIEREN|500,00|150,00/);
 for(const bad of [[],[{...tasks[0],id:'scope'}],[tasks[0],tasks[0]],[{...tasks[0],status:'done'}],[{...tasks[0],priority:'urgent'}],[{...tasks[0],owner:'Person'}]])await assert.rejects(kickoffTasks(row,['scope'],bad));
 for(const changed of [{...packet,executionAuthorized:true},{...packet,sourceSha256:'sha256:'+'1'.repeat(64)},{...packet,planSha256:'sha256:'+'1'.repeat(64)},{...packet,tasks:packet.tasks.map((t,i)=>i===0?{...t,status:'waiting'}:t)}])await assert.rejects(kickoffTasksHtml(row,['scope'],changed));
 await assert.rejects(kickoffTasksHtml({...row,note:'changed'},['scope'],packet));
 await assert.rejects(kickoffTasksHtml(row,['scope','commercial'],packet));
 await assert.rejects(kickoffTasks(row,Object.keys(KICKOFF_GATES),tasks));
});
