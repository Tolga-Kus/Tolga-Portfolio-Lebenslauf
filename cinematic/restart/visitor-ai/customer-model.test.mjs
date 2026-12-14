import test from 'node:test';
import assert from 'node:assert/strict';
import {makeCustomerModel,modelConfig,normalizeModelRequest} from './customer-model.mjs';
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
  const m=makeCustomerModel({env,readAccount,upstream:()=>assert.fail('provider called')});
  assert.equal((await m.ask('Bearer test',req)).status,expected);
 }
});
test('only explicit question reaches model, no tools, bounded output and quota',async()=>{
 let time=0,calls=0;
 const m=makeCustomerModel({env,readAccount:identity,now:()=>time,upstream:async(url,o)=>{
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
 const m=makeCustomerModel({env:{...env,CUSTOMER_MODEL_REQUEST_CAP:'1'},readAccount:identity,upstream:async()=>new Response('private error',{status:500})});
 const r=await m.ask('Bearer test',request);assert.equal(r.status,502);assert.ok(!JSON.stringify(r).includes('private error'));assert.equal((await m.ask('Bearer test',request)).status,429);
});

import {PROFILES,agentProfile} from './customer-agents.mjs';
test('all eight specialist profiles have fixed server instructions and no extra privileges',async()=>{
 assert.equal(Object.keys(PROFILES).length,9);
 for(const agent of Object.keys(PROFILES)){
  const m=makeCustomerModel({env,readAccount:identity,upstream:async(url,o)=>{
   const body=JSON.parse(o.body);assert.ok(body.instructions.endsWith(agentProfile(agent)));assert.equal(body.input,request.question);assert.equal(body.tools,undefined);assert.equal(body.store,false);
   return new Response(JSON.stringify({output:[{type:'message',content:[{type:'output_text',text:'Fachentwurf'}]}]}));
  }});
  assert.equal((await m.ask('Bearer test',{...request,agent})).status,200);
 }
 for(const agent of ['__proto__','constructor','owner','execute',null,{}]){
  const m=makeCustomerModel({env,readAccount:identity,upstream:()=>assert.fail('provider called')});
  assert.equal((await m.ask('Bearer test',{...request,agent})).status,400);
 }
});
test('specialist request does not bypass tenant authorization',async()=>{
 const m=makeCustomerModel({env,readAccount:async()=>({status:200,body:{memberships:[{tenantId:b}]}}),upstream:()=>assert.fail('provider called')});
 assert.equal((await m.ask('Bearer test',{...request,agent:'coding'})).status,403);
});
