import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,createHmac} from 'node:crypto';
import {makeNativeJarvisService} from './jarvis-native-service.mjs';
const tenant='11111111-1111-4111-8111-111111111111',order='22222222-2222-4222-8222-222222222222',approval='33333333-3333-4333-8333-333333333333',user='44444444-4444-4444-8444-444444444444',session='55555555-5555-4555-8555-555555555555';
const now=100000,secret='a'.repeat(64),commit='b'.repeat(40),goal='Synthetic pilot',input={topic:'Warehouse'},request={tenantId:tenant,orderId:order,approved:true,input};
function fixture({envPatch={},validator=()=>false,http=200,revoke=false}={}){
 const calls=[];let network=0,revoked=false;
 const env={CUSTOMER_JARVIS_NATIVE_ENABLED:'true',CUSTOMER_JARVIS_NATIVE_STORAGE_VERIFIED:'true',CUSTOMER_AGENT_QUEUE_RLS_VERIFIED:'true',CUSTOMER_JARVIS_PROTOCOL_VERSION:'2',CUSTOMER_JARVIS_V2_STORAGE_VERIFIED:'true',CUSTOMER_JARVIS_CORE_DESTINATION_VERIFIED:'true',CUSTOMER_JARVIS_CORE_PROJECT_REF:'auhccyenplvtcxxjicjg',CUSTOMER_JARVIS_CORE_COMMIT:commit,CUSTOMER_JARVIS_DRAFT_CHANNEL_SECRET:secret,...envPatch};
 const query=async(sql,params)=>{calls.push({sql,params});
  if(sql.startsWith('select o.id'))return {rows:[{id:order,goal}]};
  if(sql.startsWith('insert into customer_private.jarvis_native_approvals'))return {rows:[{approval_id:approval}]};
  if(sql.startsWith('select a.approval_id'))return {rows:[{approval_id:approval,tenant_id:tenant,order_id:order,requester:user,session_id:session,goal,input,protocol_version:2,expires_ms:now+60000}]};
  if(sql.startsWith('insert into customer_private.jarvis_native_receipts'))return {rows:[{request_id:approval}]};
  if(sql.startsWith('select a.slot'))return {rows:[]};
  throw Error('unexpected fixture SQL');
 };
 const upstream=async(url,options)=>{network++;assert.ok(url.endsWith('/customer-jarvis-draft-v2'));const q=JSON.parse(options.body);assert.equal(q.version,2);assert.equal(q.requestId,approval);revoked=revoke;
  const body=JSON.stringify({version:2,requestId:q.requestId,issuedAt:q.issuedAt,requestHash:'sha256:'+createHash('sha256').update(options.body).digest('hex'),result:{kind:'ready',resultRef:user,replayed:false,outcome:{status:'needs_input',tenantId:tenant,orderId:order,approvalId:approval,questions:[{field:'audience',text:'For whom?'}]}}});
  return new Response(body,{status:http,headers:{'content-type':'application/json','x-mos-customer-signature':createHmac('sha256',Buffer.from(secret,'hex')).update('mos-customer-draft-v2:response\n'+body).digest('hex')}});
 };
 const service=makeNativeJarvisService({env,query,resolveCapability:async()=>({tenantId:tenant,capabilityId:'landing_page.draft.generate',tenantScoped:true,evidenceFresh:true,availability:'verfügbar',riskClass:'draft_only',evidenceHash:'sha256:'+'c'.repeat(64)}),upstream,now:()=>now,authenticate:async()=>revoked?null:{userId:user,sessionId:session,expiresAt:now+120000},makeId:()=>approval,validateDraft:validator,client:{available:true,exchange:()=>assert.fail('V1 fallback')}});
 return {service,calls,network:()=>network};
}
test('V2 service registers, verifies signed reply and persists UI-compatible correlated outcome once',async()=>{
 const f=fixture(),r=await f.service.exchange('synthetic',request);
 assert.equal(r.status,200);assert.equal(r.body.outcome.requestId,approval);assert.equal(r.body.outcome.status,'needs_input');assert.equal(f.network(),1);
 const writes=f.calls.filter(x=>x.sql.startsWith('insert into customer_private.jarvis_native_receipts'));
 assert.equal(writes.length,1);assert.ok(writes[0].sql.includes('a.protocol_version=2'));assert.equal(writes[0].params[4],approval);
});
test('V2 service fails closed before storage/network when validator or protocol schema is missing',async()=>{
 for(const options of [{validator:null},{envPatch:{CUSTOMER_JARVIS_V2_STORAGE_VERIFIED:'false'}},{envPatch:{CUSTOMER_JARVIS_CORE_PROJECT_REF:'foreign'}}]){
  const f=fixture(options);assert.equal(f.service.available,false);assert.equal((await f.service.exchange('synthetic',request)).status,503);assert.equal(f.calls.length,0);assert.equal(f.network(),0);
 }
});
test('V2 exchange failure/revocation never writes a receipt, retries or falls back to V1',async()=>{
 for(const options of [{http:503},{revoke:true}]){const f=fixture(options),r=await f.service.exchange('synthetic',request);assert.equal(r.status,409);assert.equal(f.network(),1);assert.equal(f.calls.filter(x=>x.sql.startsWith('insert into customer_private.jarvis_native_receipts')).length,0)}
});
test('V2 history reads only protocol2 rows under current tenant/session authorization',async()=>{
 const f=fixture(),r=await f.service.history('synthetic',{tenantId:tenant,orderId:order});assert.equal(r.status,200);assert.equal(f.network(),0);
 const historySql=f.calls.find(x=>x.sql.startsWith('select a.slot')).sql;
 assert.ok(historySql.includes('a.protocol_version=2'));
 assert.ok(historySql.includes('customer_private.runtime_session_identity(m.user_id,$4::uuid)'));
 assert.doesNotMatch(historySql,/join auth\.(users|sessions)/);
});
test('marked V1 service cannot append a legacy slot to an existing V2 order',async()=>{
 let exchanges=0;
 const env={CUSTOMER_JARVIS_NATIVE_ENABLED:'true',CUSTOMER_JARVIS_NATIVE_STORAGE_VERIFIED:'true',CUSTOMER_AGENT_QUEUE_RLS_VERIFIED:'true',CUSTOMER_JARVIS_PROTOCOL_VERSION:'1',CUSTOMER_JARVIS_V2_STORAGE_VERIFIED:'true'};
 const service=makeNativeJarvisService({env,now:()=>now,makeId:()=>approval,authenticate:async()=>({userId:user,sessionId:session,expiresAt:now+120000}),resolveCapability:async()=>({tenantId:tenant,capabilityId:'landing_page.draft.generate',tenantScoped:true,evidenceFresh:true,availability:'verfügbar',riskClass:'draft_only'}),query:async(sql)=>{
  if(sql.startsWith('select o.id'))return {rows:[{id:order,goal}]};
  if(sql.startsWith('insert into customer_private.jarvis_native_approvals'))return {rows:sql.includes('a.protocol_version<>1')?[]:[{approval_id:approval,expires_ms:now+60000}]};
  return {rows:[{request_id:approval}]};
 },client:{available:true,exchange:async()=>{exchanges++;return {status:'needs_input',tenantId:tenant,orderId:order,approvalId:approval,requestId:approval,questions:[{field:'audience',text:'Who?'}]}}}});
 assert.equal((await service.exchange('synthetic',request)).status,409);assert.equal(exchanges,0);
});

