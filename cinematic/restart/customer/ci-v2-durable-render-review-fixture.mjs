// Synthetic admin fixture only; caller supplies disposable CI/PGlite query.
// No network or hosted credentials. Seed trusted independent provenance from
// actual local handshake, never from browser data. Race collision cases may
// deliberately alter fixture candidate IDs to exercise DB uniqueness.
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {pilotInput,pilotPayload} from './jarvis-v2-landing-validator.fixture.mjs';
import {makeLocalRenderApprovalHandshake} from './jarvis-v2-render-approval-handshake.mjs';
export const digest=b=>createHash('sha256').update(b).digest('hex');
const encode=v=>Buffer.from(JSON.stringify(v),'utf8');

export async function seedDurableReview(q,coreCommit,{collisionArtifact=null,collisionVersion=null,invalidHtml=null}={}){
 const [user,session,tenant,order,approval,result,mission,intent]=Array.from({length:8},()=>randomUUID());
 const evidence='1'.repeat(64),scope={tenantId:tenant,userId:user,sessionId:session,orderId:order,approvalId:approval,requestId:approval,missionId:mission,resultRef:result,intentId:intent,stepIndex:1,coreCommit,grantEvidenceHash:evidence};
 await q('insert into auth.users(id) values($1)',[user]);
 await q("insert into auth.sessions(id,user_id,not_after) values($1,$2,clock_timestamp()+interval '10 minutes')",[session,user]);
 await q("insert into public.customer_tenants values($1,'Synthetic durable review')",[tenant]);await q("insert into public.customer_memberships(user_id,tenant_id,role) values($1,$2,'owner')",[user,tenant]);
 await q("insert into public.customer_agent_orders(id,tenant_id,created_by,slot,domain,goal) values($1,$2,$3,1,'logistics','Synthetic durable review')",[order,tenant,user]);
 await q("insert into customer_private.jarvis_native_capability_grants values($1,'landing_page.draft.generate','auhccyenplvtcxxjicjg',$2,$3,clock_timestamp()-interval '1 minute',clock_timestamp()+interval '10 minutes',true)",[tenant,coreCommit,'sha256:'+evidence]);
 const {rows:[dbInput]}=await q("insert into customer_private.jarvis_native_approvals(approval_id,tenant_id,order_id,requester,session_id,capability_id,goal,input,expires_at,protocol_version) values($1,$2,$3,$4,$5,'landing_page.draft.generate','Synthetic durable review',$6::jsonb,clock_timestamp()+interval '3 minutes',2) returning encode(sha256(convert_to(input::text,'UTF8')),'hex') as h",[approval,tenant,order,user,session,JSON.stringify(pilotInput)]);
 const binding={...scope,approvedInputHash:dbInput.h};
 const outcome={status:'draft_ready',tenantId:tenant,orderId:order,approvalId:approval,requestId:approval,resultRef:result,productionReady:false,reviewRequired:true,payload:pilotPayload()};
 await q("insert into customer_private.jarvis_native_receipts(request_id,approval_id,tenant_id,order_id,status,outcome) values($1,$1,$2,$3,'draft_ready',$4::jsonb)",[approval,tenant,order,JSON.stringify(outcome)]);
 const intentExpiresAt=Number((await q("select floor(extract(epoch from clock_timestamp()+interval '4 minutes')*1000)::bigint::text ms")).rows[0].ms);
 const readCurrentOwnerSession=async asked=>{
  assert.deepEqual(asked,binding);
  const {rows}=await q("select m.tenant_id::text as tenant,m.user_id::text as uid,s.id::text as sid,(m.active and m.role='owner' and customer_private.ci_artifact_identity_now(m.user_id,s.id)) as owner,floor(extract(epoch from s.not_after)*1000)::bigint::text as expires from public.customer_memberships m join auth.sessions s on s.user_id=m.user_id where m.tenant_id=$1 and m.user_id=$2 and s.id=$3",[tenant,user,session]);
  if(rows.length!==1)return null;const r=rows[0];return {tenantId:r.tenant,userId:r.uid,sessionId:r.sid,activeOwner:r.owner,sessionExpiresAt:Number(r.expires)};
 };
 const readVerifiedSource=async asked=>{
  assert.deepEqual(asked,binding);
  const {rows}=await q("select convert_to(a.input::text,'UTF8') as input_bytes,convert_to(r.outcome::text,'UTF8') as outcome_bytes,encode(sha256(convert_to(a.input::text,'UTF8')),'hex') as h,a.protocol_version,a.capability_id,floor(extract(epoch from a.expires_at)*1000)::bigint::text as approval,g.enabled,floor(extract(epoch from g.checked_at)*1000)::bigint::text as checked,floor(extract(epoch from g.expires_at)*1000)::bigint::text as grant_expires,g.core_commit,g.evidence_hash from customer_private.jarvis_native_approvals a join customer_private.jarvis_native_receipts r on r.approval_id=a.approval_id and r.tenant_id=a.tenant_id and r.order_id=a.order_id join customer_private.jarvis_native_capability_grants g on g.tenant_id=a.tenant_id and g.capability_id=a.capability_id where a.approval_id=$1 and a.tenant_id=$2 and a.order_id=$3 and a.requester=$4 and a.session_id=$5",[approval,tenant,order,user,session]);
  if(rows.length!==1)return null;const r=rows[0],owner=await readCurrentOwnerSession(asked);if(!owner)return null;
  return {binding:{...scope,approvedInputHash:r.h,coreCommit:r.core_commit,grantEvidenceHash:r.evidence_hash.slice(7)},activeOwner:owner.activeOwner,protocolVersion:r.protocol_version,capability:r.capability_id,grantEnabled:r.enabled,grantCheckedAt:Number(r.checked),sessionExpiresAt:owner.sessionExpiresAt,approvalExpiresAt:Number(r.approval),grantExpiresAt:Number(r.grant_expires),intentExpiresAt,intentState:'pending_review',inputBytes:Buffer.from(r.input_bytes),outcomeBytes:Buffer.from(r.outcome_bytes)};
 };
 const handshake=makeLocalRenderApprovalHandshake({readCurrentOwnerSession,readVerifiedSource});
 const prepared=await handshake.prepare(binding),r=await handshake.beginReview(binding,prepared);
 assert.equal(digest(r.previewBytes),r.descriptor.contentHash);
 assert.equal(digest(r.envelopeBytes),r.reviewDigest);
 const env=JSON.parse(r.envelopeBytes.toString('utf8')),fixtureAltered=collisionArtifact!==null||collisionVersion!==null||invalidHtml!==null;
 if(collisionArtifact!==null)env.descriptor.artifactId=collisionArtifact;
 if(collisionVersion!==null)env.descriptor.versionId=collisionVersion;
 if(invalidHtml!==null){if(!Buffer.isBuffer(invalidHtml)||invalidHtml.length<1)throw Error('Invalid synthetic fixture');env.descriptor.contentHash=digest(invalidHtml);env.descriptor.byteLength=invalidHtml.length}
 const envelopeBytes=fixtureAltered?encode(env):r.envelopeBytes,reviewDigest=digest(envelopeBytes),descriptor=env.descriptor;
 await q('insert into customer_private.ci_dreview_intent values($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,to_timestamp($10::double precision/1000))',[intent,tenant,order,user,session,approval,JSON.stringify(descriptor),env.sourceOutcomeHash,env.grantEvidenceHash,intentExpiresAt]);
 const p={args:[r.reviewId,tenant,order,user,session],scope:[tenant,order,user,session],binding,user,session,tenant,order,intent,approval,review:r.reviewId,descriptor,envelopeBytes,reviewDigest,challenge:r.challenge,html:invalidHtml===null?r.previewBytes:Buffer.from(invalidHtml),
  async decision(word='approve_render'){
   // Actual local handshake output for ordinary fixture cases. An intentional
   // collision or malformed byte probe with admin-seeded changed candidate requires separately
   // built equivalent exact bytes for testing the database uniqueness guard.
   if(!fixtureAltered)return handshake.decide(binding,{reviewId:r.reviewId,reviewDigest:r.reviewDigest,challenge:r.challenge,decision:word});
   const decisionBytes=encode({schemaVersion:1,reviewId:r.reviewId,reviewDigest,decision:word,decidedAt:Date.now()});return {decisionBytes,decisionDigest:digest(decisionBytes)};
  }
 };
 return p;
}
export async function stageOp(q,p,bytes=p.envelopeBytes,dig=p.reviewDigest){return (await q('select customer_private.ci_dreview_stage($1,$2,$3,$4,$5,$6) x',[...p.scope,bytes,dig])).rows[0].x}
export async function decideOp(q,p,d,challenge=p.challenge,dig=p.reviewDigest){return (await q('select customer_private.ci_dreview_decide($1,$2,$3,$4,$5,$6,$7,$8,$9) x',[...p.args,dig,challenge,d.decisionBytes,d.decisionDigest])).rows[0].x}
export async function claimOp(q,p,d,html=p.html,dig=p.reviewDigest){return (await q('select customer_private.ci_dreview_claim($1,$2,$3,$4,$5,$6,$7,$8) x',[...p.args,dig,d.decisionDigest,html])).rows[0].x}
export async function revokeOp(q,p){return (await q('select customer_private.ci_dreview_revoke_review($1,$2,$3,$4,$5,$6) x',[...p.args,p.reviewDigest])).rows[0].x}
export async function readOp(q,p){return (await q('select customer_private.ci_dreview_read_receipt($1,$2,$3,$4,$5,$6) x',[...p.args,p.reviewDigest])).rows[0].x}
