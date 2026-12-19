// Read-only candidate: reuse existing immutable approval row as one V2 step.
// Requires the separately reviewed protocol marker; V1 approvals never qualify.
// Not registered in the gateway. No new queue, grants, or remote effect.
import {createHash} from 'node:crypto';
import {buildJarvisHandoff} from './jarvis-bridge-contract.mjs';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const id=v=>typeof v==='string'&&uuid.test(v);
const capabilityId='landing_page.draft.generate';
const sql="select a.approval_id,a.tenant_id,a.order_id,a.requester,a.session_id,a.goal,a.input,a.protocol_version, floor(extract(epoch from a.expires_at)*1000)::bigint as expires_ms from customer_private.jarvis_native_approvals a join public.customer_agent_orders o on o.id=a.order_id and o.tenant_id=a.tenant_id join public.customer_memberships m on m.tenant_id=a.tenant_id and m.user_id=a.requester join lateral customer_private.runtime_session_identity(m.user_id,a.session_id) s on s.id=a.session_id where a.approval_id=$1 and a.requester=$2 and a.session_id=$3 and a.protocol_version=2 and a.capability_id='landing_page.draft.generate' and a.goal=o.goal and o.status='draft' and m.active and (m.role='owner' or (m.role='member' and o.created_by=m.user_id)) and s.email_confirmed_at is not null and s.is_anonymous=false and s.deleted_at is null and (s.banned_until is null or s.banned_until<=statement_timestamp()) and (s.not_after is null or s.not_after>statement_timestamp()) and a.expires_at>statement_timestamp()";
export function makeV2Authority({query,authenticate,resolveCapability,now=Date.now}={}){
 return async function authorize(stepId){
  try{
   if(!id(stepId)||typeof query!=='function'||typeof authenticate!=='function'||typeof resolveCapability!=='function')return null;
   // Authentication closure is bound to the current server request, not JSON.
   const i=await authenticate(),at=now();
   if(!i||!id(i.userId)||!id(i.sessionId)||!Number.isSafeInteger(i.expiresAt)||i.expiresAt<=at)return null;
   const result=await query(sql,[stepId,i.userId,i.sessionId]);
   if(result?.rows?.length!==1)return null;
   const r=result.rows[0],expiresAt=Number(r.expires_ms);
   if(r.approval_id!==stepId||r.requester!==i.userId||r.session_id!==i.sessionId||r.protocol_version!==2||
      !id(r.tenant_id)||!id(r.order_id)||!Number.isSafeInteger(expiresAt)||expiresAt>i.expiresAt||
      expiresAt<=now()||!r.input||typeof r.input!=='object'||Array.isArray(r.input))return null;
   const input=structuredClone(r.input);
   const capability=await resolveCapability(r.tenant_id,capabilityId);
   const order={id:r.order_id,tenantId:r.tenant_id,goal:r.goal,capabilityId,mode:'draft_only'};
   const approval={id:stepId,userId:i.userId,tenantId:r.tenant_id,orderId:r.order_id,goal:r.goal,capabilityId,mode:'draft_only',approved:true,expiresAt};
   buildJarvisHandoff({order,approval,capability,now:now()});
   const canonical=JSON.stringify(Object.fromEntries(Object.keys(input).sort().map(k=>[k,input[k]])));
   if(Buffer.byteLength(canonical)>12000)return null;
   return {order,approval,capability,step:{requestId:stepId,tenantId:r.tenant_id,orderId:r.order_id,approvalId:stepId,inputHash:'sha256:'+createHash('sha256').update(canonical).digest('hex')},input};
  }catch{return null}
 };
}

