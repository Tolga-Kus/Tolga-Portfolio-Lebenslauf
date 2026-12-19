import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,createHmac} from 'node:crypto';
import {verifyJournalReply,verifyJournalUiReply} from './jarvis-v2-response.mjs';
const secret='a'.repeat(64),now=100000;
const request={version:2,requestId:'44444444-4444-4444-8444-444444444444',issuedAt:now-100,
 tenantId:'11111111-1111-4111-8111-111111111111',orderId:'22222222-2222-4222-8222-222222222222',
 approvalId:'33333333-3333-4333-8333-333333333333',input:{topic:'Synthetic logistics'}};
const raw=JSON.stringify(request),scope={tenantId:request.tenantId,orderId:request.orderId,approvalId:request.approvalId};
const ready={kind:'ready',resultRef:'55555555-5555-4555-8555-555555555555',replayed:false,
 outcome:{status:'needs_input',...scope,questions:[{field:'audience',text:'Who?'}]}};
const envelope={version:2,requestId:request.requestId,issuedAt:request.issuedAt,
 requestHash:'sha256:'+createHash('sha256').update(raw).digest('hex'),result:ready};
function verify(e=envelope,overrides={}){
 const responseRaw=JSON.stringify(e),signature=createHmac('sha256',Buffer.from(secret,'hex')).update('mos-customer-draft-v2:response\n'+responseRaw).digest('hex');
 return verifyJournalReply({requestRaw:raw,responseRaw,signature,secret,now,expiresAt:now+1000,...overrides});
}
function uiReply(e=envelope,overrides={}){
 const responseRaw=JSON.stringify(e),signature=createHmac('sha256',Buffer.from(secret,'hex')).update('mos-customer-draft-v2:response\n'+responseRaw).digest('hex');
 return verifyJournalUiReply({requestRaw:raw,responseRaw,signature,secret,now,expiresAt:now+1000,...overrides});
}
test('UI projection supplies the exact verified V2 request identity and preserves questions/replay',()=>{
 const result=uiReply();
 assert.deepEqual(result.outcome,{...ready.outcome,requestId:request.requestId});
 assert.equal(result.resultRef,ready.resultRef);
 assert.equal(uiReply({...envelope,result:{...ready,replayed:true}}).replayed,true);
});
test('UI projection cannot expose forged, foreign or nonready results',()=>{
 assert.throws(()=>uiReply(envelope,{signature:'0'.repeat(64)}));
 assert.throws(()=>uiReply({...envelope,result:{...ready,outcome:{...ready.outcome,tenantId:ready.resultRef}}}));
 for(const kind of ['blocked','in_progress','unavailable'])assert.deepEqual(uiReply({...envelope,result:{kind}}),{kind});
});
test('signed question and replay preserve only bound result',()=>{
 assert.deepEqual(verify(),ready);
 assert.equal(verify({...envelope,result:{...ready,replayed:true}}).replayed,true);
});
test('signed nonready states never supply artifact or hidden data',()=>{
 for(const kind of ['blocked','in_progress','unavailable'])assert.deepEqual(verify({...envelope,result:{kind}}),{kind});
 assert.throws(()=>verify({...envelope,result:{kind:'blocked',resultRef:ready.resultRef}}));
});
test('reject signature changes and a signed reply to different exact bytes',()=>{
 assert.throws(()=>verify(envelope,{signature:'0'.repeat(64)}));
 assert.throws(()=>verify(envelope,{requestRaw:raw+' '}));
 assert.throws(()=>verify({...envelope,requestHash:'sha256:'+'b'.repeat(64)}));
 assert.throws(()=>verify({...envelope,requestId:ready.resultRef}));
 assert.throws(()=>verify({...envelope,issuedAt:now}));
});
test('reject expired scope, stale request, unknown or duplicate questions and foreign tenant',()=>{
 assert.throws(()=>verify(envelope,{expiresAt:now}));
 assert.throws(()=>verify(envelope,{now:now+31000,expiresAt:now+40000}));
 for(const outcome of [{...ready.outcome,tenantId:ready.resultRef},
 {...ready.outcome,questions:[{field:'owner',text:'secret?'}]},
 {...ready.outcome,questions:[ready.outcome.questions[0],ready.outcome.questions[0]]}])
 assert.throws(()=>verify({...envelope,result:{...ready,outcome}}));
});
const customerPayload={payload_type:'landing_page_draft_v1',draft_status:'DRAFT_ONLY',page_goal:'lead',business_type:'b2b',offer_ref:null,claims_verified:false,contains_ai_generated_content:false,legal:{imprint_url:null,privacy_url:null,withdrawal_url:null,order_on_page:false},social_proof:[],trust_facts:[],faq:[]};
test('draft needs full trusted validator and never promotes production readiness',()=>{
 const outcome={status:'draft_ready',...scope,productionReady:false,reviewRequired:true,payload:customerPayload};
 const e={...envelope,result:{...ready,outcome}};
 assert.throws(()=>verify(e));
 assert.throws(()=>verify(e,{validateDraft:()=>false}));
 assert.deepEqual(verify(e,{validateDraft:p=>p.payload_type==='landing_page_draft_v1'}).outcome,outcome);
 assert.throws(()=>verify({...e,result:{...ready,outcome:{...outcome,productionReady:true}}},{validateDraft:()=>true}));
});

test('even a permissive generic validator cannot grant operator or sales policy',()=>{
 const outcome={status:'draft_ready',...scope,productionReady:false,reviewRequired:true,payload:customerPayload};
 for(const changes of [{page_goal:'sale'},{offer_ref:{artifact_id:'foreign'}},{claims_verified:true},
 {contains_ai_generated_content:true},{legal:{...customerPayload.legal,order_on_page:true}},
 {legal:{...customerPayload.legal,privacy_url:'https://example.invalid'}},{social_proof:[{quote:'fake'}]},
 {trust_facts:['unverified']},{faq:[{}]},{ab_variant:{}},{conversion_goal:{}},{draft_status:'PUBLISHED'}]){
  assert.throws(()=>verify({...envelope,result:{...ready,outcome:{...outcome,payload:{...customerPayload,...changes}}}},{validateDraft:()=>true}));
 }
});
test('trusted validator cannot mutate returned signed payload',()=>{
 const outcome={status:'draft_ready',...scope,productionReady:false,reviewRequired:true,payload:customerPayload};
 const result=verify({...envelope,result:{...ready,outcome}},{validateDraft:p=>{p.legal.order_on_page=true;return true}});
 assert.equal(result.outcome.payload.legal.order_on_page,false);
});