for(const marked of [false,true])test(`V1 exchange still persists and reads its own history with marked schema ${marked}`,async()=>{
 const calls=[];let exchanges=0;
 const outcome={status:'needs_input',tenantId:tenant,orderId:order,approvalId:approval,requestId:approval,questions:[{field:'audience',text:'Who?'}]};
 const env={CUSTOMER_JARVIS_NATIVE_ENABLED:'true',CUSTOMER_JARVIS_NATIVE_STORAGE_VERIFIED:'true',CUSTOMER_AGENT_QUEUE_RLS_VERIFIED:'true',CUSTOMER_JARVIS_PROTOCOL_VERSION:'1',CUSTOMER_JARVIS_V2_STORAGE_VERIFIED:String(marked)};
 const service=makeNativeJarvisService({env,now:()=>now,makeId:()=>approval,authenticate:async()=>({userId:user,sessionId:session,expiresAt:now+120000}),resolveCapability:async()=>({tenantId:tenant,capabilityId:'landing_page.draft.generate',tenantScoped:true,evidenceFresh:true,availability:'verfügbar',riskClass:'draft_only'}),query:async(sql)=>{
  calls.push(sql);
  if(!marked)assert.equal(sql.includes('protocol_version'),false,'legacy schema has no protocol column');
  if(sql.startsWith('select o.id'))return {rows:[{id:order,goal}]};
  if(sql.startsWith('insert into customer_private.jarvis_native_approvals'))return {rows:[{approval_id:approval,expires_ms:now+60000}]};
  if(sql.startsWith('select a.slot'))return {rows:[{slot:1,input,outcome}]};
  return {rows:[{request_id:approval}]};
 },client:{available:true,exchange:async()=>{exchanges++;return outcome}}});
 assert.equal((await service.exchange('synthetic',request)).status,200);assert.equal(exchanges,1);
 const history=await service.history('synthetic',{tenantId:tenant,orderId:order});assert.equal(history.status,200);assert.equal(history.body.exchanges[0].slot,1);
 if(marked){assert.ok(calls.find(s=>s.startsWith('insert into customer_private.jarvis_native_receipts')).includes('a.protocol_version=1'));assert.ok(calls.find(s=>s.startsWith('select a.slot')).includes('a.protocol_version=1'))}
});
