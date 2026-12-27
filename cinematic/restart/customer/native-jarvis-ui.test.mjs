import test from 'node:test';
import assert from 'node:assert/strict';
import {validNativeInput,makeNativeUiClient} from './native-jarvis-ui.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',id='33333333-3333-4333-8333-333333333333',approvalId='44444444-4444-4444-8444-444444444444',requestId='55555555-5555-4555-8555-555555555555';
const outcome={tenantId:a,orderId:id,approvalId,requestId,status:'needs_input',questions:[{field:'audience',text:'Wer ist die Zielgruppe?'}]};
const config={nativeJarvis:true,agentQueue:true};
test('native UI accepts bounded customer fields only and cannot request production effects',()=>{
 assert.equal(validNativeInput({topic:'Wareneingang',benefits:['A','B','C'],steps:['A','B'],pageGoal:'lead',businessType:'b2b'}),true);
 for(const input of [{topic:'<script>'},{pageGoal:'sale'},{benefits:['A']},{steps:['A']},{ownerToken:'x'},{topic:'x'.repeat(91)},{businessType:['b2b']},null])assert.equal(validNativeInput(input),false);
 assert.throws(()=>makeNativeUiClient({nativeJarvis:false,agentQueue:true}));
});
test('native UI verifies correlated responses and sends explicit customer authorization only to gateway',async()=>{
 const client=makeNativeUiClient(config,async(url,o)=>{
  assert.equal(new URL(url).origin,'https://maschine-os-jarvis-api.onrender.com');assert.equal(o.redirect,'error');assert.equal(o.headers.Authorization,'Bearer test');
  const payload=JSON.parse(o.body);
  if(url.endsWith('/exchange')){assert.deepEqual(payload,{tenantId:a,orderId:id,approved:true,input:{topic:'Wareneingang'}});return Response.json({tenantId:a,orderId:id,outcome})}
  assert.deepEqual(payload,{tenantId:a,orderId:id});return Response.json({tenantId:a,orderId:id,exchanges:[{slot:1,input:{topic:'Wareneingang'},outcome,status:'needs_input'}]});
 });
 assert.deepEqual(await client.exchange('test',a,id,{topic:'Wareneingang'}),outcome);
 assert.equal((await client.history('test',a,id)).length,1);
 for(const patch of [{tenantId:b},{orderId:b},{questions:[{field:'ownerToken',text:'unsafe'}]},{status:'draft_ready',productionReady:true}]){
  const c=makeNativeUiClient(config,async()=>Response.json({tenantId:a,orderId:id,outcome:{...outcome,...patch}}));await assert.rejects(c.exchange('test',a,id,{}));
 }
});
