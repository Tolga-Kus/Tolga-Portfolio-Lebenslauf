// Review-only adapter: one fixed atomic statement, no generic SQL API,
// gateway registration, hosted migration or production authority.
// The Core response signs exact request/result bytes, NOT a deployment commit.
import {createHash} from 'node:crypto';
import {verifiedExchangeProvenance} from './jarvis-v2-transport.mjs';
import {validateCustomerLandingDraft} from './jarvis-v2-landing-validator.mjs';
const branded=new WeakSet();
const digest=value=>'sha256:'+createHash('sha256').update(value).digest('hex');
const hash=/^sha256:[a-f0-9]{64}$/;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const validId=x=>typeof x==='string'&&uuid.test(x);
const deny=()=>{throw Error('SOURCE_PROOF_UNCONFIRMED_NO_RETRY')};
// Database hashes derive from postgres's exact persisted JSONB text UTF-8 bytes,
// not JavaScript canonical JSON (the latter is only the signed input protocol).
const SQL=`with locked as materialized (
 select a.approval_id,a.tenant_id,a.order_id,a.requester,a.session_id,a.input,a.expires_at,g.checked_at,g.expires_at as grant_expires_at,g.core_project_ref,g.core_commit,g.evidence_hash
 from customer_private.jarvis_native_approvals a
 join public.customer_agent_orders o on o.id=a.order_id and o.tenant_id=a.tenant_id
 join public.customer_memberships m on m.tenant_id=a.tenant_id and m.user_id=a.requester
 join customer_private.jarvis_native_capability_grants g on g.tenant_id=a.tenant_id and g.capability_id=a.capability_id
 where current_setting('transaction_isolation')='read committed' and a.tenant_id=$1 and a.order_id=$2 and a.requester=$3 and a.session_id=$4::uuid and a.approval_id=$5
 and a.protocol_version=2 and a.capability_id='landing_page.draft.generate' and a.goal=o.goal and o.status='draft'
 and m.active and m.role='owner' and customer_private.jarvis_v2_identity_current(m.user_id,a.session_id)
 and a.approved_at<=clock_timestamp() and a.expires_at>clock_timestamp() and to_timestamp($8::double precision/1000)>clock_timestamp()
 and a.input=$9::jsonb and g.enabled and g.core_project_ref='auhccyenplvtcxxjicjg' and g.core_commit=$10 and g.evidence_hash=$11
 and g.checked_at<=clock_timestamp() and g.checked_at>clock_timestamp()-interval '24 hours' and g.expires_at>clock_timestamp()
 and floor(extract(epoch from a.expires_at)*1000)::bigint=$16::bigint
 and $14::bigint<=$15::bigint and $15::bigint-$14::bigint between 0 and 30000
 and to_timestamp($15::double precision/1000)<=clock_timestamp()
 and to_timestamp($15::double precision/1000)>clock_timestamp()-interval '30 seconds'
 for share of a,o,m,g
), eligible as materialized (
 select * from locked e where e.expires_at>clock_timestamp() and e.grant_expires_at>clock_timestamp()
 and e.checked_at>clock_timestamp()-interval '24 hours'
 and to_timestamp($8::double precision/1000)>clock_timestamp()
 and to_timestamp($15::double precision/1000)>clock_timestamp()-interval '30 seconds'
 and customer_private.jarvis_v2_identity_current(e.requester,e.session_id)
), receipt as (
 insert into customer_private.jarvis_native_receipts(request_id,approval_id,tenant_id,order_id,status,outcome)
 select $5,e.approval_id,e.tenant_id,e.order_id,$6,$7::jsonb from eligible e
 on conflict do nothing returning request_id,approval_id,tenant_id,order_id,status,outcome
), proof as (
 insert into customer_private.ci_v2_source_provenance(request_id,approval_id,tenant_id,order_id,requester,session_id,result_ref,
 core_project_ref,grant_qualified_commit,grant_evidence_hash,request_sha256,response_sha256,request_issued_ms,verified_ms,protocol_version,
 input_pg_sha256,outcome_pg_sha256)
 select r.request_id,r.approval_id,r.tenant_id,r.order_id,e.requester,e.session_id,(r.outcome->>'resultRef')::uuid,
 e.core_project_ref,e.core_commit,e.evidence_hash,$12,$13,$14,$15,2,
 'sha256:'||encode(sha256(convert_to(e.input::text,'UTF8')),'hex'),
 'sha256:'||encode(sha256(convert_to(r.outcome::text,'UTF8')),'hex')
 from receipt r join eligible e on e.approval_id=r.approval_id and e.tenant_id=r.tenant_id and e.order_id=r.order_id
 returning request_id
) select request_id from proof`;
export function isSourceReceiptReview(value){return branded.has(value);}
const DEFINER_SQL='select request_id from customer_private.ci_v2_source_complete($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::uuid,$6::text,$7::jsonb,$8::bigint,$9::jsonb,$10::text,$11::text,$12::text,$13::text,$14::bigint,$15::bigint,$16::bigint)';
export function makeSourceReceiptReview({query,now=Date.now}={}){
 return makeReview(query,now,SQL);
}
// Explicit disposable boundary only; no runtime/gateway registration.
export function makeSourceDefinerReceiptReview({query,now=Date.now}={}){
 return makeReview(query,now,DEFINER_SQL);
}
function makeReview(query,now,statement){
 if(typeof query!=='function'||typeof now!=='function')deny();
 const adapter=Object.freeze({async complete({result,scope,input,grantHash,qualifiedCommit}){
  const p=verifiedExchangeProvenance(result),at=now();
  if(!p||!scope||!['tenantId','orderId','userId','sessionId'].every(k=>validId(scope[k]))||
   !Number.isSafeInteger(scope.expiresAt)||scope.expiresAt<=at||!Number.isSafeInteger(at)||
   p.tenantId!==scope.tenantId||p.orderId!==scope.orderId||p.userId!==scope.userId||p.sessionId!==scope.sessionId||p.qualifiedCommit!==qualifiedCommit||p.requestId!==p.approvalId||
   p.coreProjectRef!=='auhccyenplvtcxxjicjg'||p.grantHash!==grantHash||!hash.test(grantHash)||
   !/^[a-f0-9]{40}$/.test(qualifiedCommit)||p.verifiedAt>at||at-p.verifiedAt>30000||
   p.approvalExpiresAt<=at||p.approvalExpiresAt>scope.expiresAt||!input||typeof input!=='object'||Array.isArray(input))deny();
  const canonical=JSON.stringify(Object.fromEntries(Object.keys(input).sort().map(k=>[k,input[k]])));
  if(digest(canonical)!==p.approvedInputHash||Buffer.byteLength(canonical)>12000)deny();
  // Only fully validated customer landing drafts become render sources.
  // Needs-input, replay and historical receipts cannot become render sources.
  if(result.outcome.status!=='draft_ready'||!validateCustomerLandingDraft(result.outcome.payload,input)||
   result.outcome.productionReady!==false||result.outcome.reviewRequired!==true)deny();
  const outcome={...result.outcome,requestId:p.requestId,resultRef:p.resultRef};
  const values=[scope.tenantId,scope.orderId,scope.userId,scope.sessionId,p.approvalId,outcome.status,
   JSON.stringify(outcome),scope.expiresAt,JSON.stringify(input),qualifiedCommit,grantHash,
   p.requestSha256,p.responseSha256,p.requestIssuedAt,p.verifiedAt,p.approvalExpiresAt];
  let saved;try{saved=await query(statement,values);}catch{deny();}
  const after=now();
  if(!Number.isSafeInteger(after)||after<at||after>=scope.expiresAt||saved?.rows?.length!==1||saved.rows[0].request_id!==p.requestId)deny();
  return outcome;
 }});
 branded.add(adapter);return adapter;
}
