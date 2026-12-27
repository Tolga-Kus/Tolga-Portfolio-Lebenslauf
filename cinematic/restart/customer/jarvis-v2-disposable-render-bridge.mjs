// Trusted server fixture only. No hosted route, browser approval or real mission.
import {makePendingIntentReview} from './jarvis-v2-pending-intent-review.mjs';
import {makeLocalRenderApprovalHandshake} from './jarvis-v2-render-approval-handshake.mjs';
const ownerSql='select * from customer_private.ci_v2_bridge_owner($1::uuid,$2::uuid,$3::uuid,$4::bigint)';
const registerSql='select customer_private.ci_v2_bridge_register($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::uuid,$6::bigint,$7::text,$8::text,$9::uuid,$10::bytea,$11::text,$12::bytea) x';
const stageSql='select customer_private.ci_dreview_stage($1,$2,$3,$4,$5,$6) x';
const decideSql='select customer_private.ci_dreview_decide($1,$2,$3,$4,$5,$6,$7,$8,$9) x';
const claimSql='select customer_private.ci_dreview_claim($1,$2,$3,$4,$5,$6,$7,$8) x';
const revokeSql='select customer_private.ci_dreview_revoke_review($1,$2,$3,$4,$5,$6) x';
const readSql='select customer_private.ci_dreview_read_receipt($1,$2,$3,$4,$5,$6) x';
const deny=()=>{throw Error('DISPOSABLE_RENDER_BRIDGE_UNCONFIRMED_NO_RETRY')};
const call=async(query,sql,args)=>{const r=await query(sql,args);if(r?.rows?.length!==1)deny();return r.rows[0].x;};
export function makeDisposableRenderBridge({authenticatedScope,intentQuery,rendererQuery,stagerQuery,reviewerQuery,now=Date.now}={}){
 if(![intentQuery,rendererQuery,stagerQuery,reviewerQuery,now].every(f=>typeof f==='function'))deny();
 const s=Object.freeze({...authenticatedScope});
 const source=makePendingIntentReview({query:intentQuery,authenticatedScope:s,now});
 const args=[s.tenantId,s.orderId,s.userId,s.sessionId,s.approvalId,s.expiresAt,s.qualifiedCommit,s.grantHash],scope=args.slice(0,4);
 let binding,review,decision,phase='new';
 const handshake=makeLocalRenderApprovalHandshake({now,readVerifiedSource:source.readVerifiedSource,readCurrentOwnerSession:async wanted=>{
  if(!binding||!['tenantId','userId','sessionId','orderId','approvalId','intentId'].every(k=>wanted[k]===binding[k]))deny();
  const r=await rendererQuery(ownerSql,[s.tenantId,s.userId,s.sessionId,s.expiresAt]);if(r?.rows?.length!==1)deny();
  const x=r.rows[0],expiry=Number(x.session_expires_ms);
  if(!Number.isSafeInteger(expiry)||expiry> s.expiresAt||expiry<=now()||x.tenant_id!==s.tenantId||x.user_id!==s.userId||x.session_id!==s.sessionId)deny();
  return {tenantId:x.tenant_id,userId:x.user_id,sessionId:x.session_id,activeOwner:true,sessionExpiresAt:expiry};
 }});
 const reviewArgs=()=>[review.reviewId,...scope,review.reviewDigest];
 // Only this fixture-owned coordinator calls prepare and beginReview. No
 // descriptor, arbitrary HTML, missionId/stepIndex or caller authority input.
 return Object.freeze({async begin(){
  if(phase!=='new')deny();phase='unconfirmed';
  const original=await source.issue();binding=original.binding;
  const token=await handshake.prepare(binding);review=await handshake.beginReview(binding,token);
  if(await call(rendererQuery,registerSql,[...args,binding.intentId,review.envelopeBytes,review.reviewDigest,review.previewBytes])!==true)deny();
  const staged=await call(stagerQuery,stageSql,[...scope,review.envelopeBytes,review.reviewDigest]);
  if(staged?.state!=='pending_review_fixture'||staged.reviewId!==review.reviewId||staged.reviewDigest!==review.reviewDigest)deny();
  phase='pending';return {reviewId:review.reviewId,reviewDigest:review.reviewDigest,challenge:review.challenge,descriptor:{...review.descriptor},previewBytes:Buffer.from(review.previewBytes),binding:{...binding},state:'pending_review_fixture',localOnly:true,renderApprovalIssued:false};
 },async decide(message){
  if(phase!=='pending')deny();
  // Local branded challenge validates explicit decision, not a boolean or
  // automatically generated acceptance. A failed durable write is unconfirmed.
  const d=await handshake.decide(binding,message);phase='unconfirmed';decision=d;
  const result=await call(reviewerQuery,decideSql,[...reviewArgs(),message.challenge,d.decisionBytes,d.decisionDigest]);
  const expected=message.decision==='approve_render'?'approved_review_fixture':'rejected_review_fixture';
  if(result?.state!==expected||result.decisionDigest!==d.decisionDigest||result.reviewId!==review.reviewId)deny();
  phase=message.decision==='approve_render'?'approved':'rejected';return result;
 },async claim(){
  if(phase!=='approved')deny();
  const local=await handshake.claim(binding,{reviewId:review.reviewId,reviewDigest:review.reviewDigest,decisionDigest:decision.decisionDigest});phase='unconfirmed';
  const saved=await call(stagerQuery,claimSql,[...reviewArgs(),decision.decisionDigest,local.bytes]);
  if(saved?.state!=='claimed_review_fixture'||saved.reviewId!==review.reviewId||saved.decisionDigest!==decision.decisionDigest)deny();
  phase='claimed';return saved;
 },async revoke(){
  if(!['pending','approved'].includes(phase))deny();
  const local=await handshake.revoke(binding,{reviewId:review.reviewId,reviewDigest:review.reviewDigest});phase='unconfirmed';
  if(local.revoked!==true||await call(reviewerQuery,revokeSql,reviewArgs())!==true)deny();phase='revoked';return true;
 },async read(){
  if(!review)deny();return call(stagerQuery,readSql,reviewArgs());
 }});
}
