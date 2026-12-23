// Disposable CI-only integration: real customer approval/receipt SQL under the
// existing restricted PostgreSQL group; signed synthetic Core transport only.
// No new schema, hosted role, credential, grants, or real provider calls.
import assert from 'node:assert/strict';
import {randomUUID,createHash,createHmac} from 'node:crypto';
import {makeNativeV2Service} from './jarvis-v2-service.mjs';
import {pilotInput,pilotPayload} from './jarvis-v2-landing-validator.fixture.mjs';

export async function checkCustomerV2Service({query,nativeQuery,v2Capability,coreCommit,proof,tenantA,tenantB,userA,userB,sidA,sidB}){
 if(process.env.GITHUB_ACTIONS!=='true'||process.env.PGHOST!=='localhost'||process.env.PGDATABASE!=='customer_ci'||process.env.PGUSER!=='postgres')throw Error('Disposable CI database required.');
 assert.equal((await query('select current_database() as db')).rows[0].db,'customer_ci');
 const userC=randomUUID(),sidC=randomUUID();
 await query('insert into auth.users(id) values($1)',[userC]);
 await query('insert into auth.sessions(id,user_id) values($1,$2)',[sidC,userC]);
 await query("insert into public.customer_memberships(user_id,tenant_id,role) values($1,$2,'member')",[userC,tenantB]);
 const identity=new Map([['fixture-A',{userId:userA,sessionId:sidA}],['fixture-B',{userId:userB,sessionId:sidB}],['fixture-C',{userId:userC,sessionId:sidC}]]);
 const authenticate=async header=>{const i=identity.get(header);return i?{...i,expiresAt:Date.now()+600000}:null};
 const secret='01'.repeat(32),sign=(d,raw)=>createHmac('sha256',Buffer.from(secret,'hex')).update('mos-customer-draft-v2:'+d+'\n'+raw).digest('hex');
 const hash=raw=>createHash('sha256').update(raw).digest('hex');
 let upstreamCalls=0,mode='normal',release,entered;
 const upstream=async(url,o)=>{
  assert.equal(url,'https://auhccyenplvtcxxjicjg.supabase.co/functions/v1/customer-jarvis-draft-v2');
  assert.equal(o.redirect,'error');assert.equal(o.headers.Authorization,undefined);assert.equal(o.headers['x-mos-customer-signature'],sign('request',o.body));
  const q=JSON.parse(o.body);assert.equal(q.version,2);assert.equal(q.requestId,q.approvalId);assert.equal(q.tenantId,tenantB);
  upstreamCalls++;
  const scope={tenantId:q.tenantId,orderId:q.orderId,approvalId:q.approvalId};
  const outcome=q.input.audience?{...scope,status:'draft_ready',productionReady:false,reviewRequired:true,payload:pilotPayload()}:{...scope,status:'needs_input',questions:[{field:'audience',text:'Wer ist die Zielgruppe?'}]};
  const raw=JSON.stringify({version:2,requestId:q.requestId,issuedAt:q.issuedAt,requestHash:'sha256:'+hash(o.body),result:{kind:'ready',resultRef:randomUUID(),replayed:false,outcome}});
  // Admin writes here are exclusively fault injection on the disposable
  // database. The service never receives an administrative query function.
  if(mode==='grant')await query("update customer_private.jarvis_native_capability_grants set evidence_hash=$1 where tenant_id=$2",['sha256:'+'2'.repeat(64),tenantB]);
  if(mode==='expiry')await query("update auth.sessions set not_after=statement_timestamp()-interval '1 second' where id=$1",[sidB]);
  if(mode==='revoke')await query("update public.customer_memberships set active=false where user_id=$1 and tenant_id=$2",[userB,tenantB]);
  if(mode==='race'){entered();await new Promise(r=>{release=r});}
  return new Response(raw,{status:200,headers:{'content-type':'application/json','x-mos-customer-signature':sign('response',raw)}});
 };
 const make=()=>makeNativeV2Service({enabled:true,projectRef:'auhccyenplvtcxxjicjg',secret,coreCommit,query:nativeQuery,authenticate,resolveCapability:v2Capability,upstream,makeId:randomUUID});
 const order=async(slot)=>{const id=randomUUID();await query("insert into public.customer_agent_orders(id,tenant_id,created_by,slot,domain,goal) values($1,$2,$3,$4,'office','CI V2 service')",[id,tenantB,userB,slot]);return {tenantId:tenantB,orderId:id}};
 const request=(target,input={topic:pilotInput.topic})=>({...target,approved:true,input});
 const receiptCount=async target=>(await nativeQuery("select count(*)::int as n from customer_private.jarvis_native_receipts where tenant_id=$1 and order_id=$2",[target.tenantId,target.orderId])).rows[0].n;
 const target=await order(91);
 const svc=make();assert.equal(svc.available,true);
 assert.equal((await svc.exchange('fixture-A',request(target))).status,403);
 assert.equal((await svc.exchange('fixture-C',request(target))).status,403); // same tenant, not requester, member
 assert.equal((await svc.exchange('fixture-B',{...request(target),approved:false})).status,400);
 assert.equal(upstreamCalls,0);
 const q=await svc.exchange('fixture-B',request(target));
 assert.equal(q.status,200);assert.equal(q.body.outcome.status,'needs_input');assert.equal(q.body.outcome.requestId,q.body.outcome.approvalId);
 assert.equal(await receiptCount(target),1);
 const ready=await make().exchange('fixture-B',request(target,pilotInput));
 assert.equal(ready.status,200);assert.equal(ready.body.outcome.status,'draft_ready');assert.equal(ready.body.outcome.productionReady,false);assert.equal(ready.body.outcome.reviewRequired,true);
 const h=await make().history('fixture-B',target);
 assert.equal(h.status,200);assert.equal(h.body.exchanges.length,2);assert.deepEqual(h.body.exchanges[0].outcome,ready.body.outcome);
 assert.equal(await receiptCount(target),2);
 assert.equal((await make().history('fixture-A',target)).status,403);
 assert.equal((await make().history('fixture-C',target)).status,403);
 await query("update public.customer_memberships set role='owner' where user_id=$1 and tenant_id=$2",[userC,tenantB]);
 assert.deepEqual((await make().history('fixture-C',target)).body.exchanges,h.body.exchanges);
 assert.equal((await make().exchange('fixture-C',request(target,pilotInput))).status,409);
 assert.equal((await make().exchange('fixture-B',request(target,pilotInput))).status,409);assert.equal(upstreamCalls,2);
 // A different tenant, IDOR by tenant-order mismatch, and missing session
 // never access stored results even if they know a real order ID.
 assert.equal((await make().history('fixture-A',{tenantId:tenantA,orderId:target.orderId})).status,403);
 assert.equal((await make().history('unknown',target)).status,403);
 const stored=await nativeQuery("select a.protocol_version,r.request_id,r.approval_id,r.outcome from customer_private.jarvis_native_approvals a join customer_private.jarvis_native_receipts r on r.approval_id=a.approval_id and r.tenant_id=a.tenant_id and r.order_id=a.order_id where a.tenant_id=$1 and a.order_id=$2 order by a.slot",[tenantB,target.orderId]);
 assert.equal(stored.rows.length,2);for(const row of stored.rows){assert.equal(row.protocol_version,2);assert.equal(row.request_id,row.approval_id);assert.equal(row.outcome.requestId,row.request_id);assert.ok(row.outcome.resultRef);}
 // Concurrent pending step: the loser is rejected while the winner is
 // deliberately blocked at the synthetic transport boundary.
 const raceTarget=await order(92);mode='race';let enteredResolve;const waitEntered=new Promise(r=>{enteredResolve=r});entered=enteredResolve;
 const beforeRace=upstreamCalls,left=make().exchange('fixture-B',request(raceTarget)),right=make().exchange('fixture-B',request(raceTarget));
 try{
  await Promise.race([waitEntered,new Promise((_,j)=>setTimeout(()=>j(Error('CI race did not enter')),5000))]);
  const loser=await Promise.race([left,right,new Promise((_,j)=>setTimeout(()=>j(Error('CI race did not resolve')),5000))]);
  assert.equal(loser.status,409);
 }finally{release?.();}
 const raceResults=await Promise.all([left,right]);assert.deepEqual(raceResults.map(r=>r.status).sort(),[200,409]);assert.equal(upstreamCalls-beforeRace,1);assert.equal(await receiptCount(raceTarget),1);
 for(const [slot,kind] of [[93,'grant'],[94,'expiry'],[95,'revoke']]){
  const t=await order(slot);mode=kind;const prev=upstreamCalls;
  try{
   assert.equal((await make().exchange('fixture-B',request(t))).status,409);
   assert.equal(upstreamCalls-prev,1);assert.equal(await receiptCount(t),0);
  }finally{
   if(kind==='grant')await query("update customer_private.jarvis_native_capability_grants set evidence_hash=$1 where tenant_id=$2",[proof,tenantB]);
   if(kind==='expiry')await query("update auth.sessions set not_after=null where id=$1",[sidB]);
   if(kind==='revoke')await query("update public.customer_memberships set active=true where user_id=$1 and tenant_id=$2",[userB,tenantB]);
  }
  mode='normal';const previousCalls=upstreamCalls;
  assert.equal((await make().exchange('fixture-B',request(t))).status,409);assert.equal(upstreamCalls,previousCalls);
 }
 // Any legacy (V1) receipts are not exposed through the V2 history surface.
 const old=await order(96);
 const oldApproval=randomUUID(),oldRequest=randomUUID();
 await query("insert into customer_private.jarvis_native_approvals(approval_id,tenant_id,order_id,requester,session_id,capability_id,goal,expires_at) values($1,$2,$3,$4,$5,'landing_page.draft.generate','CI V2 service',statement_timestamp()+interval '5 minutes')",[oldApproval,tenantB,old.orderId,userB,sidB]);
 await query("insert into customer_private.jarvis_native_receipts(request_id,approval_id,tenant_id,order_id,status,outcome) values($1,$2,$3,$4,'needs_input',$5::jsonb)",[oldRequest,oldApproval,tenantB,old.orderId,JSON.stringify({requestId:oldRequest,approvalId:oldApproval,tenantId:tenantB,orderId:old.orderId,status:'needs_input',questions:[{field:'topic',text:'Legacy question'}]})]);
 assert.deepEqual((await make().history('fixture-B',old)).body.exchanges,[]);
 const beforeOld=upstreamCalls;assert.equal((await make().exchange('fixture-B',request(old))).status,409);assert.equal(upstreamCalls,beforeOld);
 console.log('V2 native service PostgreSQL PASS: real restricted receipt SQL, bound full draft, A/B IDOR, same-tenant member/owner, replay/race, grant change, expiry/revocation, V1 isolation; synthetic Core only.');
}
