import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,createHmac} from 'node:crypto';
import {makeNativeV2Service} from './jarvis-v2-service.mjs';
import {pilotInput,pilotPayload} from './jarvis-v2-landing-validator.fixture.mjs';
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const a={t:id(1),o:id(2),u:id(3),s:id(4)},b={t:id(5),o:id(6),u:id(7),s:id(8)};
const now=1_900_000_000_000,secret='a'.repeat(64),commit='b'.repeat(40),proof='sha256:'+'1'.repeat(64);
const customerPayload=pilotPayload();
const hash=x=>createHash('sha256').update(x).digest('hex');
const sign=(direction,raw)=>createHmac('sha256',Buffer.from(secret,'hex')).update('mos-customer-draft-v2:'+direction+'\n'+raw).digest('hex');
function setup({config={},afterResponse,legacy=false,readyKind='ready'}={}){
 const approvals=new Map(),receipts=new Map(),calls={upstream:0,registration:0,persist:0};let serial=100;
 const identity=new Map([['Bearer A',a],['Bearer B',b]]);let revoked=false,grantHash=proof,at=now;
 const authenticate=async header=>{const x=identity.get(header);return x&&!revoked?{userId:x.u,sessionId:x.s,expiresAt:now+60000}:null};
 const capability=async(t,c)=>t===a.t?{tenantId:t,capabilityId:c,tenantScoped:true,evidenceFresh:true,availability:'verfügbar',riskClass:'draft_only',evidenceHash:grantHash}:null;
 const rows=r=>({rows:r}); const scoped=(t,o,u,s)=>[a,b].find(x=>x.t===t&&x.o===o&&x.u===u&&x.s===s);
 const query=async(sql,v=[])=>{
  assert.doesNotMatch(sql,/runtime_session_identity|s\.email_confirmed_at|s\.not_after/);
  assert.match(sql,/customer_private\.jarvis_v2_identity_current\(m\.user_id,(?:a\.session_id|\$4::uuid)\)/);
  if(sql.startsWith('select o.id')){
   const x=scoped(...v); return rows(x?[{id:x.o,goal:'Fiktiver Pilot'}]:[]);
  }
  if(sql.startsWith('insert into customer_private.jarvis_native_approvals')){
   calls.registration++;const x=scoped(...v.slice(0,4));const [t,o,u,s,key,input,expires,goal,sha,ev]=v;
   if(!x||legacy||sha!==commit||ev!==proof||[...approvals.values()].some(p=>p.order_id===o&&(!receipts.has(p.approval_id)||receipts.get(p.approval_id).status==='draft_ready')))return rows([]);
   assert.match(sql,/protocol_version/);
   approvals.set(key,{approval_id:key,tenant_id:t,order_id:o,requester:u,session_id:s,goal,input:JSON.parse(input),protocol_version:2,expires_ms:expires});return rows([{approval_id:key}]);
  }
  if(sql.startsWith('select a.approval_id')){
   const p=approvals.get(v[0]);return rows(p&&p.requester===v[1]&&p.session_id===v[2]&&!revoked?[p]:[]);
  }
  if(sql.startsWith('insert into customer_private.jarvis_native_receipts')){
   calls.persist++;assert.match(sql,/a\.protocol_version=2/);assert.match(sql,/g\.evidence_hash/);assert.match(sql,/a\.input=/);assert.match(sql,/a\.session_id=\$4::uuid/);
   const [t,o,u,s,key,kind,outcome,sessionExpiry,input,sha,ev]=v;
   const p=approvals.get(key),x=scoped(t,o,u,s);if(!p||!x||revoked||p.protocol_version!==2||p.requester!==u||p.session_id!==s||p.expires_ms<=now||sessionExpiry<=now||sha!==commit||ev!==proof||JSON.stringify(p.input)!==input||receipts.has(key))return rows([]);
   receipts.set(key,{status:kind,outcome:JSON.parse(outcome)});return rows([{request_id:key}]);
  }
  if(sql.startsWith('select a.slot')){
   assert.match(sql,/a\.protocol_version=2/);const x=scoped(...v);if(!x)return rows([]);
   const history=[...approvals.values()].filter(p=>p.tenant_id===x.t&&p.order_id===x.o&&p.requester===x.u&&p.protocol_version===2);
   return rows(history.map((p,i)=>({slot:i+1,input:p.input,outcome:receipts.get(p.approval_id)?.outcome??null})).reverse());
  }
  throw Error('unexpected query '+sql.slice(0,70));
 };
 const upstream=async(url,options)=>{
  calls.upstream++;assert.equal(url,'https://auhccyenplvtcxxjicjg.supabase.co/functions/v1/customer-jarvis-draft-v2');assert.equal(options.redirect,'error');assert.equal(options.headers['x-mos-customer-signature'],sign('request',options.body));
  const q=JSON.parse(options.body);assert.equal(q.version,2);assert.equal(q.requestId,q.approvalId);
  const scope={tenantId:q.tenantId,orderId:q.orderId,approvalId:q.approvalId};
  const result=readyKind==='draft'?{kind:'ready',resultRef:id(90),replayed:false,outcome:{status:'draft_ready',...scope,productionReady:false,reviewRequired:true,payload:customerPayload}}:readyKind==='ready'?{kind:'ready',resultRef:id(90),replayed:false,outcome:{status:'needs_input',...scope,questions:[{field:'audience',text:'Wer ist die Zielgruppe?'}]}}:{kind:readyKind};
  const raw=JSON.stringify({version:2,requestId:q.requestId,issuedAt:q.issuedAt,requestHash:'sha256:'+hash(options.body),result});
  if(afterResponse==='revoke')revoked=true;
  if(afterResponse==='grant_changed')grantHash='sha256:'+'2'.repeat(64);
  if(afterResponse==='expire')at=now+60001;
  return new Response(raw,{status:200,headers:{'content-type':'application/json','x-mos-customer-signature':sign('response',raw)}});
 };
 const service=makeNativeV2Service({enabled:true,projectRef:'auhccyenplvtcxxjicjg',secret,coreCommit:commit,query,authenticate,resolveCapability:capability,upstream,validateDraft:()=>false,now:()=>at,makeId:()=>id(++serial),...config});
 return {service,calls,approvals,receipts,query,authenticate,capability,upstream};
}
const request={tenantId:a.t,orderId:a.o,approved:true,input:{topic:'Wareneingang'}};
test('explicit V2 configuration is required: no fallback or SQL/transport when disabled',async()=>{
 for(const config of [{enabled:false},{projectRef:'nflwfylmyhyxsdozkkwy'},{validateDraft:null},{secret:'invalid'}]){
  const t=setup({config});assert.equal(t.service.available,false);
  assert.equal((await t.service.exchange('Bearer A',request)).status,503);assert.equal((await t.service.history('Bearer A',{tenantId:a.t,orderId:a.o})).status,503);
  assert.deepEqual(t.calls,{upstream:0,registration:0,persist:0});
 }
});
test('A can register one explicit scoped approval; signed V2 outcome persists and B cannot see it',async()=>{
 const t=setup();const r=await t.service.exchange('Bearer A',request);
 assert.equal(r.status,200);
 assert.equal(r.body.outcome.status,'needs_input');
 assert.equal(r.body.outcome.requestId,r.body.outcome.approvalId);
 assert.equal(r.body.outcome.resultRef,id(90));
 assert.equal(t.approvals.size,1);assert.equal(t.receipts.size,1);
 assert.deepEqual(t.calls,{upstream:1,registration:1,persist:1});
 const h=await t.service.history('Bearer A',{tenantId:a.t,orderId:a.o});assert.equal(h.status,200);
 assert.deepEqual(h.body.exchanges,[{slot:1,input:request.input,outcome:r.body.outcome,status:'needs_input'}]);
 for(const x of [await t.service.exchange('Bearer B',request),await t.service.history('Bearer B',{tenantId:a.t,orderId:a.o})])assert.equal(x.status,403);
 assert.deepEqual(t.calls,{upstream:1,registration:1,persist:1});
});
test('requires explicit user approval and forbids client supplied step/authority',async()=>{
 const t=setup();
 for(const input of [{...request,approved:false},{...request,stepId:id(100)},{...request,authority:{approved:true}}])assert.equal((await t.service.exchange('Bearer A',input)).status,400);
 assert.equal((await t.service.exchange('Bearer B',{tenantId:b.t,orderId:b.o,approved:true,input:{topic:'x'}})).status,403);
 assert.deepEqual(t.calls,{upstream:0,registration:0,persist:0});
});
test('revocation after transport never persists or reports success',async()=>{
 const t=setup({afterResponse:'revoke'});const r=await t.service.exchange('Bearer A',request);
 assert.equal(r.status,409);assert.equal(t.calls.upstream,1);assert.equal(t.calls.persist,0);assert.equal(t.receipts.size,0);
});
test('unavailable journal leaves one unconfirmed approval and duplicate does not resend',async()=>{
 const t=setup({readyKind:'unavailable'});assert.equal((await t.service.exchange('Bearer A',request)).status,409);
 assert.equal((await t.service.exchange('Bearer A',request)).status,409);
 assert.equal(t.calls.upstream,1);assert.equal(t.calls.persist,0);assert.equal(t.approvals.size,1);
 const h=await t.service.history('Bearer A',{tenantId:a.t,orderId:a.o});
 assert.deepEqual(h.body.exchanges,[{slot:1,input:request.input,outcome:null,status:'unconfirmed'}]);
});
test('legacy V1 order cannot be implicitly moved to V2 or sent',async()=>{
 const t=setup({legacy:true});assert.equal((await t.service.exchange('Bearer A',request)).status,409);assert.equal(t.calls.upstream,0);
});

