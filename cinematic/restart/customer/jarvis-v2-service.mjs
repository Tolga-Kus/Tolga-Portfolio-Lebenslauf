// Server-only composition candidate for #671. No gateway registration, env read,
// default network fetch, V1 fallback, role/grant changes, publish or model call.
// The caller must supply a verified dedicated V2 runtime. Full customer
// validation is server-owned; an optional extra server check can only restrict.
import {makeV2Authority,makeV2StepRegistration} from './jarvis-v2-authority.mjs';
import {isSourceReceiptReview} from './jarvis-v2-source-provenance.mjs';
import {makeJournalTransport} from './jarvis-v2-transport.mjs';
import {validateCustomerLandingDraft} from './jarvis-v2-landing-validator.mjs';

const CORE_PROJECT='auhccyenplvtcxxjicjg';
const CAPABILITY='landing_page.draft.generate';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const id=x=>typeof x==='string'&&uuid.test(x);
const record=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,keys)=>record(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const response=(status,body)=>({status,body});
const disabled=()=>response(503,{error:'Nativer Jarvis V2 nicht freigeschaltet.'});
const denied=()=>response(403,{error:'Auftrag oder Berechtigung nicht bestätigt.'});
const conflict=()=>response(409,{error:'Austausch nicht bestätigt. Auftragsverlauf prüfen; keine automatische Wiederholung.'});
const bad=()=>response(400,{error:'Explizite Freigabe und gültige Angaben erforderlich.'});
// The verified JWT's exact session ID is checked by one narrow boolean operation; no Auth row projection.
const join=" from public.customer_agent_orders o join public.customer_memberships m on m.tenant_id=o.tenant_id";
const where=" where o.tenant_id=$1 and o.id=$2 and m.user_id=$3 and m.active and (m.role='owner' or (m.role='member' and o.created_by=m.user_id)) and customer_private.jarvis_v2_identity_current(m.user_id,$4::uuid)";
const params=(r,i)=>[r.tenantId,r.orderId,i.userId,i.sessionId];
const scopedGrant=(r,c)=>c?.tenantId===r.tenantId&&c.capabilityId===CAPABILITY&&c.tenantScoped===true&&c.evidenceFresh===true&&c.availability==='verfügbar'&&c.riskClass==='draft_only'&&typeof c.evidenceHash==='string'&&/^sha256:[a-f0-9]{64}$/.test(c.evidenceHash);
const isOrderRequest=r=>record(r)&&id(r.tenantId)&&id(r.orderId);
const fields=new Set(['topic','audience','problem','solution','offer','benefits','steps','pageGoal','businessType']);
function usableReceipt(o,r,validateDraft,input){
 if(!record(o)||o.tenantId!==r.tenantId||o.orderId!==r.orderId||o.approvalId!==o.requestId||!id(o.requestId)||!id(o.resultRef))return false;
 if(o.status==='needs_input')return exact(o,['status','tenantId','orderId','approvalId','requestId','resultRef','questions'])&&Array.isArray(o.questions)&&o.questions.length>0&&o.questions.length<=9&&new Set(o.questions.map(q=>q?.field)).size===o.questions.length&&o.questions.every(q=>exact(q,['field','text'])&&fields.has(q.field)&&typeof q.text==='string'&&q.text.trim()&&q.text.length<=500);
 return exact(o,['status','tenantId','orderId','approvalId','requestId','resultRef','productionReady','reviewRequired','payload'])&&o.status==='draft_ready'&&o.productionReady===false&&o.reviewRequired===true&&o.payload?.payload_type==='landing_page_draft_v1'&&o.payload.draft_status==='DRAFT_ONLY'&&o.payload.offer_ref===null&&o.payload.claims_verified===false&&o.payload.legal?.order_on_page===false&&validateCustomerLandingDraft(o.payload,input)&&validateDraft(structuredClone(o.payload))===true;
}

export function makeNativeV2Service({enabled=false,projectRef,secret,coreCommit,query,authenticate,resolveCapability,upstream,validateDraft=()=>true,now=Date.now,makeId,sourceReceiptReview}={}){
 const available=enabled===true&&projectRef===CORE_PROJECT&&typeof secret==='string'&&/^[a-f0-9]{64}$/.test(secret)&&typeof coreCommit==='string'&&/^[a-f0-9]{40}$/.test(coreCommit)&&
 (sourceReceiptReview===undefined||isSourceReceiptReview(sourceReceiptReview))&&
 [query,authenticate,resolveCapability,upstream,validateDraft,now,makeId].every(f=>typeof f==='function');
 async function identity(header){
  const i=await authenticate(header);
  return i&&id(i.userId)&&id(i.sessionId)&&Number.isSafeInteger(i.expiresAt)&&i.expiresAt>now()?i:null;
 }
 async function scope(i,r,draft){
  const found=await query('select o.id,o.goal'+join+where+(draft?" and o.status='draft'":''),params(r,i));
  return found?.rows?.length===1&&found.rows[0].id===r.orderId;
 }
 async function history(header,request){
  if(!available)return disabled();
  if(!exact(request,['tenantId','orderId'])||!isOrderRequest(request))return bad();
  try{
   const i=await identity(header);
   if(!i||!await scope(i,request,false))return denied();
   // History exposes only V2 receipts via a fresh scoped membership read; V1
   // remains separate even if its old receipt rows are present in storage.
   const rows=await query('select a.slot,a.input,r.outcome from customer_private.jarvis_native_approvals a join public.customer_agent_orders o on o.id=a.order_id and o.tenant_id=a.tenant_id join public.customer_memberships m on m.tenant_id=o.tenant_id left join customer_private.jarvis_native_receipts r on r.approval_id=a.approval_id and r.tenant_id=a.tenant_id and r.order_id=a.order_id'+where+' and a.protocol_version=2 order by a.slot desc limit 12',params(request,i));
   if(!Array.isArray(rows?.rows)||rows.rows.length>12)throw Error('history');
   const exchanges=rows.rows.map(x=>({slot:x.slot,input:x.input,outcome:x.outcome??null,status:x.outcome?.status??'unconfirmed'}));
   if(exchanges.some((x,i)=>!Number.isInteger(x.slot)||x.slot!==exchanges.length-i||!record(x.input)||x.outcome!==null&&!usableReceipt(x.outcome,request,validateDraft,x.input)))throw Error('history');
   return response(200,{tenantId:request.tenantId,orderId:request.orderId,exchanges});
  }catch{return response(503,{error:'Auftragsverlauf nicht bestätigt.'})}
 }
 async function exchange(header,request){
  if(!available)return disabled();
  if(!exact(request,['tenantId','orderId','approved','input'])||!isOrderRequest(request)||request.approved!==true||!record(request.input))return bad();
  try{
   const r=structuredClone(request);
   const i=await identity(header);if(!i||!await scope(i,r,true))return denied();
   const grant=await resolveCapability(r.tenantId,CAPABILITY);if(!scopedGrant(r,grant))return denied();
   // Request-bound authentication, never a browser authority or step ID.
   const authenticateCurrent=async()=>{const x=await identity(header);return x&&x.userId===i.userId&&x.sessionId===i.sessionId?x:null;};
   const register=makeV2StepRegistration({query,authenticate:authenticateCurrent,resolveCapability,coreCommit,makeId,now});
   const registered=await register(r);if(!id(registered?.stepId))return conflict();
   const stepId=registered.stepId; // One immutable approval is one V2 request.
   const authorize=makeV2Authority({query,authenticate:authenticateCurrent,resolveCapability,now});
   // Pin the exact currently qualified grant and immutable approved input
   // across every independent authorization read. The full customer validator
   // uses the persisted approval, not browser input or a permissive callback.
   let bound=null;
   const authorizeBound=async id=>{
    const a=await authorize(id);
    if(!a||!scopedGrant(r,a.capability)||a.capability.evidenceHash!==grant.evidenceHash)return null;
    if(bound&&(a.step.inputHash!==bound.inputHash||a.approval.expiresAt!==bound.expiresAt||a.approval.userId!==bound.userId||a.order.goal!==bound.goal))return null;
    if(!bound)bound={input:structuredClone(a.input),inputHash:a.step.inputHash,expiresAt:a.approval.expiresAt,userId:a.approval.userId,goal:a.order.goal};
    return a;
   };
   const boundValidator=payload=>!!bound&&validateCustomerLandingDraft(payload,bound.input)&&validateDraft(structuredClone(payload))===true;
   const transport=makeJournalTransport({enabled:true,projectRef,secret,upstream,authorize:authorizeBound,validateDraft:boundValidator,now,provenanceScope:{userId:i.userId,sessionId:i.sessionId,qualifiedCommit:coreCommit}});
   const result=await transport.exchange(stepId); // Signed V2 only; no retry.
   if(result?.kind!=='ready'||!id(result.resultRef))return conflict();
   const auth=await authorizeBound(stepId),current=await identity(header);
   if(!auth||!current||auth.approval.userId!==current.userId||current.userId!==i.userId||current.sessionId!==i.sessionId||
     auth.order.tenantId!==r.tenantId||auth.order.id!==r.orderId||auth.approval.id!==stepId||!scopedGrant(r,auth.capability))return conflict();
   const o=result.outcome;
   if(!o||o.tenantId!==r.tenantId||o.orderId!==r.orderId||o.approvalId!==stepId||!['needs_input','draft_ready'].includes(o.status))return conflict();
   // Insert only the original signed Core result. Scope, active session,
   // exact persisted input, fresh pinned grant and expiry are checked again
   // atomically; an unconfirmed insert is NOT an execution receipt.
   const outcome={...o,requestId:stepId,resultRef:result.resultRef};
   // Explicit disposable review adapter only; hosted startup never supplies
   // it. Needs-input receipts retain the existing non-render behavior.
   if(sourceReceiptReview&&o.status==='draft_ready'){
    const persisted=await sourceReceiptReview.complete({result,scope:{tenantId:r.tenantId,orderId:r.orderId,userId:current.userId,sessionId:current.sessionId,expiresAt:current.expiresAt},input:auth.input,grantHash:auth.capability.evidenceHash,qualifiedCommit:coreCommit});
    return response(200,{tenantId:r.tenantId,orderId:r.orderId,outcome:persisted});
   }
   const sql="insert into customer_private.jarvis_native_receipts(request_id,approval_id,tenant_id,order_id,status,outcome) select $5,a.approval_id,o.tenant_id,o.id,$6,$7::jsonb"+join+
     " join customer_private.jarvis_native_approvals a on a.tenant_id=o.tenant_id and a.order_id=o.id join customer_private.jarvis_native_capability_grants g on g.tenant_id=o.tenant_id and g.capability_id=a.capability_id"+where+
     " and o.status='draft' and a.approval_id=$5 and a.protocol_version=2 and a.capability_id='landing_page.draft.generate' and a.requester=m.user_id and a.session_id=$4::uuid and a.goal=o.goal and a.approved_at<=statement_timestamp() and a.expires_at>statement_timestamp() and to_timestamp($8::double precision/1000)>statement_timestamp() and a.input=$9::jsonb and g.enabled and g.core_project_ref='auhccyenplvtcxxjicjg' and g.core_commit=$10 and g.evidence_hash=$11 and g.checked_at<=statement_timestamp() and g.checked_at>statement_timestamp()-interval '24 hours' and g.expires_at>statement_timestamp() on conflict do nothing returning request_id";
   const saved=await query(sql,[...params(r,current),stepId,o.status,JSON.stringify(outcome),current.expiresAt,JSON.stringify(auth.input),coreCommit,auth.capability.evidenceHash]);
   if(saved?.rows?.length!==1||saved.rows[0].request_id!==stepId)return conflict();
   return response(200,{tenantId:r.tenantId,orderId:r.orderId,outcome});
  }catch{return conflict()}
 }
 return {available,history,exchange};
}
