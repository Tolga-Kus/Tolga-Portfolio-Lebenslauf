// V95: durable explicit native customer draft exchange. Server-only.
import {randomUUID} from 'node:crypto';
import {makeWorkerAuthenticator} from './worker-auth.mjs';
import {makeNativeJarvisClient} from './jarvis-native-client.mjs';
import {makeV2Authority,makeV2StepRegistration} from './jarvis-v2-authority.mjs';
import {makeJournalTransport} from './jarvis-v2-transport.mjs';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const validId=v=>typeof v==='string'&&uuid.test(v);
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const bounds={topic:90,audience:120,problem:700,solution:900,offer:600};
const text=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&![...v].some(c=>c.charCodeAt(0)<32||c==='<'||c==='>');
const capabilityId='landing_page.draft.generate';
function inputOk(input){
 if(!object(input))return false;
 for(const [k,v] of Object.entries(input)){
  if(Object.hasOwn(bounds,k)){if(!text(v,bounds[k]))return false}
  else if(k==='benefits'||k==='steps'){if(!Array.isArray(v)||v.length<(k==='benefits'?3:2)||v.length>5||!v.every(x=>text(x,180)))return false}
  else if(k==='pageGoal'){if(!['lead','booking','waitlist'].includes(v))return false}
  else if(k==='businessType'){if(!['b2b','b2c'].includes(v))return false}
  else return false;
 }
 return Buffer.byteLength(JSON.stringify(input))<=12000;
}
const join=" from public.customer_agent_orders o join public.customer_memberships m on m.tenant_id=o.tenant_id join lateral customer_private.runtime_session_identity(m.user_id,$4::uuid) s on true";
const live=" and m.active and (m.role='owner' or (m.role='member' and o.created_by=m.user_id)) and (s.not_after is null or s.not_after>statement_timestamp()) and s.email_confirmed_at is not null and s.is_anonymous=false and s.deleted_at is null and (s.banned_until is null or s.banned_until<=statement_timestamp())";
const where=" where o.tenant_id=$1 and o.id=$2 and m.user_id=$3 and s.id=$4"+live;
const reply=(status,body)=>({status,body});
const denied=()=>reply(403,{error:'Auftrag oder Berechtigung nicht bestätigt.'});
export function makeNativeJarvisService({env,query,resolveCapability,upstream=fetch,now=Date.now,authenticate=makeWorkerAuthenticator({env:{...env,CUSTOMER_WORKER_LOCAL_ENABLED:env.CUSTOMER_JARVIS_NATIVE_ENABLED},upstream,now}),client=makeNativeJarvisClient({env,upstream,now}),makeId=randomUUID,validateDraft}){
 const v2=env.CUSTOMER_JARVIS_PROTOCOL_VERSION==='2',marked=env.CUSTOMER_JARVIS_V2_STORAGE_VERIFIED==='true';
 const protocol=marked?' and a.protocol_version='+(v2?'2':'1'):'';
 const knownProtocol=env.CUSTOMER_JARVIS_PROTOCOL_VERSION===undefined||['1','2'].includes(env.CUSTOMER_JARVIS_PROTOCOL_VERSION);
 const available=knownProtocol&&env.CUSTOMER_JARVIS_NATIVE_ENABLED==='true'&&env.CUSTOMER_JARVIS_NATIVE_STORAGE_VERIFIED==='true'&&env.CUSTOMER_AGENT_QUEUE_RLS_VERIFIED==='true'&&typeof query==='function'&&typeof resolveCapability==='function'&&
  (v2?marked&&env.CUSTOMER_JARVIS_CORE_DESTINATION_VERIFIED==='true'&&env.CUSTOMER_JARVIS_CORE_PROJECT_REF==='auhccyenplvtcxxjicjg'&&/^[a-f0-9]{64}$/.test(env.CUSTOMER_JARVIS_DRAFT_CHANNEL_SECRET||'')&&/^[a-f0-9]{40}$/.test(env.CUSTOMER_JARVIS_CORE_COMMIT||'')&&typeof validateDraft==='function':client.available===true);
 const disabled=()=>reply(503,{error:'Nativer Jarvis nicht freigeschaltet.'});
 async function identity(header,request){
  if(!object(request)||!validId(request.tenantId)||!validId(request.orderId))return null;
  const i=await authenticate(header);
  if(!i||!validId(i.userId)||!validId(i.sessionId)||!Number.isSafeInteger(i.expiresAt)||i.expiresAt<=now())return null;
  return i;
 }
 const params=(r,i)=>[r.tenantId,r.orderId,i.userId,i.sessionId];
 async function history(header,request){
  if(!available)return disabled();
  if(!object(request)||Object.keys(request).some(k=>!['tenantId','orderId'].includes(k)))return reply(400,{error:'Ungültige Anfrage.'});
  try{
   const i=await identity(header,request);if(!i)return denied();
   const p=params(request,i);
   const permitted=await query('select o.id'+join+where,p);if(permitted.rows.length!==1)return denied();
   const r=await query('select a.slot,a.input,r.outcome from customer_private.jarvis_native_approvals a join public.customer_agent_orders o on o.id=a.order_id and o.tenant_id=a.tenant_id join public.customer_memberships m on m.tenant_id=o.tenant_id join lateral customer_private.runtime_session_identity(m.user_id,$4::uuid) s on true left join customer_private.jarvis_native_receipts r on r.approval_id=a.approval_id and r.tenant_id=a.tenant_id and r.order_id=a.order_id'+where+protocol+' order by a.slot desc limit 12',p);
   return reply(200,{tenantId:request.tenantId,orderId:request.orderId,exchanges:r.rows.map(x=>({slot:x.slot,input:x.input,outcome:x.outcome??null,status:x.outcome?.status??'unconfirmed'}))});
  }catch{return reply(503,{error:'Auftragsverlauf nicht bestätigt.'})}
 }
 async function exchange(header,request){
  if(!available)return disabled();
  if(!object(request)||Object.keys(request).some(k=>!['tenantId','orderId','approved','input'].includes(k))||request.approved!==true||!inputOk(request.input))return reply(400,{error:'Explizite Freigabe und gültige Angaben erforderlich.'});
  try{
   const i=await identity(header,request);if(!i)return denied();

   if(v2){
    const auth=()=>authenticate(header),register=makeV2StepRegistration({query,authenticate:auth,resolveCapability,coreCommit:env.CUSTOMER_JARVIS_CORE_COMMIT,makeId,now});
    const saved=await register(request);if(!saved)return reply(409,{error:'Keine neue Freigabe. Status abrufen.'});
    const authorize=makeV2Authority({query,authenticate:auth,resolveCapability,now});
    const transport=makeJournalTransport({enabled:true,projectRef:env.CUSTOMER_JARVIS_CORE_PROJECT_REF,secret:env.CUSTOMER_JARVIS_DRAFT_CHANNEL_SECRET,upstream,authorize,validateDraft,now});
    const verified=await transport.exchangeForUi(saved.stepId);
    if(verified.kind!=='ready')return reply(409,{error:'V2-Austausch nicht bestätigt. Verlauf prüfen; keine Wiederholung.'});
    const fresh=await authorize(saved.stepId);if(!fresh||fresh.order.tenantId!==request.tenantId||fresh.order.id!==request.orderId)throw Error('authority');
    const outcome=verified.outcome;
    const persist="insert into customer_private.jarvis_native_receipts(request_id,approval_id,tenant_id,order_id,status,outcome) select $5,a.approval_id,o.tenant_id,o.id,$6,$7::jsonb"+join+" join customer_private.jarvis_native_approvals a on a.tenant_id=o.tenant_id and a.order_id=o.id"+where+" and o.status='draft' and a.protocol_version=2 and a.approval_id=$5 and a.requester=m.user_id and a.session_id=s.id and a.goal=o.goal and a.expires_at>statement_timestamp() and to_timestamp($8::double precision/1000)>statement_timestamp() and exists(select 1 from customer_private.jarvis_native_capability_grants g where g.tenant_id=o.tenant_id and g.capability_id=a.capability_id and g.core_commit=$9 and g.evidence_hash=$10 and g.core_project_ref='auhccyenplvtcxxjicjg' and g.enabled and g.checked_at<=statement_timestamp() and g.checked_at>statement_timestamp()-interval '24 hours' and g.expires_at>statement_timestamp()) on conflict do nothing returning request_id";
    const stored=await query(persist,[...params(request,i),saved.stepId,outcome.status,JSON.stringify(outcome),i.expiresAt,env.CUSTOMER_JARVIS_CORE_COMMIT,fresh.capability.evidenceHash]);
    if(stored.rows.length!==1||stored.rows[0].request_id!==saved.stepId)throw Error('receipt');
    return reply(200,{tenantId:request.tenantId,orderId:request.orderId,outcome});
   }
   const p=params(request,i);
   const found=await query('select o.id,o.goal'+join+where+" and o.status='draft'",p);if(found.rows.length!==1)return denied();
   const order={id:request.orderId,tenantId:request.tenantId,goal:found.rows[0].goal,capabilityId,mode:'draft_only'};
   const capability=await resolveCapability(request.tenantId,capabilityId);
   if(!capability||capability.tenantId!==request.tenantId||capability.capabilityId!==capabilityId||capability.tenantScoped!==true||capability.evidenceFresh!==true||capability.availability!=='verfügbar'||capability.riskClass!=='draft_only')return denied();
   const approvalId=makeId();if(!validId(approvalId))return denied();
   // Append a new slot atomically. Concurrent submissions collide, never retry automatically.
   const sql="insert into customer_private.jarvis_native_approvals(approval_id,tenant_id,order_id,requester,session_id,capability_id,goal,slot,input,expires_at) select $5,o.tenant_id,o.id,m.user_id,s.id,'landing_page.draft.generate',o.goal,coalesce((select max(a.slot) from customer_private.jarvis_native_approvals a where a.tenant_id=o.tenant_id and a.order_id=o.id),0)+1,$6::jsonb,least(to_timestamp($7::double precision/1000),statement_timestamp()+interval '5 minutes')"+join+where+" and o.status='draft' and o.goal=$8 and to_timestamp($7::double precision/1000)>statement_timestamp() and (select count(*) from customer_private.jarvis_native_approvals a where a.tenant_id=o.tenant_id and a.order_id=o.id)<12 and not exists(select 1 from customer_private.jarvis_native_receipts r where r.tenant_id=o.tenant_id and r.order_id=o.id and r.status='draft_ready') and not exists(select 1 from customer_private.jarvis_native_approvals a where a.tenant_id=o.tenant_id and a.order_id=o.id and not exists(select 1 from customer_private.jarvis_native_receipts r where r.approval_id=a.approval_id))"+(marked?" and not exists(select 1 from customer_private.jarvis_native_approvals a where a.tenant_id=o.tenant_id and a.order_id=o.id and a.protocol_version<>1)":"")+" on conflict do nothing returning approval_id,extract(epoch from expires_at)*1000 as expires_ms";
   const saved=await query(sql,[...p,approvalId,JSON.stringify(request.input),i.expiresAt,order.goal]);
   if(saved.rows.length!==1||saved.rows[0].approval_id!==approvalId)return reply(409,{error:'Keine neue Freigabe. Status abrufen.'});
   const expiresAt=Math.floor(Number(saved.rows[0].expires_ms));
   const approval={id:approvalId,userId:i.userId,tenantId:order.tenantId,orderId:order.id,goal:order.goal,capabilityId,mode:'draft_only',approved:true,expiresAt};
   const outcome=await client.exchange({order,approval,capability,input:request.input});
   if(!outcome||!validId(outcome.requestId)||outcome.approvalId!==approvalId||outcome.tenantId!==order.tenantId||outcome.orderId!==order.id||!['needs_input','draft_ready'].includes(outcome.status))throw Error('response');
   // Recheck identity, membership, saved approval and expiry before persisting returned content.
   const persist="insert into customer_private.jarvis_native_receipts(request_id,approval_id,tenant_id,order_id,status,outcome) select $5,a.approval_id,o.tenant_id,o.id,$6,$7::jsonb"+join+" join customer_private.jarvis_native_approvals a on a.tenant_id=o.tenant_id and a.order_id=o.id"+where+" and o.status='draft' and a.approval_id=$8 and a.requester=m.user_id and a.session_id=s.id and a.goal=o.goal and a.expires_at>statement_timestamp() and to_timestamp($9::double precision/1000)>statement_timestamp()"+protocol+" on conflict do nothing returning request_id";
   const persisted=await query(persist,[...p,outcome.requestId,outcome.status,JSON.stringify(outcome),approvalId,i.expiresAt]);
   if(persisted.rows.length!==1||persisted.rows[0].request_id!==outcome.requestId)throw Error('receipt');
   return reply(200,{tenantId:order.tenantId,orderId:order.id,outcome});
  }catch{return reply(409,{error:'Austausch nicht bestätigt. Auftragsverlauf prüfen; keine automatische Wiederholung.'})}
 }
 return {available,history,exchange};
}
