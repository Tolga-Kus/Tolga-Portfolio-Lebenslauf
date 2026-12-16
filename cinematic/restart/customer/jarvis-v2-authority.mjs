// Read-only candidate: reuse existing immutable approval row as one V2 step.
// Requires the separately reviewed protocol marker; V1 approvals never qualify.
// Not registered in the gateway. No new queue, grants, or remote effect.
import {createHash} from 'node:crypto';
import {buildJarvisHandoff} from './jarvis-bridge-contract.mjs';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const id=v=>typeof v==='string'&&uuid.test(v);
const capabilityId='landing_page.draft.generate';
const sql="select a.approval_id,a.tenant_id,a.order_id,a.requester,a.session_id,a.goal,a.input,a.protocol_version, floor(extract(epoch from a.expires_at)*1000)::bigint as expires_ms from customer_private.jarvis_native_approvals a join public.customer_agent_orders o on o.id=a.order_id and o.tenant_id=a.tenant_id join public.customer_memberships m on m.tenant_id=a.tenant_id and m.user_id=a.requester join auth.users u on u.id=m.user_id join auth.sessions s on s.id=a.session_id and s.user_id=u.id where a.approval_id=$1 and a.requester=$2 and a.session_id=$3 and a.protocol_version=2 and a.capability_id='landing_page.draft.generate' and a.goal=o.goal and o.status='draft' and m.active and (m.role='owner' or (m.role='member' and o.created_by=m.user_id)) and u.email_confirmed_at is not null and u.is_anonymous=false and u.deleted_at is null and (u.banned_until is null or u.banned_until<=statement_timestamp()) and (s.not_after is null or s.not_after>statement_timestamp()) and a.expires_at>statement_timestamp()";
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
