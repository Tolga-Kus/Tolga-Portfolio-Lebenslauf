import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,createHmac} from 'node:crypto';
import {makeJournalTransport} from './jarvis-v2-transport.mjs';
const tenantId='11111111-1111-4111-8111-111111111111',orderId='22222222-2222-4222-8222-222222222222',approvalId='33333333-3333-4333-8333-333333333333',requestId='44444444-4444-4444-8444-444444444444',userId='55555555-5555-4555-8555-555555555555';
const now=100000,secret='a'.repeat(64),capabilityId='landing_page.draft.generate',goal='Synthetic pilot',input={topic:'Warehouse pilot'};
const hash=s=>createHash('sha256').update(s).digest('hex');
const sign=(direction,s)=>createHmac('sha256',Buffer.from(secret,'hex')).update('mos-customer-draft-v2:'+direction+'\n'+s).digest('hex');
const fixture={order:{id:orderId,tenantId,goal,capabilityId,mode:'draft_only'},approval:{id:approvalId,userId,tenantId,orderId,goal,capabilityId,mode:'draft_only',approved:true,expiresAt:now+60000},capability:{tenantId,capabilityId,tenantScoped:true,availability:'verfügbar',evidenceFresh:true,riskClass:'draft_only'},step:{requestId,tenantId,orderId,approvalId,inputHash:'sha256:'+hash(JSON.stringify(input))},input};
function setup({modify,authorize,config={}}={}){
 let calls=0,checks=0;
 const upstream=async(url,options)=>{
  calls++;
  assert.equal(url,'https://auhccyenplvtcxxjicjg.supabase.co/functions/v1/customer-jarvis-draft-v2');
  assert.equal(options.redirect,'error');assert.equal(options.method,'POST');
  assert.equal(options.headers['x-mos-customer-signature'],sign('request',options.body));
  const q=JSON.parse(options.body),body=JSON.stringify({version:2,requestId:q.requestId,issuedAt:q.issuedAt,requestHash:'sha256:'+hash(options.body),result:{kind:'ready',resultRef:userId,replayed:false,outcome:{status:'needs_input',tenantId,orderId,approvalId,questions:[{field:'audience',text:'Who?'}]}}});
  return modify?modify(body):new Response(body,{status:200,headers:{'content-type':'application/json','x-mos-customer-signature':sign('response',body)}});
 };
 const transport=makeJournalTransport({enabled:true,projectRef:'auhccyenplvtcxxjicjg',secret,upstream,authorize:async id=>{checks++;return authorize?authorize(id,checks):structuredClone(fixture)},validateDraft:()=>false,now:()=>now,...config});
 return {transport,counts:()=>[calls,checks]};
}
test('default off and wrong project do not send',async()=>{
 for(const config of [{enabled:false},{projectRef:'nflwfylmyhyxsdozkkwy'},{validateDraft:undefined},{secret:'invalid'}]){
  const t=setup({config});assert.equal(t.transport.available,false);await assert.rejects(t.transport.exchange(requestId));assert.deepEqual(t.counts(),[0,0]);
 }
});
test('signed synthetic request and response with independent authority checks',async()=>{
 const t=setup();const r=await t.transport.exchange(requestId);
 assert.equal(r.kind,'ready');assert.equal(r.outcome.status,'needs_input');assert.deepEqual(t.counts(),[1,2]);
});
test('customer UI view binds request identity after both authority reads',async()=>{
 const t=setup(),r=await t.transport.exchangeForUi(requestId);
 assert.equal(r.outcome.requestId,requestId);
 assert.equal(r.outcome.tenantId,tenantId);assert.equal(r.outcome.orderId,orderId);
 assert.equal(r.outcome.approvalId,approvalId);assert.equal(r.resultRef,userId);
 assert.deepEqual(t.counts(),[1,2]);
});
test('customer UI view never delivers a revoked approval or invalid signature',async()=>{
 const revoked=setup({authorize:(_,n)=>n===2?null:structuredClone(fixture)});
 await assert.rejects(revoked.transport.exchangeForUi(requestId));assert.deepEqual(revoked.counts(),[1,2]);
 const forged=setup({modify:body=>new Response(body,{headers:{'content-type':'application/json','x-mos-customer-signature':'0'.repeat(64)}})});
 await assert.rejects(forged.transport.exchangeForUi(requestId));assert.equal(forged.counts()[0],1);
});
test('revocation or changed authority after response blocks delivery',async()=>{
 for(const update of [x=>{x.approval.approved=false},x=>{x.order.goal='Changed';x.approval.goal='Changed'},x=>{x.approval.userId=requestId},x=>{x.capability.evidenceFresh=false}]){
  const t=setup({authorize:(_,n)=>{const x=structuredClone(fixture);if(n===2)update(x);return x}});
  await assert.rejects(t.transport.exchange(requestId));assert.deepEqual(t.counts(),[1,2]);
 }
});
test('network failure, bad signature, non-200 or oversized body never retry',async()=>{
 for(const modify of [()=>{throw Error('network')},body=>new Response(body,{headers:{'content-type':'application/json','x-mos-customer-signature':'0'.repeat(64)}}),()=>new Response('',{status:503}),()=>new Response('x'.repeat(131073),{headers:{'content-type':'application/json','x-mos-customer-signature':'a'.repeat(64)}})]){
  const t=setup({modify});await assert.rejects(t.transport.exchange(requestId));assert.equal(t.counts()[0],1);
 }
});
test('unverified step never reaches transport',async()=>{
 const t=setup({authorize:()=>null});await assert.rejects(t.transport.exchange(requestId));assert.deepEqual(t.counts(),[0,1]);
});
