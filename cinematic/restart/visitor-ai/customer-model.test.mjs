import test from 'node:test';
import assert from 'node:assert/strict';
import {makeCustomerModel,modelConfig,normalizeModelRequest,makeDailyQuota} from './customer-model.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222';
const env={CUSTOMER_MODEL_ENABLED:'true',CUSTOMER_MODEL_BUDGET_CONFIRMED:'true',CUSTOMER_MODEL_DATA_TERMS_CONFIRMED:'true',CUSTOMER_MODEL_KEY:'test-customer-key',JARVIS_PROVIDER_KEY:'test-public-key',CUSTOMER_MODEL_NAME:'gpt-test',CUSTOMER_MODEL_TENANTS:a,CUSTOMER_MODEL_REQUEST_CAP:'2'};
const request={tenantId:a,question:'Wie plane ich eine Inventur?',approved:true};
const identity=async()=>({status:200,body:{memberships:[{tenantId:a,role:'member'}]}});
test('disabled by default and separate credentials and explicit approval required',()=>{
 assert.equal(modelConfig({}),null);
 assert.equal(modelConfig({...env,CUSTOMER_MODEL_KEY:env.JARVIS_PROVIDER_KEY}),null);
 assert.equal(modelConfig({...env,CUSTOMER_MODEL_DATA_TERMS_CONFIRMED:'false'}),null);
 assert.throws(()=>normalizeModelRequest({...request,approved:false}));
 assert.throws(()=>normalizeModelRequest({...request,documents:['secret']}));
});
test('no provider call for unauthorized, unapproved or foreign tenant',async()=>{
 for(const [req,readAccount,expected] of [[request,async()=>({status:401}),401],[request,async()=>({status:200,body:{memberships:[{tenantId:b}]}}),403],[{...request,tenantId:b},identity,403],[{...request,approved:false},identity,400]]){
  const m=makeCustomerModel({reserve:async()=>200,env,readAccount,upstream:()=>assert.fail('provider called')});
  assert.equal((await m.ask('Bearer test',req)).status,expected);
 }
});
test('only explicit question reaches model, no tools, bounded output and quota',async()=>{
 let time=0,calls=0;
 const m=makeCustomerModel({reserve:async()=>200,env,readAccount:identity,now:()=>time,upstream:async(url,o)=>{
  calls++;assert.equal(url,'https://api.openai.com/v1/responses');assert.equal(o.headers.Authorization,'Bearer test-customer-key');assert.equal(o.redirect,'error');
  const body=JSON.parse(o.body);assert.equal(body.input,request.question);assert.equal(body.store,false);assert.equal(body.max_output_tokens,600);assert.equal(body.tools,undefined);assert.equal(body.tenantId,undefined);
  return new Response(JSON.stringify({output:[{type:'message',content:[{type:'output_text',text:'Ein Entwurf.'}]}]}));
 }});
 assert.deepEqual(await m.ask('Bearer test',request),{status:200,body:{text:'Ein Entwurf.',mode:'advice_only'}});
 assert.equal((await m.ask('Bearer test',request)).status,429);
 time=3001;assert.equal((await m.ask('Bearer test',request)).status,200);
 time=7000;assert.equal((await m.ask('Bearer test',request)).status,429);assert.equal(calls,2);
});
test('provider errors are not exposed and failed requests consume the pilot quota',async()=>{
 const m=makeCustomerModel({reserve:async()=>200,env:{...env,CUSTOMER_MODEL_REQUEST_CAP:'1'},readAccount:identity,upstream:async()=>new Response('private error',{status:500})});
 const r=await m.ask('Bearer test',request);assert.equal(r.status,502);assert.ok(!JSON.stringify(r).includes('private error'));assert.equal((await m.ask('Bearer test',request)).status,429);
});

