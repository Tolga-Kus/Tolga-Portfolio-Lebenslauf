import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareNativeWebsite} from './native-website-handoff.mjs';
import {importProject,generatePage} from '../programs/website-builder.mjs';
import {cinematicPresets} from '../programs/cinematic-scenes.mjs';
const tenantId='11111111-1111-4111-8111-111111111111',orderId='22222222-2222-4222-8222-222222222222',approvalId='33333333-3333-4333-8333-333333333333',requestId='44444444-4444-4444-8444-444444444444';
const payload={payload_type:'landing_page_draft_v1',draft_status:'DRAFT_ONLY',offer_ref:null,claims_verified:false,legal:{order_on_page:false,imprint_url:null,privacy_url:null,withdrawal_url:null},hero:{headline:'Lieferzeiten vergleichen',subheadline:'Abweichungen für Unternehmen erfassen'},problem:'Wartezeiten sind schwer sichtbar.',solution:'Berichte aus Lieferdaten berechnen.',offer_text:'Pilot mit Testdaten.',benefits:['Zeiten vergleichen','Berichte erstellen','Daten prüfen'],cta:{label:'Angebot ansehen'}};
const outcome={tenantId,orderId,approvalId,requestId,status:'draft_ready',reviewRequired:true,productionReady:false,payload};
const opts={tenantId,orderId,brand:'Musterbetrieb'};
test('native draft yields editable builder projects and exact shared renderer output for every layout',()=>{
 for(const layout of ['service','product','funnel',...cinematicPresets.map(p=>'cinematic-'+p.id)]){
  const result=prepareNativeWebsite(outcome,{...opts,layout});
  const page=importProject(result.project);
  assert.equal(page.layout,layout);assert.equal(page.brand,opts.brand);assert.equal(page.offer,payload.offer_text);
  assert.equal(result.html,generatePage(page));assert.equal(result.published,false);assert.equal(result.reviewRequired,true);
  assert.doesNotMatch(result.html,/<script|<form|https?:\/\//i);
 }
});
test('rejects foreign, incomplete, unconfirmed or publication-like drafts without silent truncation',()=>{
 for(const patch of [{tenantId:orderId},{orderId:tenantId},{status:'needs_input'},{productionReady:true},{reviewRequired:false},{approvalId:'invalid'},{payload:{...payload,claims_verified:true}},{payload:{...payload,legal:{...payload.legal,order_on_page:true}}},{payload:{...payload,offer_text:'x'.repeat(401)}},{payload:{...payload,benefits:['A']}}])assert.throws(()=>prepareNativeWebsite({...outcome,...patch},opts));
 for(const patch of [{brand:''},{layout:'unknown'},{theme:'unknown'}])assert.throws(()=>prepareNativeWebsite(outcome,{...opts,...patch}));
});
test('export escapes text, omits correlation ids, and leaves original draft intact',()=>{
 const original=JSON.stringify(outcome);
 const result=prepareNativeWebsite(outcome,{...opts,brand:'<script>test</script>'});
 assert.match(result.html,/&lt;script&gt;test&lt;\/script&gt;/);
 for(const id of [tenantId,orderId,approvalId,requestId]){assert.ok(!result.project.includes(id));assert.ok(!result.html.includes(id))}
 assert.equal(JSON.stringify(outcome),original);
});
