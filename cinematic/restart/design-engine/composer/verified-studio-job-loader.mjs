
/** Server-only, read-only verified V2 -> Studio job loader candidate.
 * Default off, no route or runtime registration. No write, credentials,
 * network transport, private artifact grant, provider approval or publication.
 * loadStoredBinding MUST independently load immutable, server-owned scope +
 * design + typed fact-brief approval from an authenticated private repository.
 * No repository is provisioned here; Core selection-only metadata is NOT a
 * stored or approved render binding. Never supply request JSON as the binding.
 */
import {createHash} from 'node:crypto';
import {loadEngine} from './compose.mjs';
import {normalizeProspect,prospectDesignRegistry} from './prospect-brief.mjs';
import {validateCustomerLandingDraft} from '../../customer/jarvis-v2-landing-validator.mjs';
const reviewedRegistryCommit='51c2e885a697e3e7839011328b92d527c852e18c';
const reviewedManifestHash='033d8d2c4e1929e493c3ab9143524425f5f6dff0c22dd0e7b1962cd646bcb95d';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const digest=/^[a-f0-9]{64}$/;
const id=x=>typeof x==='string'&&uuid.test(x);
const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,keys)=>object(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const hash=x=>createHash('sha256').update(x,'utf8').digest('hex');
const canonicalInput=x=>object(x)?JSON.stringify(Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]]))):null;
const scopeKeys=['tenantKind','tenantId','ownerId','requestId','missionId','stepIndex'];
const designKeys=['id','registryVersion','commit','kind','origin','license','registryReviewCommit'];
const equal=(a,b,keys)=>exact(a,keys)&&exact(b,keys)&&keys.every(k=>a[k]===b[k]);
const ordered=(v,keys)=>Object.fromEntries(keys.map(k=>[k,v[k]]));
const cap='landing_page.draft.generate';
const project='auhccyenplvtcxxjicjg';
// Same authority table and scoped membership/session predicates as existing V2 service.
// The exact persisted input and draft_ready receipt are joined on tenant/order/approval.
const sql="select a.slot,a.input,a.approval_id,a.tenant_id,a.order_id,a.requester,a.session_id,floor(extract(epoch from a.expires_at)*1000)::bigint as expires_ms,r.request_id,r.outcome from customer_private.jarvis_native_approvals a join public.customer_agent_orders o on o.id=a.order_id and o.tenant_id=a.tenant_id join public.customer_memberships m on m.tenant_id=a.tenant_id and m.user_id=a.requester join lateral customer_private.runtime_session_identity(m.user_id,$5::uuid) s on s.id=a.session_id join customer_private.jarvis_native_receipts r on r.approval_id=a.approval_id and r.tenant_id=a.tenant_id and r.order_id=a.order_id join customer_private.jarvis_native_capability_grants g on g.tenant_id=a.tenant_id and g.capability_id=a.capability_id where a.approval_id=$1 and a.tenant_id=$2 and a.order_id=$3 and a.requester=$4 and a.session_id=$5 and a.protocol_version=2 and a.capability_id='landing_page.draft.generate' and a.goal=o.goal and o.status='draft' and m.active and (m.role='owner' or (m.role='member' and o.created_by=m.user_id)) and s.id=$5 and s.email_confirmed_at is not null and s.is_anonymous=false and s.deleted_at is null and (s.banned_until is null or s.banned_until<=statement_timestamp()) and (s.not_after is null or s.not_after>statement_timestamp()) and a.approved_at<=statement_timestamp() and a.expires_at>statement_timestamp() and r.request_id=a.approval_id and r.status='draft_ready' and g.enabled and g.core_project_ref=$6 and g.core_commit=$7 and g.evidence_hash=$8 and g.checked_at<=statement_timestamp() and g.checked_at>statement_timestamp()-interval '24 hours' and g.expires_at>statement_timestamp()";
function scopeFrom(a,i,row){
 if(!id(a?.approval?.id)||a.approval.id!==a.step?.requestId||a.step.requestId!==a.step.approvalId||a.approval.userId!==i.userId||a.approval.approved!==true||a.approval.capabilityId!==cap||a.approval.mode!=='draft_only'||a.order?.mode!=='draft_only'||a.order.capabilityId!==cap||a.order.id!==a.step.orderId||a.order.tenantId!==a.step.tenantId||a.approval.tenantId!==a.order.tenantId||a.approval.orderId!==a.order.id||!id(a.order.id)||!id(a.order.tenantId))return null;
 // V2's existing immutable approval slot is 1-based. No silent step-index conversion.
 if(!Number.isSafeInteger(row?.slot)||row.slot<1||row.slot>12)return null;
 return {tenantKind:'customer',tenantId:a.order.tenantId,ownerId:i.userId,requestId:a.step.requestId,missionId:a.order.id,stepIndex:row.slot};
}
function verifiedOutcome(o,scope,input){
 return exact(o,['status','tenantId','orderId','approvalId','requestId','resultRef','productionReady','reviewRequired','payload'])&&
 o.status==='draft_ready'&&o.tenantId===scope.tenantId&&o.orderId===scope.missionId&&o.approvalId===scope.requestId&&o.requestId===scope.requestId&&id(o.resultRef)&&o.productionReady===false&&o.reviewRequired===true&&validateCustomerLandingDraft(o.payload,input);
}
function designFrom(binding,manifest){
 if(hash(JSON.stringify(manifest))!==reviewedManifestHash||!exact(binding,designKeys)||binding.registryVersion!==manifest.schemaVersion||binding.registryReviewCommit!==reviewedRegistryCommit)return null;
 const t=manifest.templates.find(x=>x.id===binding.id);
 if(!t||binding.commit!==t.source.commit||binding.kind!==t.kind||binding.origin!==t.source.repo||binding.license!==t.source.license||binding.license!=='MIT')return null;
 return ordered(binding,designKeys);
}
export function makeVerifiedStudioJobLoader({enabled=false,query,authenticate,loadStoredBinding,coreCommit,registry,now=Date.now}={}){
 const configured=enabled===true&&typeof query==='function'&&typeof authenticate==='function'&&typeof loadStoredBinding==='function'&&typeof now==='function'&&typeof coreCommit==='string'&&/^[a-f0-9]{40}$/.test(coreCommit);
 return async function loadVerifiedJob(authority){
  try{
   if(!configured)return null;
   // Independently verify the current server request session, not a supplied owner.
   const i=await authenticate(),at=now(),a=structuredClone(authority);
   if(!i||!id(i.userId)||!id(i.sessionId)||!Number.isSafeInteger(i.expiresAt)||i.expiresAt<=at||!Number.isSafeInteger(a?.approval?.expiresAt)||a.approval.expiresAt<=at||a.approval.expiresAt>i.expiresAt)return null;
   if(!id(a?.step?.requestId)||!id(a?.order?.tenantId)||!id(a?.order?.id)||a.approval.userId!==i.userId)return null;
   const c=a.capability;
   if(c?.tenantId!==a.order.tenantId||c.capabilityId!==cap||c.tenantScoped!==true||c.evidenceFresh!==true||c.availability!=='verfügbar'||c.riskClass!=='draft_only'||typeof c.evidenceHash!=='string'||!/^sha256:[a-f0-9]{64}$/.test(c.evidenceHash))return null;
   const result=await query(sql,[a.step.requestId,a.order.tenantId,a.order.id,i.userId,i.sessionId,project,coreCommit,c.evidenceHash]);
   if(result?.rows?.length!==1)return null;
   const row=structuredClone(result.rows[0]),scope=scopeFrom(a,i,row);
   if(!scope||row.approval_id!==scope.requestId||row.tenant_id!==scope.tenantId||row.order_id!==scope.missionId||row.requester!==scope.ownerId||row.session_id!==i.sessionId||row.request_id!==scope.requestId||Number(row.expires_ms)!==a.approval.expiresAt||Number(row.expires_ms)<=now())return null;
   const input=canonicalInput(row.input);
   if(!input||Buffer.byteLength(input,'utf8')>12000||input!==canonicalInput(a.input)||a.step.inputHash!=='sha256:'+hash(input)||!verifiedOutcome(row.outcome,scope,row.input))return null;
   const inputHash=a.step.inputHash,coreResultRef=row.outcome.resultRef;
   // Trusted repository has no production implementation in this candidate.
   const bind=await loadStoredBinding({context:structuredClone(scope),inputHash,coreResultRef});
   if(!exact(bind,['schemaVersion','context','design','brief','approvedInputHash','coreResultRef','renderApproval','externalActions','publicationRequiresReview','published'])||bind.schemaVersion!==1||!equal(bind.context,scope,scopeKeys)||bind.approvedInputHash!==inputHash||bind.coreResultRef!==coreResultRef||bind.externalActions!==false||bind.publicationRequiresReview!==true||bind.published!==false)return null;
   const manifest=prospectDesignRegistry(registry??loadEngine().registry),design=designFrom(bind.design,manifest);
   if(!design)return null;
   const facts=normalizeProspect(bind.brief),approval=bind.renderApproval;
   if(facts.template!==design.id||!exact(approval,['approved','approvedBy','approvedAt','expiresAt','briefSha256','designSha256'])||approval.approved!==true||approval.approvedBy!==scope.ownerId||!Number.isSafeInteger(approval.approvedAt)||!Number.isSafeInteger(approval.expiresAt)||approval.approvedAt>now()||approval.approvedAt<0||approval.expiresAt<=now()||approval.expiresAt>a.approval.expiresAt||approval.approvedAt>=approval.expiresAt||!digest.test(approval.briefSha256)||!digest.test(approval.designSha256)||approval.briefSha256!==hash(JSON.stringify(facts))||approval.designSha256!==hash(JSON.stringify(design)))return null;
   // Return only correlated already-validated data for the future private pilot.
   return {inputHash,verifiedOutcome:structuredClone(row.outcome),request:{schemaVersion:1,context:scope,design,brief:facts}};
  }catch{return null}
 };
}