// Register one explicitly approved V2 step in the existing immutable approval
// table. Server-only; not wired into the live gateway before schema acceptance.
const scopeJoin=" from public.customer_agent_orders o join public.customer_memberships m on m.tenant_id=o.tenant_id join lateral customer_private.runtime_session_identity(m.user_id,$4::uuid) s on true";
const scopeWhere=" where o.tenant_id=$1 and o.id=$2 and m.user_id=$3 and s.id=$4 and o.status='draft' and m.active and (m.role='owner' or (m.role='member' and o.created_by=m.user_id)) and s.email_confirmed_at is not null and s.is_anonymous=false and s.deleted_at is null and (s.banned_until is null or s.banned_until<=statement_timestamp()) and (s.not_after is null or s.not_after>statement_timestamp())";
const inputBounds={topic:90,audience:120,problem:700,solution:900,offer:600};
const cleanText=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&![...v].some(c=>c.charCodeAt(0)<32||c==='<'||c==='>');
function registrationInput(input){
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const clean={};
 for(const [k,v] of Object.entries(input)){
  if(Object.hasOwn(inputBounds,k)){if(v!==''&&!cleanText(v,inputBounds[k]))return null;clean[k]=v;}
  else if(k==='benefits'||k==='steps'){if(!Array.isArray(v)||v.length>5||v.length!==0&&v.length<(k==='benefits'?3:2)||!v.every(x=>cleanText(x,180)))return null;clean[k]=[...v];}
  else if(k==='pageGoal'&&['lead','booking','waitlist'].includes(v)||k==='businessType'&&['b2b','b2c'].includes(v))clean[k]=v;
  else return null;
 }
 return Buffer.byteLength(JSON.stringify(clean))<=12000?clean:null;
}
export function makeV2StepRegistration({query,authenticate,resolveCapability,coreCommit,makeId,now=Date.now}={}){
 return async function register(request){
  try{
   if(typeof query!=='function'||typeof authenticate!=='function'||typeof resolveCapability!=='function'||typeof makeId!=='function'||typeof coreCommit!=='string'||!/^[a-f0-9]{40}$/.test(coreCommit))return null;
   if(!request||typeof request!=='object'||Array.isArray(request)||Object.keys(request).some(k=>!['tenantId','orderId','approved','input'].includes(k))||request.approved!==true||!id(request.tenantId)||!id(request.orderId))return null;
   const input=registrationInput(request.input);if(!input)return null;
   const i=await authenticate(),at=now();
   if(!i||!id(i.userId)||!id(i.sessionId)||!Number.isSafeInteger(i.expiresAt)||i.expiresAt<=at)return null;
   const args=[request.tenantId,request.orderId,i.userId,i.sessionId];
   const found=await query('select o.id,o.goal'+scopeJoin+scopeWhere,args);
   if(found?.rows?.length!==1||found.rows[0].id!==request.orderId||typeof found.rows[0].goal!=='string')return null;
   const capability=await resolveCapability(request.tenantId,capabilityId);
   if(!capability||typeof capability.evidenceHash!=='string'||!/^sha256:[a-f0-9]{64}$/.test(capability.evidenceHash))return null;
   const approvalId=makeId();if(!id(approvalId))return null;
   const order={id:request.orderId,tenantId:request.tenantId,goal:found.rows[0].goal,capabilityId,mode:'draft_only'};
   const expiresAt=Math.min(i.expiresAt,now()+300000);
   buildJarvisHandoff({order,approval:{id:approvalId,userId:i.userId,tenantId:order.tenantId,orderId:order.id,goal:order.goal,capabilityId,mode:'draft_only',approved:true,expiresAt},capability,now:now()});
   // The insert rechecks the exact live grant and membership in the same SQL
   // statement. Slots retain the existing unique constraint and global limit.
   // Legacy V1 orders are not migrated implicitly. No receipt is forged here.
   const insert="insert into customer_private.jarvis_native_approvals(approval_id,tenant_id,order_id,requester,session_id,capability_id,goal,slot,input,expires_at,protocol_version) select $5,o.tenant_id,o.id,m.user_id,s.id,'landing_page.draft.generate',o.goal,coalesce((select max(a.slot) from customer_private.jarvis_native_approvals a where a.tenant_id=o.tenant_id and a.order_id=o.id),0)+1,$6::jsonb,least(to_timestamp($7::double precision/1000),statement_timestamp()+interval '5 minutes'),2"+scopeJoin+scopeWhere+" and o.goal=$8 and to_timestamp($7::double precision/1000)>statement_timestamp() and exists(select 1 from customer_private.jarvis_native_capability_grants g where g.tenant_id=o.tenant_id and g.capability_id='landing_page.draft.generate' and g.core_project_ref='auhccyenplvtcxxjicjg' and g.core_commit=$9 and g.evidence_hash=$10 and g.enabled and g.checked_at<=statement_timestamp() and g.checked_at>statement_timestamp()-interval '24 hours' and g.expires_at>statement_timestamp()) and (select count(*) from customer_private.jarvis_native_approvals a where a.tenant_id=o.tenant_id and a.order_id=o.id)<12 and not exists(select 1 from customer_private.jarvis_native_approvals a where a.tenant_id=o.tenant_id and a.order_id=o.id and (a.protocol_version<>2 or not exists(select 1 from customer_private.jarvis_native_receipts r where r.approval_id=a.approval_id and r.tenant_id=a.tenant_id and r.order_id=a.order_id))) and not exists(select 1 from customer_private.jarvis_native_receipts r where r.tenant_id=o.tenant_id and r.order_id=o.id and r.status='draft_ready') on conflict do nothing returning approval_id";
   const saved=await query(insert,[...args,approvalId,JSON.stringify(input),expiresAt,order.goal,coreCommit,capability.evidenceHash]);
   if(saved?.rows?.length!==1||saved.rows[0].approval_id!==approvalId)return null;
   return {stepId:approvalId};
  }catch{return null}
 };
}
