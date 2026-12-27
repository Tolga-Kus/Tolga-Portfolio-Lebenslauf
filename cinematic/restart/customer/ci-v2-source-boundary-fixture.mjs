import assert from 'node:assert/strict';
import {randomUUID,createHash,createHmac} from 'node:crypto';
import {makeNativeV2Service} from './jarvis-v2-service.mjs';
import {makeSourceDefinerReceiptReview} from './jarvis-v2-source-provenance.mjs';
import {pilotInput,pilotPayload} from './jarvis-v2-landing-validator.fixture.mjs';
const commit='b'.repeat(40),grant='sha256:'+'1'.repeat(64),secret='22'.repeat(32);
const digest=x=>'sha256:'+createHash('sha256').update(x).digest('hex');
const sign=(direction,s)=>createHmac('sha256',Buffer.from(secret,'hex')).update('mos-customer-draft-v2:'+direction+'\n'+s).digest('hex');
export const readSql='select * from customer_private.ci_v2_source_read($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::uuid,$6::bigint,$7::text,$8::text)';
export async function seedSourceBoundary(query,{role='owner',legacy=false}={}){
 const x={user:randomUUID(),session:randomUUID(),tenant:randomUUID(),order:randomUUID(),approval:randomUUID(),result:randomUUID(),expires:Date.now()+240000};
 await query('insert into auth.users(id) values($1)',[x.user]);
 await query('insert into auth.sessions(id,user_id) values($1,$2)',[x.session,x.user]);
 await query("insert into public.customer_tenants(id,name) values($1,'Synthetic source boundary')",[x.tenant]);
 await query('insert into public.customer_memberships(user_id,tenant_id,role) values($1,$2,$3)',[x.user,x.tenant,role]);
 await query("insert into public.customer_agent_orders(id,tenant_id,created_by,slot,domain,goal) values($1,$2,$3,1,'logistics','CI source boundary')",[x.order,x.tenant,x.user]);
 await query("insert into customer_private.jarvis_native_capability_grants(tenant_id,capability_id,core_project_ref,core_commit,evidence_hash,checked_at,expires_at,enabled) values($1,'landing_page.draft.generate','auhccyenplvtcxxjicjg',$2,$3,statement_timestamp()-interval '1 minute',statement_timestamp()+interval '10 minutes',true)",[x.tenant,commit,grant]);
 let requests=0;
 const readArgs=[x.tenant,x.order,x.user,x.session,x.approval,x.expires,commit,grant];
 const run=writer=>{
  const service=makeNativeV2Service({enabled:true,projectRef:'auhccyenplvtcxxjicjg',secret,coreCommit:commit,query,
   authenticate:async h=>h==='synthetic bearer'?{userId:x.user,sessionId:x.session,expiresAt:x.expires}:null,
   resolveCapability:async(t,c)=>{const {rows:[r]}=await query('select evidence_hash,enabled from customer_private.jarvis_native_capability_grants where tenant_id=$1',[t]);return r?.enabled?{tenantId:t,capabilityId:c,tenantScoped:true,evidenceFresh:true,availability:'verfügbar',riskClass:'draft_only',evidenceHash:r.evidence_hash}:null;},
   makeId:()=>x.approval,sourceReceiptReview:legacy?undefined:makeSourceDefinerReceiptReview({query:writer}),upstream:async(_,o)=>{
    requests++;assert.equal(o.headers['x-mos-customer-signature'],sign('request',o.body));
    const q=JSON.parse(o.body),raw=JSON.stringify({version:2,requestId:q.requestId,issuedAt:q.issuedAt,requestHash:digest(o.body),result:{kind:'ready',resultRef:x.result,replayed:false,outcome:{status:'draft_ready',tenantId:q.tenantId,orderId:q.orderId,approvalId:q.approvalId,productionReady:false,reviewRequired:true,payload:pilotPayload()}}});
    return new Response(raw,{headers:{'content-type':'application/json','x-mos-customer-signature':sign('response',raw)}});
   }});
  return service.exchange('synthetic bearer',{tenantId:x.tenant,orderId:x.order,approved:true,input:pilotInput});
 };
 return {...x,readArgs,run,requests:()=>requests};
}
export async function checkSourceBoundary({query,exec,writer,reader,roleQuery}){
 let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
 const count=async x=>(await query('select count(*)::int as n from customer_private.ci_v2_source_provenance where request_id=$1',[x.approval])).rows[0].n;
 const a=await seedSourceBoundary(query);eq((await a.run(writer)).status,200);eq(await count(a),1);
 const r=(await reader(readSql,a.readArgs)).rows;eq(r.length,1);eq(r[0].result_ref,a.result);
 eq(r[0].input_sha256,digest(Buffer.from(r[0].input_bytes)));eq(r[0].outcome_sha256,digest(Buffer.from(r[0].outcome_bytes)));
 eq(JSON.parse(Buffer.from(r[0].input_bytes).toString('utf8')),pilotInput);eq(JSON.parse(Buffer.from(r[0].outcome_bytes).toString('utf8')).resultRef,a.result);
 eq((await a.run(writer)).status,409);eq(a.requests(),1);
 for(let i=0;i<5;i++){const args=[...a.readArgs];args[i]=randomUUID();eq((await reader(readSql,args)).rows.length,0);}
 const alternate=randomUUID();await query('insert into auth.sessions(id,user_id) values($1,$2)',[alternate,a.user]);
 const newSession=[...a.readArgs];newSession[3]=alternate;eq((await reader(readSql,newSession)).rows.length,0);
 for(const [index,value] of [[5,Date.now()-1],[6,'c'.repeat(40)],[7,'sha256:'+'2'.repeat(64)]]){const args=[...a.readArgs];args[index]=value;eq((await reader(readSql,args)).rows.length,0);}
 for(const role of ['ci_v2_source_writer','ci_v2_source_reader','anon','authenticated','customer_worker_runtime','customer_jarvis_runtime']){
  const deniedSql=['select * from auth.sessions','select * from auth.users','select * from customer_private.ci_v2_source_provenance','update customer_private.jarvis_native_approvals set input=\'{}\'','select customer_private.ci_v2_source_identity_locked(null,null)'];
  // V95 already grants the legacy Jarvis runtime SELECT on the OLD receipt
  // table. This is an existing positive control, not new source authority.
  // All other tested roles must still be denied direct old receipt reads.
  if(role==='customer_jarvis_runtime'){
   eq((await roleQuery(role,'select request_id from customer_private.jarvis_native_receipts where request_id=$1',[a.approval])).rows,[{request_id:a.approval}]);
  }else deniedSql.push('select * from customer_private.jarvis_native_receipts');
  for(const sql of deniedSql){
   await assert.rejects(roleQuery(role,sql),e=>e.code==='42501',role+' unexpectedly allowed: '+sql);checks++;
  }
 }
 await assert.rejects(writer(readSql,a.readArgs),e=>e.code==='42501','source writer unexpectedly allowed source read');checks++;
 // Reader cannot invoke writer; authorizer function cannot be called by old roles.
 const writeSql='select * from customer_private.ci_v2_source_complete(null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null)';
 for(const role of ['ci_v2_source_reader','anon','authenticated','customer_worker_runtime','customer_jarvis_runtime']){await assert.rejects(roleQuery(role,writeSql),e=>e.code==='42501',role+' unexpectedly allowed source completion');checks++;}
 const m=await seedSourceBoundary(query,{role:'member'});eq((await m.run(writer)).status,409);eq(await count(m),0);
 const old=await seedSourceBoundary(query,{legacy:true});eq((await old.run(writer)).status,200);eq(await count(old),0);eq((await reader(readSql,old.readArgs)).rows.length,0);
 // Sidecar bytes must match the current persisted source, not a projection
 // created or repaired from a differently formatted JSON structure.
 await query("update customer_private.jarvis_native_approvals set input=jsonb_set(input,'{topic}','\"Changed\"') where approval_id=$1",[a.approval]);
 eq((await reader(readSql,a.readArgs)).rows.length,0);
 const b=await seedSourceBoundary(query);eq((await b.run(writer)).status,200);
 await query("update auth.sessions set not_after=clock_timestamp()-interval '1 second' where id=$1",[b.session]);
 eq((await reader(readSql,b.readArgs)).rows.length,0);
 const c=await seedSourceBoundary(query);eq((await c.run(writer)).status,200);
 await query("update public.customer_memberships set active=false where tenant_id=$1",[c.tenant]);eq((await reader(readSql,c.readArgs)).rows.length,0);
 const tampered=await seedSourceBoundary(query);eq((await tampered.run(writer)).status,200);
 await query("update customer_private.jarvis_native_receipts set outcome=jsonb_set(outcome,'{payload,hero,headline}','\"Changed\"') where request_id=$1",[tampered.approval]);eq((await reader(readSql,tampered.readArgs)).rows.length,0);
 const d=await seedSourceBoundary(query);eq((await d.run(writer)).status,200);
 await query("update customer_private.jarvis_native_capability_grants set enabled=false where tenant_id=$1",[d.tenant]);eq((await reader(readSql,d.readArgs)).rows.length,0);
 return checks;
}
