import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {seedSourceBoundary} from './ci-v2-source-boundary-fixture.mjs';
import {makePendingIntentReview} from './jarvis-v2-pending-intent-review.mjs';
import {makeTrustedMurmurLandingPreparer} from './jarvis-v2-trusted-render-preparer.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
export const pendingIntentScope=x=>({tenantId:x.tenant,orderId:x.order,userId:x.user,sessionId:x.session,approvalId:x.approval,expiresAt:x.expires,qualifiedCommit:'b'.repeat(40),grantHash:'sha256:'+'1'.repeat(64)});
export async function seedPlannedStep(query,x,{mission=randomUUID(),stepIndex=3,otherSession=x.session}={}){
  const record={kind:'synthetic_ci_planned_step',missionId:mission,stepIndex,tenantId:x.tenant,orderId:x.order,userId:x.user,sessionId:otherSession,expectedRequestId:x.approval,capabilityId:'landing_page.draft.generate'};
  const raw=Buffer.from((await query("select convert_to(($1::jsonb)::text,'UTF8') bytes",[JSON.stringify(record)])).rows[0].bytes);
  await query('insert into customer_private.ci_v2_fixture_planned_step(mission_id,step_index,tenant_id,order_id,requester,session_id,expected_request_id,plan_bytes,plan_sha256) values($1,$2,$3,$4,$5,$6,$7,$8,$9)',[mission,stepIndex,x.tenant,x.order,x.user,otherSession,x.approval,raw,'sha256:'+hash(raw)]);
  return {mission,stepIndex};
}
export async function checkPendingIntent({query,writer,intent,roleQuery}){
 let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
 const adapter=x=>makePendingIntentReview({query:intent,authenticatedScope:pendingIntentScope(x)}),plan=(x,o)=>seedPlannedStep(query,x,o);
 const a=await seedSourceBoundary(query),p=await plan(a);eq((await a.run(writer)).status,200);
 const reader=adapter(a),row=await reader.issue();eq(row.binding.missionId,p.mission);eq(row.binding.stepIndex,p.stepIndex);eq(row.binding.requestId,a.approval);
 eq(row.binding.resultRef,a.result);
 eq((await query('select slot from customer_private.jarvis_native_approvals where approval_id=$1',[a.approval])).rows[0].slot,1);
 eq(row.binding.stepIndex!==1,true);eq(row.binding.approvedInputHash,hash(row.inputBytes));eq(row.binding.grantEvidenceHash,'1'.repeat(64));eq(row.intentState,'pending_review');
 const second=await reader.readVerifiedSource(row.binding);eq(second.binding,row.binding);eq(second.inputBytes,row.inputBytes);eq(second.outcomeBytes,row.outcomeBytes);
 await assert.rejects(reader.issue());checks++;
 for(const [k,v] of [['missionId',randomUUID()],['stepIndex',2],['intentId',randomUUID()],['sessionId',randomUUID()],['approvedInputHash','0'.repeat(64)],['grantEvidenceHash','2'.repeat(64)]]){await assert.rejects(reader.readVerifiedSource({...row.binding,[k]:v}));checks++;}
 const preparer=makeTrustedMurmurLandingPreparer({readVerifiedSource:reader.readVerifiedSource});
 const prepared=await preparer.prepare(row.binding),rendered=preparer.inspect(prepared,row.binding);
 eq(rendered.receipt.scope.missionId,p.mission);eq(rendered.receipt.scope.stepIndex,p.stepIndex);eq(rendered.renderApprovalIssued,false);eq(rendered.receipt.published,false);eq(rendered.receipt.externalActions,false);
 const b=await seedSourceBoundary(query);eq((await b.run(writer)).status,200);await assert.rejects(adapter(b).issue());checks++;
 await plan(b);await assert.rejects(adapter(b).issue());checks++; // post-source mapping denied
 const c=await seedSourceBoundary(query);await plan(c,{otherSession:randomUUID()});eq((await c.run(writer)).status,200);await assert.rejects(adapter(c).issue());checks++;
 const old=await seedSourceBoundary(query,{legacy:true});await plan(old);eq((await old.run(writer)).status,200);await assert.rejects(adapter(old).issue());checks++;
 const expired=await seedSourceBoundary(query);await plan(expired);eq((await expired.run(writer)).status,200);
 await query("update auth.sessions set not_after=clock_timestamp()-interval '1 second' where id=$1",[expired.session]);await assert.rejects(adapter(expired).issue());checks++;
 await query("update customer_private.jarvis_native_capability_grants set enabled=false where tenant_id=$1",[a.tenant]);await assert.rejects(reader.readVerifiedSource(row.binding));checks++;
 const malformed=await seedSourceBoundary(query);
 await assert.rejects(plan(malformed,{mission:malformed.order}),e=>e.code==='23514');checks++;
 const tampered=await seedSourceBoundary(query);await plan(tampered);
 await assert.rejects(query("update customer_private.ci_v2_fixture_planned_step set plan_sha256=$2 where expected_request_id=$1",[tampered.approval,'sha256:'+'0'.repeat(64)]),e=>e.code==='23514');checks++;
 const foreign=await seedSourceBoundary(query);await assert.rejects(adapter(foreign).readVerifiedSource(row.binding));checks++;
 for(const role of ['anon','authenticated','customer_worker_runtime','customer_jarvis_runtime','ci_v2_source_writer','ci_v2_source_reader','ci_v2_intent_runtime']){
  for(const sql of ['select * from customer_private.ci_v2_pending_source_intent','select * from customer_private.ci_v2_fixture_planned_step','update customer_private.ci_v2_pending_source_intent set state=\'pending_review\'']){
   await assert.rejects(roleQuery(role,sql),e=>e.code==='42501',role+' '+sql);checks++;
  }
 }
 for(const role of ['anon','authenticated','customer_worker_runtime','customer_jarvis_runtime','ci_v2_source_writer','ci_v2_source_reader']){
  await assert.rejects(roleQuery(role,'select * from customer_private.ci_v2_pending_intent_issue(null,null,null,null,null,null,null,null)'),e=>e.code==='42501');checks++;
 }
 return checks;
}