import {PROFILES,agentProfile} from './customer-agents.mjs';
test('all eight specialist profiles have fixed server instructions and no extra privileges',async()=>{
 assert.equal(Object.keys(PROFILES).length,9);
 for(const agent of Object.keys(PROFILES)){
  const m=makeCustomerModel({reserve:async()=>200,env,readAccount:identity,upstream:async(url,o)=>{
   const body=JSON.parse(o.body);assert.ok(body.instructions.endsWith(agentProfile(agent)));assert.equal(body.input,request.question);assert.equal(body.tools,undefined);assert.equal(body.store,false);
   return new Response(JSON.stringify({output:[{type:'message',content:[{type:'output_text',text:'Fachentwurf'}]}]}));
  }});
  assert.equal((await m.ask('Bearer test',{...request,agent})).status,200);
 }
 for(const agent of ['__proto__','constructor','owner','execute',null,{}]){
  const m=makeCustomerModel({reserve:async()=>200,env,readAccount:identity,upstream:()=>assert.fail('provider called')});
  assert.equal((await m.ask('Bearer test',{...request,agent})).status,400);
 }
});
test('specialist request does not bypass tenant authorization',async()=>{
 const m=makeCustomerModel({reserve:async()=>200,env,readAccount:async()=>({status:200,body:{memberships:[{tenantId:b}]}}),upstream:()=>assert.fail('provider called')});
 assert.equal((await m.ask('Bearer test',{...request,agent:'coding'})).status,403);
});

const quotaEnv={...env,CUSTOMER_ACCOUNTS_ENABLED:'true',CUSTOMER_PROJECT_ISOLATION_CONFIRMED:'true',CUSTOMER_SUPABASE_URL:'https://nflwfylmyhyxsdozkkwy.supabase.co',CUSTOMER_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fake_quota_test',CUSTOMER_MODEL_QUOTA_RLS_VERIFIED:'true'};
test('missing verified persistent quota disables customer model',async()=>{
 const m=makeCustomerModel({env,readAccount:identity,upstream:()=>assert.fail('provider called')});
 assert.equal(m.available,false);assert.equal((await m.ask('Bearer test',request)).status,503);
 assert.equal(makeDailyQuota({env:{...quotaEnv,CUSTOMER_MODEL_QUOTA_RLS_VERIFIED:'false'}}),null);
});
test('daily quota persists across gateway instances and concurrent reservations do not double-spend a slot',async()=>{
 const ledger=new Map();let calls=0;
 const upstream=async(url,o)=>{
  if(url==='https://api.openai.com/v1/responses'){calls++;return Response.json({output:[{type:'message',content:[{type:'output_text',text:'Entwurf'}]}]})}
  const u=new URL(url);assert.equal(u.origin,quotaEnv.CUSTOMER_SUPABASE_URL);assert.equal(u.pathname,'/rest/v1/customer_model_quota');assert.equal(o.headers.Authorization,'Bearer test');assert.equal(o.headers.apikey,quotaEnv.CUSTOMER_SUPABASE_PUBLISHABLE_KEY);
  if(o.method==='POST'){const v=JSON.parse(o.body);assert.deepEqual(Object.keys(v).sort(),['slot','tenant_id']);assert.equal(v.tenant_id,a);if(ledger.has(v.slot))return Response.json({}, {status:409});const row={...v,quota_day:'2026-12-14'};ledger.set(v.slot,row);return Response.json([row])}
  assert.equal(u.searchParams.get('tenant_id'),'eq.'+a);return Response.json([...ledger.values()]);
 };
 const instance=()=>makeCustomerModel({env:quotaEnv,readAccount:identity,upstream});
 const simultaneous=await Promise.all([instance().ask('Bearer test',request),instance().ask('Bearer test',request)]);
 assert.equal(simultaneous.filter(r=>r.status===200).length,1);assert.equal(calls,1);
 assert.equal((await instance().ask('Bearer test',request)).status,200);
 assert.equal((await instance().ask('Bearer test',request)).status,429);assert.equal(calls,2);
});
test('unconfirmed reservation or exhausted quota stops provider request',async()=>{
 for(const [code,status] of [[503,503],[429,429],[null,503]]){
  const m=makeCustomerModel({env,readAccount:identity,reserve:async()=>code,upstream:()=>assert.fail('provider called')});assert.equal((await m.ask('Bearer test',request)).status,status);
 }
 const reserve=makeDailyQuota({env:quotaEnv,upstream:async()=>Response.json([{tenant_id:b,slot:1,quota_day:'2026-12-14'}])});
 assert.equal(await reserve('Bearer test',a,2),503);
});
