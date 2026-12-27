// Synthetic disposable fixture, no real tenant/account/token, no hosted DB.
import assert from 'node:assert/strict';
import {randomUUID,createHash,createHmac} from 'node:crypto';
import {makeNativeV2Service} from './jarvis-v2-service.mjs';
import {makeSourceReceiptReview} from './jarvis-v2-source-provenance.mjs';
import {pilotInput,pilotPayload} from './jarvis-v2-landing-validator.fixture.mjs';
const commit='b'.repeat(40),grant='sha256:'+'1'.repeat(64),secret='22'.repeat(32);
const digest=x=>'sha256:'+createHash('sha256').update(x).digest('hex');
const sign=(direction,s)=>createHmac('sha256',Buffer.from(secret,'hex')).update('mos-customer-draft-v2:'+direction+'\n'+s).digest('hex');
export async function checkSourceProvenance({query,exec}){
 let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
 const proof=p=>query('select * from customer_private.ci_v2_source_provenance where request_id=$1',[p.approval]);
 const receipt=p=>query('select * from customer_private.jarvis_native_receipts where request_id=$1',[p.approval]);
 async function setup({mode='owner',fault=null,old=false,review=true}={}){
  const p={user:randomUUID(),session:randomUUID(),tenant:randomUUID(),order:randomUUID(),approval:randomUUID(),result:randomUUID()};
  await query('insert into auth.users(id) values($1)',[p.user]);
  await query('insert into auth.sessions(id,user_id) values($1,$2)',[p.session,p.user]);
  await query("insert into public.customer_tenants(id,name) values($1,'Synthetic source review')",[p.tenant]);
  await query('insert into public.customer_memberships(user_id,tenant_id,role) values($1,$2,$3)',[p.user,p.tenant,mode]);
  await query("insert into public.customer_agent_orders(id,tenant_id,created_by,slot,domain,goal) values($1,$2,$3,1,'logistics','CI source proof')",[p.order,p.tenant,p.user]);
  await query("insert into customer_private.jarvis_native_capability_grants(tenant_id,capability_id,core_project_ref,core_commit,evidence_hash,checked_at,expires_at,enabled) values($1,'landing_page.draft.generate','auhccyenplvtcxxjicjg',$2,$3,statement_timestamp()-interval '1 minute',statement_timestamp()+interval '10 minutes',true)",[p.tenant,commit,grant]);
  let upstream=0,rawRequest,rawResponse,authExpiry=Date.now()+240000;
  const authenticate=async h=>h==='synthetic bearer'?{userId:p.user,sessionId:p.session,expiresAt:authExpiry}:null;
  const cap=async(t,c)=>{
   const {rows:[r]}=await query('select evidence_hash,enabled from customer_private.jarvis_native_capability_grants where tenant_id=$1',[t]);
   return r?.enabled?{tenantId:t,capabilityId:c,tenantScoped:true,evidenceFresh:true,availability:'verfügbar',riskClass:'draft_only',evidenceHash:r.evidence_hash}:null;
  };
  if(old){
   await query("insert into customer_private.jarvis_native_approvals(approval_id,tenant_id,order_id,requester,session_id,capability_id,goal,input,expires_at,protocol_version) values($1,$2,$3,$4,$5,'landing_page.draft.generate','CI source proof',$6::jsonb,clock_timestamp()+interval '2 minutes',1)",[p.approval,p.tenant,p.order,p.user,p.session,JSON.stringify(pilotInput)]);
  }
  const sourceReceiptReview=review?makeSourceReceiptReview({query:async(sql,args)=>{
   if(fault==='late_session')await query("update auth.sessions set not_after=clock_timestamp()-interval '1 second' where id=$1",[p.session]);
   if(fault==='late_grant')await query('update customer_private.jarvis_native_capability_grants set enabled=false where tenant_id=$1',[p.tenant]);
   if(fault==='late_member')await query("update public.customer_memberships set role='member' where tenant_id=$1",[p.tenant]);
   if(fault==='late_input')await query("update customer_private.jarvis_native_approvals set input=jsonb_set(input,'{topic}','\"Changed\"') where approval_id=$1",[p.approval]);
   if(fault==='late_expiry')await query("update customer_private.jarvis_native_approvals set approved_at=clock_timestamp()-interval '4 minutes',expires_at=clock_timestamp()-interval '1 second' where approval_id=$1",[p.approval]);
   return query(sql,args);
  }}):undefined;
  const service=makeNativeV2Service({enabled:true,projectRef:'auhccyenplvtcxxjicjg',secret,coreCommit:commit,query,authenticate,resolveCapability:cap,sourceReceiptReview,makeId:()=>p.approval,upstream:async(_url,o)=>{
   upstream++;rawRequest=o.body;eq(o.headers['x-mos-customer-signature'],sign('request',rawRequest));
   const q=JSON.parse(rawRequest);
   const payload=pilotPayload();if(fault==='tampered_payload')payload.hero.headline='Changed input';
   const outcome={status:'draft_ready',tenantId:q.tenantId,orderId:q.orderId,approvalId:q.approvalId,productionReady:false,reviewRequired:true,payload};
   rawResponse=JSON.stringify({version:2,requestId:q.requestId,issuedAt:q.issuedAt,requestHash:digest(rawRequest),result:{kind:'ready',resultRef:p.result,replayed:fault==='replayed',outcome}});
   if(fault==='grant')await query("update customer_private.jarvis_native_capability_grants set evidence_hash=$2 where tenant_id=$1",[p.tenant,'sha256:'+'2'.repeat(64)]);
   if(fault==='session')await query("update auth.sessions set not_after=clock_timestamp()-interval '1 second' where id=$1",[p.session]);
   if(fault==='stale')authExpiry=Date.now()-1;
   return new Response(rawResponse,{headers:{'content-type':'application/json','x-mos-customer-signature':fault==='signature'?'0'.repeat(64):sign('response',rawResponse)}});
  }});
  return {...p,run:()=>service.exchange('synthetic bearer',{tenantId:p.tenant,orderId:p.order,approved:true,input:pilotInput}),record:()=>({rawRequest,rawResponse,upstream})};
 }
 const a=await setup(),good=await a.run();eq(good.status,200);eq(good.body.outcome.resultRef,a.result);eq(Object.keys(good.body).sort(),['orderId','outcome','tenantId']);
 const {rows:[row]}=await proof(a);eq(row.requester,a.user);eq(row.session_id,a.session);eq(row.result_ref,a.result);eq(row.grant_qualified_commit,commit);eq(row.grant_evidence_hash,grant);
 const wire=a.record();eq(row.request_sha256,digest(wire.rawRequest));eq(row.response_sha256,digest(wire.rawResponse));
 const {rows:[pg]}=await query('select a.input::text as input,r.outcome::text as outcome from customer_private.jarvis_native_approvals a join customer_private.jarvis_native_receipts r using(approval_id) where a.approval_id=$1',[a.approval]);
 eq(row.input_pg_sha256,digest(Buffer.from(pg.input,'utf8')));eq(row.outcome_pg_sha256,digest(Buffer.from(pg.outcome,'utf8')));eq(row.protocol_version,2);
 eq(Object.keys(row).filter(k=>/secret|signature|token|raw|bearer/.test(k)),[]);
 eq((await a.run()).status,409);eq(a.record().upstream,1);
 for(const fault of ['signature','tampered_payload','replayed','session','stale','grant','late_session','late_grant','late_member','late_input','late_expiry']){
  const p=await setup({fault});eq((await p.run()).status,409);eq((await proof(p)).rows.length,0);eq((await receipt(p)).rows.length,0);
 }
 const member=await setup({mode:'member'});eq((await member.run()).status,409);eq((await proof(member)).rows.length,0);eq((await receipt(member)).rows.length,0);
 const old=await setup({old:true});eq((await old.run()).status,409);eq(old.record().upstream,0);eq((await proof(old)).rows.length,0);
 const prior=await setup({review:false});eq((await prior.run()).status,200);eq((await receipt(prior)).rows.length,1);eq((await proof(prior)).rows.length,0);eq((await prior.run()).status,409);eq((await proof(prior)).rows.length,0);
 // A sidecar insert error must roll back receipt in the SAME statement.
 const rollback=await setup();await exec("create function customer_private.ci_fail_source() returns trigger language plpgsql as $$ begin raise exception 'synthetic failure'; end $$;create trigger ci_fail_source before insert on customer_private.ci_v2_source_provenance for each row execute function customer_private.ci_fail_source()");
 eq((await rollback.run()).status,409);eq((await proof(rollback)).rows.length,0);eq((await receipt(rollback)).rows.length,0);
 await exec('drop trigger ci_fail_source on customer_private.ci_v2_source_provenance;drop function customer_private.ci_fail_source()');
 // Client cannot read/write proof; legacy runtime has no access to new sidecar.
 for(const role of ['anon','authenticated','customer_worker_runtime','customer_jarvis_runtime']){
  await exec('set session authorization '+role);try{await assert.rejects(query('select * from customer_private.ci_v2_source_provenance'),e=>e.code==='42501');checks++;await assert.rejects(query("delete from customer_private.ci_v2_source_provenance"),e=>e.code==='42501');checks++;}finally{await exec('set session authorization postgres')}
 }
 return checks;
}
