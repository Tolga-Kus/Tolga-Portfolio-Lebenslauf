import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {demo,kickoffSource,kickoffDraft,KICKOFF_GATES,kickoffReportHtml} from '../../../public/programs/crm.mjs';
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
