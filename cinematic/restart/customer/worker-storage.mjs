// V88: server-only PostgreSQL adapter. No credentials, connection or public endpoint.
import {randomUUID} from 'node:crypto';
import {createExecution} from './worker-control.mjs';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const validId=v=>typeof v==='string'&&uuid.test(v);
const deny=()=>{throw Error('Auftragsablage oder Berechtigung nicht bestätigt.')};
function rowOk(r,tenant,id){
 if(!r||!validId(id)||r.id!==id||r.tenantId!==tenant||!validId(r.orderId)||!validId(r.requester)||!validId(r.sessionId)||r.mode!=='local_plan'||!['queued','claimed','running','review_pending','failed','cancelled','uncertain'].includes(r.status)||!Number.isInteger(r.version)||r.version<0||r.version>4||!Array.isArray(r.events)||r.events.length!==r.version+1||!Number.isSafeInteger(r.approvalExpires))deny();
 return r;
}
const liveUser=" and (s.not_after is null or s.not_after>statement_timestamp()) and s.email_confirmed_at is not null and s.is_anonymous=false and s.deleted_at is null and (s.banned_until is null or s.banned_until<=statement_timestamp())";
const scope=session=>" from public.customer_agent_orders o join public.customer_memberships m on m.tenant_id=o.tenant_id join lateral customer_private.runtime_session_identity(m.user_id,"+session+") s on true";
const join=scope("$4::uuid");
const access=" and o.status='draft' and m.active and (m.role='owner' or (m.role='member' and o.created_by=m.user_id))"+liveUser;
const eligible="exists(select 1"+scope("(e.snapshot->>'sessionId')::uuid")+" where o.tenant_id=e.tenant_id and o.id=e.order_id and o.domain=e.snapshot->>'domain' and o.goal=e.snapshot->>'goal' and m.user_id=(e.snapshot->>'requester')::uuid and s.id=(e.snapshot->>'sessionId')::uuid"+access+" and (e.snapshot->>'approvalExpires')::bigint>extract(epoch from statement_timestamp())*1000)";
export function makeWorkerRepository({query,tenantId}){
 if(typeof query!=='function'||!validId(tenantId))deny();
 return {
  async get(id){
   if(!validId(id))deny();
   const r=await query('select snapshot from customer_private.agent_executions where tenant_id=$1 and id=$2',[tenantId,id]);
   if(!Array.isArray(r.rows)||r.rows.length>1)deny();
   return r.rows.length?rowOk(r.rows[0].snapshot,tenantId,id):null;
  },
  async authorize(row){
   rowOk(row,tenantId,row?.id);
   const r=await query('select 1 from customer_private.agent_executions e where e.tenant_id=$1 and e.id=$2 and e.version=$3 and '+eligible,[tenantId,row.id,row.version]);
   return r.rows.length===1;
  },
  async compareAndSwap(id,version,next){
   rowOk(next,tenantId,id);if(!Number.isInteger(version)||next.version!==version+1)deny();
   const sql=[
    "update customer_private.agent_executions e set snapshot=$4::jsonb,version=($4::jsonb->>'version')::integer,status=$4::jsonb->>'status',updated_at=statement_timestamp()",
    "where e.tenant_id=$1 and e.id=$2 and e.version=$3",
    "and (e.snapshot - array['status','version','lease','result','failure','events'])=($4::jsonb - array['status','version','lease','result','failure','events'])",
    "and e.snapshot->'events'=($4::jsonb->'events')-(($4::jsonb->>'version')::integer)",
    "and (case e.status when 'queued' then $4::jsonb->>'status' in ('claimed','cancelled') when 'claimed' then $4::jsonb->>'status' in ('running','failed','cancelled') when 'running' then $4::jsonb->>'status' in ('review_pending','failed','uncertain') else false end)",
    "and (case when $4::jsonb->>'status' in ('claimed','running','review_pending') then "+eligible+" else true end)",
    "and (case when $4::jsonb->>'status' in ('running','review_pending') then (e.snapshot->'lease'->>'until')::bigint>extract(epoch from statement_timestamp())*1000 else true end)",
    'returning id'
   ].join(' ');
   const r=await query(sql,[tenantId,id,version,JSON.stringify(next)]);
   if(!Array.isArray(r.rows)||r.rows.length>1)deny();
   return r.rows.length===1&&r.rows[0].id===id;
  }
 };
}
// authenticate is a trusted backend verifier returning userId, sessionId and token expiry.
export async function registerLocalExecution({query,authenticate,header,request,now=Date.now,makeId=randomUUID}){
 if(typeof query!=='function'||typeof authenticate!=='function'||!request||Object.keys(request).some(k=>!['tenantId','orderId','approved','mode'].includes(k))||request.approved!==true||request.mode!=='local_plan'||!validId(request.tenantId)||!validId(request.orderId))deny();
 const identity=await authenticate(header);
 if(!identity||!validId(identity.userId)||!validId(identity.sessionId)||!Number.isSafeInteger(identity.expiresAt)||identity.expiresAt<=now())deny();
 const params=[request.tenantId,request.orderId,identity.userId,identity.sessionId];
 const where=" where o.tenant_id=$1 and o.id=$2 and m.user_id=$3 and s.id=$4"+access;
 const found=await query('select o.id,o.tenant_id,o.created_by,o.status,o.domain,o.goal,m.role'+join+where,params);
 if(found.rows.length!==1)deny();
 const order=found.rows[0],at=now();
 const row=createExecution(order,{id:makeId(),userId:identity.userId,sessionId:identity.sessionId,tenantId:request.tenantId,orderId:request.orderId,domain:order.domain,goal:order.goal,role:order.role,approved:true,mode:'local_plan',expiresAt:Math.min(identity.expiresAt,at+600000)},at);
 const sql="insert into customer_private.agent_executions(id,tenant_id,order_id,version,status,snapshot) select $5,o.tenant_id,o.id,0,'queued',$6::jsonb"+join+where+" and o.domain=$7 and o.goal=$8 and ($6::jsonb->>'approvalExpires')::bigint>extract(epoch from statement_timestamp())*1000 on conflict do nothing returning id";
 const written=await query(sql,[...params,row.id,JSON.stringify(row),order.domain,order.goal]);
 if(written.rows.length!==1||written.rows[0].id!==row.id)deny();
 return {id:row.id,status:'queued'};
}
