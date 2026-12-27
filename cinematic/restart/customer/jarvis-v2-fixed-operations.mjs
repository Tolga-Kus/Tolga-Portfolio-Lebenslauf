// Review-only fixed V2 operation adapter. Not wired to gateway, not an authorizer or storage grant.
// A trusted caller supplies independently verified scope/session and an internal SQL port.
// Consumers receive no SQL, pool, service credentials or generic query function.
import {validateCustomerLandingDraft} from './jarvis-v2-landing-validator.mjs';
const SQL=Object.freeze({
  "scopeDraft": "select o.id,o.goal from public.customer_agent_orders o join public.customer_memberships m on m.tenant_id=o.tenant_id where o.tenant_id=$1 and o.id=$2 and m.user_id=$3 and o.status='draft' and m.active and (m.role='owner' or (m.role='member' and o.created_by=m.user_id)) and customer_private.jarvis_v2_identity_current(m.user_id,$4::uuid)",
  "scopeHistory": "select o.id,o.goal from public.customer_agent_orders o join public.customer_memberships m on m.tenant_id=o.tenant_id where o.tenant_id=$1 and o.id=$2 and m.user_id=$3 and m.active and (m.role='owner' or (m.role='member' and o.created_by=m.user_id)) and customer_private.jarvis_v2_identity_current(m.user_id,$4::uuid)",
  "registerApproval": "insert into customer_private.jarvis_native_approvals(approval_id,tenant_id,order_id,requester,session_id,capability_id,goal,slot,input,expires_at,protocol_version) select $5,o.tenant_id,o.id,m.user_id,$4::uuid,'landing_page.draft.generate',o.goal,coalesce((select max(a.slot) from customer_private.jarvis_native_approvals a where a.tenant_id=o.tenant_id and a.order_id=o.id),0)+1,$6::jsonb,least(to_timestamp($7::double precision/1000),statement_timestamp()+interval '5 minutes'),2 from public.customer_agent_orders o join public.customer_memberships m on m.tenant_id=o.tenant_id where o.tenant_id=$1 and o.id=$2 and m.user_id=$3 and o.status='draft' and m.active and (m.role='owner' or (m.role='member' and o.created_by=m.user_id)) and customer_private.jarvis_v2_identity_current(m.user_id,$4::uuid) and o.goal=$8 and to_timestamp($7::double precision/1000)>statement_timestamp() and exists(select 1 from customer_private.jarvis_native_capability_grants g where g.tenant_id=o.tenant_id and g.capability_id='landing_page.draft.generate' and g.core_project_ref='auhccyenplvtcxxjicjg' and g.core_commit=$9 and g.evidence_hash=$10 and g.enabled and g.checked_at<=statement_timestamp() and g.checked_at>statement_timestamp()-interval '24 hours' and g.expires_at>statement_timestamp()) and (select count(*) from customer_private.jarvis_native_approvals a where a.tenant_id=o.tenant_id and a.order_id=o.id)<12 and not exists(select 1 from customer_private.jarvis_native_approvals a where a.tenant_id=o.tenant_id and a.order_id=o.id and (a.protocol_version<>2 or not exists(select 1 from customer_private.jarvis_native_receipts r where r.approval_id=a.approval_id and r.tenant_id=a.tenant_id and r.order_id=a.order_id))) and not exists(select 1 from customer_private.jarvis_native_receipts r where r.tenant_id=o.tenant_id and r.order_id=o.id and r.status='draft_ready') on conflict do nothing returning approval_id",
  "readApproval": "select a.approval_id,a.tenant_id,a.order_id,a.requester,a.session_id,a.goal,a.input,a.protocol_version, floor(extract(epoch from a.expires_at)*1000)::bigint as expires_ms from customer_private.jarvis_native_approvals a join public.customer_agent_orders o on o.id=a.order_id and o.tenant_id=a.tenant_id join public.customer_memberships m on m.tenant_id=a.tenant_id and m.user_id=a.requester where a.approval_id=$1 and a.requester=$2 and a.session_id=$3 and a.protocol_version=2 and a.capability_id='landing_page.draft.generate' and a.goal=o.goal and o.status='draft' and m.active and (m.role='owner' or (m.role='member' and o.created_by=m.user_id)) and customer_private.jarvis_v2_identity_current(m.user_id,a.session_id) and a.expires_at>statement_timestamp() and a.tenant_id=$4::uuid and a.order_id=$5::uuid",
  "scopedGrant": "select g.tenant_id,g.capability_id,g.evidence_hash from customer_private.jarvis_native_capability_grants g join public.customer_agent_orders o on o.tenant_id=g.tenant_id join public.customer_memberships m on m.tenant_id=o.tenant_id where o.tenant_id=$1 and o.id=$2 and m.user_id=$3 and m.active and (m.role='owner' or (m.role='member' and o.created_by=m.user_id)) and customer_private.jarvis_v2_identity_current(m.user_id,$4::uuid) and g.capability_id='landing_page.draft.generate' and g.core_project_ref='auhccyenplvtcxxjicjg' and g.core_commit=$5 and g.enabled and g.checked_at<=statement_timestamp() and g.checked_at>statement_timestamp()-interval '24 hours' and g.expires_at>statement_timestamp()",
  "history": "select a.slot,a.input,r.outcome from customer_private.jarvis_native_approvals a join public.customer_agent_orders o on o.id=a.order_id and o.tenant_id=a.tenant_id join public.customer_memberships m on m.tenant_id=o.tenant_id left join customer_private.jarvis_native_receipts r on r.approval_id=a.approval_id and r.tenant_id=a.tenant_id and r.order_id=a.order_id where o.tenant_id=$1 and o.id=$2 and m.user_id=$3 and m.active and (m.role='owner' or (m.role='member' and o.created_by=m.user_id)) and customer_private.jarvis_v2_identity_current(m.user_id,$4::uuid) and a.protocol_version=2 order by a.slot desc limit 12",
  "completeReceipt": "insert into customer_private.jarvis_native_receipts(request_id,approval_id,tenant_id,order_id,status,outcome) select $5,a.approval_id,o.tenant_id,o.id,$6,$7::jsonb from public.customer_agent_orders o join public.customer_memberships m on m.tenant_id=o.tenant_id join customer_private.jarvis_native_approvals a on a.tenant_id=o.tenant_id and a.order_id=o.id join customer_private.jarvis_native_capability_grants g on g.tenant_id=o.tenant_id and g.capability_id=a.capability_id where o.tenant_id=$1 and o.id=$2 and m.user_id=$3 and m.active and (m.role='owner' or (m.role='member' and o.created_by=m.user_id)) and customer_private.jarvis_v2_identity_current(m.user_id,$4::uuid) and o.status='draft' and a.approval_id=$5 and a.protocol_version=2 and a.capability_id='landing_page.draft.generate' and a.requester=m.user_id and a.session_id=$4::uuid and a.goal=o.goal and a.approved_at<=statement_timestamp() and a.expires_at>statement_timestamp() and to_timestamp($8::double precision/1000)>statement_timestamp() and a.input=$9::jsonb and g.enabled and g.core_project_ref='auhccyenplvtcxxjicjg' and g.core_commit=$10 and g.evidence_hash=$11 and g.checked_at<=statement_timestamp() and g.checked_at>statement_timestamp()-interval '24 hours' and g.expires_at>statement_timestamp() on conflict do nothing returning request_id"
});
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const commit=/^[a-f0-9]{40}$/;
const hash=/^sha256:[a-f0-9]{64}$/;
const id=x=>typeof x==='string'&&uuid.test(x);
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const exact=(x,keys)=>record(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const deny=()=>{throw Error('V2_OPERATION_REJECTED')};
const text=(x,max,empty=false)=>typeof x==='string'&&x.length<=max&&(empty||x.trim().length>0)&&![...x].some(c=>c.charCodeAt(0)<32||c==='<'||c==='>');
// Snapshot data without invoking toJSON or accessors; sparse/extra array members
// and hidden/symbol properties are not JSON data. Trusted callers still must supply
// authenticated server facts; this is not a security sandbox for hostile JS Proxies.
function snapshot(value){
 let nodes=0,bytes=0;
 // Largest valid operation includes a 131072-byte receipt, a 12000-byte
 // approved input and bounded IDs/fields. Reserve a small envelope allowance.
 const charge=n=>{bytes+=n;if(bytes>150000)deny();};
 function chargeString(s,max){
  if(s.length>max)deny();
  // UTF-8 bytes plus JSON quotes/escaping, without allocating a joined string.
  charge(Buffer.byteLength(s)+2);
  for(let i=0;i<s.length;i++){
   const c=s.charCodeAt(i);
   if(c===34||c===92||c===8||c===9||c===10||c===12||c===13)charge(1);
   else if(c<32)charge(5);
   else if(c>=0xd800&&c<=0xdbff){
    const d=s.charCodeAt(i+1);if(d>=0xdc00&&d<=0xdfff)i++;else charge(3);
   }else if(c>=0xdc00&&c<=0xdfff)charge(3);
  }
 }
 function copy(v,depth){
  if(++nodes>10000||depth>16)deny();
  if(v===null||typeof v==='boolean'){charge(v===true?4:5);return v;}
  if(typeof v==='number'){if(!Number.isFinite(v))deny();charge(String(v).length);return v;}
  if(typeof v==='string'){chargeString(v,131072);return v;}
  if(!record(v)&&!Array.isArray(v))deny();
  if(Array.isArray(v)&&Object.getPrototypeOf(v)!==Array.prototype)deny();
  const keys=Reflect.ownKeys(v);
  if(keys.length>1001||keys.some(k=>typeof k!=='string'))deny();
  // Brackets/braces and at most one separator per entry.
  charge(2+keys.length);
  const descriptor=k=>{const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))deny();return d.value;};
  if(Array.isArray(v)){
   if(v.length>1000||keys.length!==v.length+1)deny();
   return Array.from({length:v.length},(_,i)=>copy(descriptor(String(i)),depth+1));
  }
  const out={};
  for(const k of keys){chargeString(k,128);charge(1);Object.defineProperty(out,k,{value:copy(descriptor(k),depth+1),enumerable:true,writable:true,configurable:true});}
  return out;
 }
 return copy(value,0);
}
const bounds={topic:90,audience:120,problem:700,solution:900,offer:600};
const fields=new Set([...Object.keys(bounds),'benefits','steps','pageGoal','businessType']);
function inputJson(x){
 if(!record(x)||Object.keys(x).some(k=>!fields.has(k)))deny();
 for(const [k,v] of Object.entries(x)){
  if(Object.hasOwn(bounds,k)){if(v!==''&&!text(v,bounds[k]))deny();}
  else if(k==='benefits'||k==='steps'){if(!Array.isArray(v)||v.length>5||v.length!==0&&v.length<(k==='benefits'?3:2)||Object.keys(v).length!==v.length||!v.every(y=>text(y,180)))deny();}
  else if(k==='pageGoal'&&!['lead','booking','waitlist'].includes(v)||k==='businessType'&&!['b2b','b2c'].includes(v))deny();
 }
 const raw=JSON.stringify(x);if(Buffer.byteLength(raw)>12000)deny();return raw;
}
function outcomeJson(x,scope,approvalId,input){
 const common=['status','tenantId','orderId','approvalId','requestId','resultRef'];
 if(!record(x)||x.tenantId!==scope.tenantId||x.orderId!==scope.orderId||x.approvalId!==approvalId||x.requestId!==approvalId||!id(x.resultRef))deny();
 if(x.status==='needs_input'){
  if(!exact(x,[...common,'questions'])||!Array.isArray(x.questions)||!x.questions.length||x.questions.length>9||Object.keys(x.questions).length!==x.questions.length||new Set(x.questions.map(q=>q?.field)).size!==x.questions.length||!x.questions.every(q=>exact(q,['field','text'])&&fields.has(q.field)&&text(q.text,500)))deny();
 }else if(!exact(x,[...common,'productionReady','reviewRequired','payload'])||x.status!=='draft_ready'||x.productionReady!==false||x.reviewRequired!==true||!validateCustomerLandingDraft(x.payload,input))deny();
 const raw=JSON.stringify(x);if(Buffer.byteLength(raw)>131072)deny();return raw;
}
export function makeFixedV2Operations({query,trustedScope,now=Date.now}={}){
 trustedScope=snapshot(trustedScope);
 if(typeof query!=='function'||typeof now!=='function'||!exact(trustedScope,['tenantId','orderId','userId','sessionId','expiresAt','coreCommit'])||
 !['tenantId','orderId','userId','sessionId'].every(k=>id(trustedScope[k]))||!Number.isSafeInteger(trustedScope.expiresAt)||typeof trustedScope.coreCommit!=='string'||!commit.test(trustedScope.coreCommit))deny();
 const scope=Object.freeze({...trustedScope}),args=[scope.tenantId,scope.orderId,scope.userId,scope.sessionId];
 return Object.freeze({async execute(name,params={}){
  const at=now();if(!Number.isSafeInteger(at)||scope.expiresAt<=at||typeof name!=='string'||!Object.hasOwn(SQL,name))deny();
  params=snapshot(params);
  let values;
  if(['scopeDraft','scopeHistory','history','scopedGrant'].includes(name)){
   if(!exact(params,[]))deny();values=name==='scopedGrant'?[...args,scope.coreCommit]:[...args];
  }else if(name==='readApproval'){
   if(!exact(params,['approvalId'])||!id(params.approvalId))deny();
   values=[params.approvalId,scope.userId,scope.sessionId,scope.tenantId,scope.orderId];
  }else if(name==='registerApproval'){
   if(!exact(params,['approvalId','input','expiresAt','goal','grantHash'])||!id(params.approvalId)||!Number.isSafeInteger(params.expiresAt)||params.expiresAt<=at||params.expiresAt>Math.min(scope.expiresAt,at+300000)||!text(params.goal,1500)||typeof params.grantHash!=='string'||!hash.test(params.grantHash))deny();
   values=[...args,params.approvalId,inputJson(params.input),params.expiresAt,params.goal,scope.coreCommit,params.grantHash];
  }else if(name==='completeReceipt'){
   if(!exact(params,['approvalId','outcome','input','grantHash'])||!id(params.approvalId)||typeof params.grantHash!=='string'||!hash.test(params.grantHash))deny();
   values=[...args,params.approvalId,params.outcome?.status,outcomeJson(params.outcome,scope,params.approvalId,params.input),scope.expiresAt,inputJson(params.input),scope.coreCommit,params.grantHash];
  }else deny();
  // Only these literal precomputed statements reach the trusted internal port.
  const writing=name==='registerApproval'||name==='completeReceipt';
  const unconfirmed=()=>{throw Error('V2_OPERATION_OUTCOME_UNCONFIRMED_NO_RETRY');};
  let result;
  try{result=await query(SQL[name],values);}catch{if(writing)unconfirmed();deny();}
  // A read must not escape after the bound JWT expires. A write may already
  // be durable; reconcile via a separately authenticated receipt, never retry.
  const after=now();if(!Number.isSafeInteger(after)||after<at||scope.expiresAt<=after){if(writing)unconfirmed();deny();}
  return result;
 }});
}
