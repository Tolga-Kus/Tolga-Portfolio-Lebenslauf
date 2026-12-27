import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {seedSourceBoundary} from './ci-v2-source-boundary-fixture.mjs';
import {seedPlannedStep,pendingIntentScope} from './ci-v2-pending-intent-fixture.mjs';
import {makeDisposableRenderBridge} from './jarvis-v2-disposable-render-bridge.mjs';
import {seedDurableReview,stageOp,decideOp,claimOp,readOp} from './ci-v2-durable-render-review-fixture.mjs';
const digest=b=>createHash('sha256').update(b).digest('hex');
export async function checkRenderBridge({query,writer,intent,renderer,stager,reviewer,roleQuery}){
 let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
 async function setup(options={}){
  const x=await seedSourceBoundary(query,options);if(!options.noPlan)await seedPlannedStep(query,x);
  eq((await x.run(writer)).status,200);
  const bridge=makeDisposableRenderBridge({authenticatedScope:pendingIntentScope(x),intentQuery:intent,rendererQuery:renderer,stagerQuery:stager,reviewerQuery:reviewer});
  return {x,bridge};
 }
 // Preserve existing independent legacy synthetic fixture unchanged.
 const oldStandalone=await seedDurableReview(query,'b'.repeat(40));eq((await stageOp(stager,oldStandalone)).state,'pending_review_fixture');
 const oldDecision=await oldStandalone.decision();eq((await decideOp(reviewer,oldStandalone,oldDecision)).state,'approved_review_fixture');
 eq((await claimOp(stager,oldStandalone,oldDecision)).state,'claimed_review_fixture');eq((await readOp(stager,oldStandalone)).state,'claimed_review_fixture');
 const a=await setup(),r=await a.bridge.begin();eq(r.state,'pending_review_fixture');eq(r.renderApprovalIssued,false);
 eq(r.descriptor.contentHash,digest(r.previewBytes));eq(r.descriptor.approvedInputHash,r.binding.approvedInputHash);
 eq((await query('select count(*)::int n from customer_private.ci_v2_bridge_registration where intent_id=$1',[r.binding.intentId])).rows[0].n,1);
 eq((await query('select count(*)::int n from customer_private.ci_dreview_artifact where review_id=$1',[r.reviewId])).rows[0].n,0);
 await assert.rejects(a.bridge.begin());checks++;
 await assert.rejects(a.bridge.claim());checks++;
 const msg={reviewId:r.reviewId,reviewDigest:r.reviewDigest,challenge:r.challenge,decision:'approve_render'};
 for(const v of [{...msg,challenge:'0'.repeat(64)},{...msg,decision:true},{...msg,reviewDigest:'0'.repeat(64)}]){await assert.rejects(a.bridge.decide(v));checks++;}
 const d=await a.bridge.decide(msg);eq(d.state,'approved_review_fixture');
 await assert.rejects(a.bridge.decide(msg));checks++;
 const c=await a.bridge.claim();eq(c.state,'claimed_review_fixture');eq(c.descriptor,r.descriptor);
 eq(await a.bridge.read(),c);
 const stored=(await query("select encode(sha256(html),'hex') hash,octet_length(html) n from customer_private.ci_dreview_artifact where review_id=$1",[r.reviewId])).rows[0];eq(stored,{hash:r.descriptor.contentHash,n:r.previewBytes.length});
 await assert.rejects(a.bridge.claim());checks++;
 const b=await setup(),rb=await b.bridge.begin();await b.bridge.decide({reviewId:rb.reviewId,reviewDigest:rb.reviewDigest,challenge:rb.challenge,decision:'approve_render'});
 await query('update customer_private.jarvis_native_capability_grants set enabled=false where tenant_id=$1',[b.x.tenant]);
 // Revocation remains independent of expired source/grant.
 eq(await b.bridge.revoke(),true);await assert.rejects(b.bridge.claim());checks++;eq(await b.bridge.read(),null);
 const tamper=await setup(),badBridge=makeDisposableRenderBridge({authenticatedScope:pendingIntentScope(tamper.x),intentQuery:intent,stagerQuery:stager,reviewerQuery:reviewer,rendererQuery:async(sql,values)=>{
  if(sql.includes('ci_v2_bridge_register')){const copy=[...values];copy[11]=Buffer.from(copy[11]);copy[11][0]^=1;return renderer(sql,copy);}return renderer(sql,values);
 }});
 await assert.rejects(badBridge.begin());checks++;
 eq((await query('select count(*)::int n from customer_private.ci_dreview_intent where source_approval_id=$1',[tamper.x.approval])).rows[0].n,0);
 const m=await setup({noPlan:true});await assert.rejects(m.bridge.begin());checks++;
 const old=await setup({legacy:true});await assert.rejects(old.bridge.begin());checks++;
 const reject=await setup(),rr=await reject.bridge.begin();eq((await reject.bridge.decide({reviewId:rr.reviewId,reviewDigest:rr.reviewDigest,challenge:rr.challenge,decision:'reject_render'})).state,'rejected_review_fixture');await assert.rejects(reject.bridge.claim());checks++;
 const change=await setup(),rc=await change.bridge.begin();const dc=await change.bridge.decide({reviewId:rc.reviewId,reviewDigest:rc.reviewDigest,challenge:rc.challenge,decision:'approve_render'});
 // Tamper only synthetic admin test planner timestamp after review approval.
 // Old durable claim directly called by role cannot bypass fresh bridge guard.
 await query("update customer_private.ci_v2_fixture_planned_step set planned_at=clock_timestamp()+interval '1 second' where expected_request_id=$1",[change.x.approval]);
 const directClaim=await stager('select customer_private.ci_dreview_claim($1,$2,$3,$4,$5,$6,$7,$8) x',[rc.reviewId,change.x.tenant,change.x.order,change.x.user,change.x.session,rc.reviewDigest,dc.decisionDigest,rc.previewBytes]);eq(directClaim.rows[0].x,null);
 eq(await change.bridge.revoke(),true);
 for(const role of ['ci_v2_bridge_renderer','ci_v2_intent_runtime','ci_v2_source_writer','ci_v2_source_reader','ci_dreview_stager','ci_dreview_reviewer','anon','authenticated','customer_worker_runtime','customer_jarvis_runtime']){
  for(const sql of ['select * from customer_private.ci_v2_bridge_registration','insert into customer_private.ci_dreview_intent default values','select customer_private.ci_v2_bridge_live(null,null,null,null,null)']){
   await assert.rejects(roleQuery(role,sql),e=>e.code==='42501',role+' '+sql);checks++;
  }
 }
 for(const role of ['ci_v2_intent_runtime','ci_v2_source_writer','ci_v2_source_reader','ci_dreview_stager','ci_dreview_reviewer','anon','authenticated','customer_worker_runtime','customer_jarvis_runtime']){
  await assert.rejects(roleQuery(role,'select customer_private.ci_v2_bridge_register(null,null,null,null,null,null,null,null,null,null,null,null)'),e=>e.code==='42501');checks++;
 }
 return checks;
}
