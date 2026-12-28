// Fixed, fictional review scenario. No real approval, provider, credentials,
// persistence or public route. Keep the rendered bytes in memory.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {pilotPayload} from './jarvis-v2-landing-validator.fixture.mjs';
import {makeTrustedMurmurLandingPreparer} from './jarvis-v2-trusted-render-preparer.mjs';

const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');

export async function prepareNordsteg(){
 const input={
  topic:'Nordsteg Demo – Schichtübergabe',
  audience:'Lagerteams im Schichtbetrieb',
  problem:'Offene Rückfragen gehen beim Schichtwechsel verloren.',
  solution:'Eine digitale Liste bündelt Aufgaben und Zuständigkeiten.',
  offer:'Fiktiver Pilot für die digitale Schichtübergabe.',
  benefits:['Klare Zuständigkeiten','Gemeinsame Aufgabenliste','Offene Rückfragen','Übergabeprotokoll','Status je Auftrag'],
  steps:['Schicht wählen','Auftrag erfassen','Rückfrage ergänzen','Zuständigkeit klären','Übergabe prüfen'],
  pageGoal:'lead',businessType:'b2b'
 };
 // Reuse the canonical draft-only flags, warnings, quality and CTA.
 const payload=pilotPayload();
 Object.assign(payload,{
  topic_title:input.topic, target_audience:input.audience,
  hero:{headline:input.topic,subheadline:'Für '+input.audience+': '+input.solution,visual_brief:null},
  problem:input.problem, solution:input.solution, offer_text:input.offer,
  benefits:input.benefits.slice(), how_it_works:input.steps.slice(),
  seo:{title:input.topic,meta_description:null}
 });
 payload.word_count=[
  payload.hero.headline,payload.hero.subheadline,payload.problem,payload.solution,
  payload.offer_text,payload.cta.label,...payload.benefits,...payload.how_it_works
 ].join(' ').split(/\s+/).length;

 const t=1900000000000;
 const inputBytes=Buffer.from(JSON.stringify(input,null,1));
 const binding={
  tenantId:id(21),userId:id(22),sessionId:id(23),orderId:id(24),approvalId:id(25),requestId:id(25),
  missionId:id(26),resultRef:id(27),intentId:id(28),stepIndex:1,
  approvedInputHash:sha(inputBytes),coreCommit:'a'.repeat(40),grantEvidenceHash:'b'.repeat(64)
 };
 const outcomeBytes=Buffer.from(JSON.stringify({
  status:'draft_ready', tenantId:binding.tenantId, orderId:binding.orderId, approvalId:binding.approvalId,
  requestId:binding.requestId, resultRef:binding.resultRef, productionReady:false, reviewRequired:true, payload
 }));
 const preparer=makeTrustedMurmurLandingPreparer({
  now:()=>t,
  readVerifiedSource:async asked=>{
   assert.deepEqual(asked,binding);
   return {
    binding:{...binding},activeOwner:true,protocolVersion:2,capability:'landing_page.draft.generate',
    grantEnabled:true,grantCheckedAt:t-1,sessionExpiresAt:t+100,approvalExpiresAt:t+100,
    grantExpiresAt:t+100,intentExpiresAt:t+100,intentState:'pending_review',inputBytes,outcomeBytes
   };
  }
 });
 const token=await preparer.prepare(binding);
 const proof=preparer.inspect(token,binding);
 assert.equal(proof.approvedInputHash,sha(inputBytes));
 assert.equal(proof.sourceOutcomeHash,sha(outcomeBytes));
 assert.equal(proof.receipt.contentHash,sha(proof.bytes));
 assert.equal(proof.renderApprovalIssued,false);
 return {proof,input,payload,binding};
}
