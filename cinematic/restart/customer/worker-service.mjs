// V90: synchronous, explicitly approved local planning endpoint; no external actions.
import {randomUUID} from 'node:crypto';
import {registerLocalExecution,makeWorkerRepository} from './worker-storage.mjs';
import {runLocalExecution} from './worker-control.mjs';
import {makeWorkerAuthenticator} from './worker-auth.mjs';
import {executionReceipt} from './execution-receipt.mjs';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const valid=v=>typeof v==='string'&&uuid.test(v);
const reply=(status,body)=>({status,body});
const denied=()=>reply(403,{error:'Auftrag oder Berechtigung nicht bestätigt.'});
export function makeWorkerService({env,query,upstream=fetch,now=Date.now,authenticate=makeWorkerAuthenticator({env,upstream,now})}){
 const available=env.CUSTOMER_WORKER_LOCAL_ENABLED==='true'&&env.CUSTOMER_WORKER_STORAGE_VERIFIED==='true'&&env.CUSTOMER_AGENT_QUEUE_RLS_VERIFIED==='true'&&typeof query==='function';
 let active=0;
 async function read(header,request){
  if(!available)return reply(503,{error:'Lokaler Worker nicht freigeschaltet.'});
  if(!request||Object.keys(request).some(k=>!['tenantId','orderId'].includes(k))||!valid(request.tenantId)||!valid(request.orderId))return reply(400,{error:'Ungültige Auftragsabfrage.'});
  try{
   const identity=await authenticate(header);
   if(!identity||!valid(identity.userId)||!valid(identity.sessionId)||identity.expiresAt<=now())return denied();
   const r=await query("select e.snapshot from customer_private.agent_executions e join public.customer_agent_orders o on o.id=e.order_id and o.tenant_id=e.tenant_id join public.customer_memberships m on m.tenant_id=o.tenant_id join lateral customer_private.runtime_session_identity(m.user_id,$4::uuid) s on true where e.tenant_id=$1 and e.order_id=$2 and m.user_id=$3 and s.id=$4 and m.active and (m.role='owner' or (m.role='member' and o.created_by=m.user_id)) and (s.not_after is null or s.not_after>statement_timestamp()) and s.email_confirmed_at is not null and s.is_anonymous=false and s.deleted_at is null and (s.banned_until is null or s.banned_until<=statement_timestamp())",[request.tenantId,request.orderId,identity.userId,identity.sessionId]);
   if(r.rows.length===0)return reply(200,{tenantId:request.tenantId,orderId:request.orderId,execution:null});
   if(r.rows.length!==1)return denied();
   const s=r.rows[0].snapshot;
   const execution=executionReceipt(s,{tenantId:request.tenantId,orderId:request.orderId,now:now()});
   return reply(200,{tenantId:request.tenantId,orderId:request.orderId,execution});
  }catch{return reply(503,{error:'Auftragsstatus nicht bestätigt.'})}
 }
 async function start(header,request){
  if(!available)return reply(503,{error:'Lokaler Worker nicht freigeschaltet.'});
  if(!request||Object.keys(request).some(k=>!['tenantId','orderId','approved','mode'].includes(k))||!valid(request.tenantId)||!valid(request.orderId)||request.approved!==true||request.mode!=='local_plan')return reply(400,{error:'Explizite Freigabe erforderlich.'});
  if(active>=2)return reply(429,{error:'Worker ausgelastet. Keine automatische Wiederholung.'});
  active++;
  try{
   const lookup={tenantId:request.tenantId,orderId:request.orderId};
   const prior=await read(header,lookup);
   if(prior.status!==200||prior.body.execution!==null)return prior;
   const created=await registerLocalExecution({query,authenticate,header,request,now});
   const repository=makeWorkerRepository({query,tenantId:request.tenantId});
   await runLocalExecution({id:created.id,tenantId:request.tenantId,token:randomUUID(),repository,authorize:r=>repository.authorize(r),now});
   return await read(header,{tenantId:request.tenantId,orderId:request.orderId});
  }catch{
   const existing=await read(header,{tenantId:request.tenantId,orderId:request.orderId});
   if(existing.status===200&&existing.body.execution!==null)return existing;
   return reply(409,{error:'Ausführung nicht bestätigt. Status abrufen; nicht erneut starten.'});
  }
  finally{active--}
 }
 return {available,read,start};
}