test('full draft requires trusted validator and persisted history refuses corrupt publish claims',async()=>{
 const denied=setup({readyKind:'draft'});
 assert.equal((await denied.service.exchange('Bearer A',request)).status,409);
 assert.equal(denied.receipts.size,0);
 const t=setup({readyKind:'draft',config:{validateDraft:p=>p.payload_type==='landing_page_draft_v1'}});
 const r=await t.service.exchange('Bearer A',{...request,input:pilotInput});assert.equal(r.status,200);
 assert.equal(r.body.outcome.productionReady,false);assert.equal(r.body.outcome.reviewRequired,true);
 const key=r.body.outcome.approvalId;t.receipts.get(key).outcome.productionReady=true;
 assert.equal((await t.service.history('Bearer A',{tenantId:a.t,orderId:a.o})).status,503);
});
test('concurrent requests produce one registered step and one network call',async()=>{
 const t=setup({readyKind:'unavailable'});const results=await Promise.all([t.service.exchange('Bearer A',request),t.service.exchange('Bearer A',request)]);
 assert.deepEqual(results.map(x=>x.status),[409,409]);
 assert.equal(t.approvals.size,1);assert.equal(t.calls.upstream,1);
});

test('server-owned full validator rejects different approved input even with permissive callback',async()=>{
 const t=setup({readyKind:'draft',config:{validateDraft:()=>true}});
 assert.equal((await t.service.exchange('Bearer A',{...request,input:{...pilotInput,offer:'Anderes Angebot'}})).status,409);
 assert.equal(t.calls.persist,0);
});
test('full customer draft can be validated without caller-supplied validator',async()=>{
 const t=setup({readyKind:'draft',config:{validateDraft:undefined}});
 assert.equal((await t.service.exchange('Bearer A',{...request,input:pilotInput})).status,200);
 assert.equal(t.receipts.size,1);
});
test('grant evidence change or expiration during V2 transport fails before persist',async()=>{
 for(const afterResponse of ['grant_changed','expire']){
  const t=setup({afterResponse});
  assert.equal((await t.service.exchange('Bearer A',request)).status,409);
  assert.equal(t.calls.upstream,1);
  assert.equal(t.calls.persist,0);
  assert.equal(t.receipts.size,0);
 }
});
