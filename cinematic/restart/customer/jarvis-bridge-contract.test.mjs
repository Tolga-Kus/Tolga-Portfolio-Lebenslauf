import test from 'node:test';
import assert from 'node:assert/strict';
import {buildJarvisHandoff,newBridgeState,applyJarvisEvent,buildJarvisReply,acknowledgeJarvisReply} from './jarvis-bridge-contract.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',id='33333333-3333-4333-8333-333333333333',approvalId='44444444-4444-4444-8444-444444444444',remoteId='55555555-5555-4555-8555-555555555555',questionId='66666666-6666-4666-8666-666666666666';
const capabilityId='landing_page.draft.generate',order={id,tenantId:a,goal:'Synthetischer Landingpage-Entwurf',capabilityId,mode:'draft_only'},approval={id:approvalId,userId:b,tenantId:a,orderId:id,goal:order.goal,capabilityId,mode:'draft_only',approved:true,expiresAt:60000},capability={capabilityId,tenantId:a,tenantScoped:true,availability:'verfügbar',evidenceFresh:true,riskClass:'draft_only'};
const make=(patch={})=>buildJarvisHandoff({order,approval,capability,now:1000,...patch});
const ev=(seq,kind,patch={})=>({version:1,tenantId:a,orderId:id,approvalId,remoteId,seq,kind,text:'Testmeldung',...patch});
test('handoff requires live tenant scope, fresh capability evidence and exact unexpired approval',()=>{
 assert.equal(make().idempotencyKey,approvalId);
 for(const p of [{tenantScoped:false},{evidenceFresh:false},{availability:'unbestätigt'},{tenantId:b},{riskClass:'effect'}])assert.throws(()=>make({capability:{...capability,...p}}));
 for(const p of [{approved:false},{goal:'anderes Ziel'},{expiresAt:1000},{mode:'effect'}])assert.throws(()=>make({approval:{...approval,...p}}));
 assert.throws(()=>make({order:{...order,mode:'effect'}}));
});
test('bidirectional question/answer and draft artifact, correlated and ordered',()=>{
 let s=newBridgeState(make());
 s=applyJarvisEvent(s,ev(1,'ack'));
 s=applyJarvisEvent(s,ev(2,'question',{questionId}));
 const r=buildJarvisReply(s,'Zielgruppe Testbetrieb');
 s=acknowledgeJarvisReply(s,r,{...r,accepted:true,seq:3});
 s=applyJarvisEvent(s,ev(4,'artifact',{artifactId:b}));
 s=applyJarvisEvent(s,ev(5,'draft_ready'));
 assert.equal(s.status,'draft_ready');assert.equal(s.seq,5);assert.equal(s.artifacts.length,1);assert.equal(s.messages[2].kind,'customer_reply');
 assert.throws(()=>applyJarvisEvent(s,ev(6,'progress')));
});
test('reject foreign, duplicate, skipped, fabricated, and premature result events',()=>{
 const s=applyJarvisEvent(newBridgeState(make()),ev(1,'ack'));
 for(const p of [{tenantId:b},{remoteId:b},{seq:1},{seq:3},{kind:'draft_ready'},{kind:'published'},{tool:'gmail.send'},{artifactId:b}])assert.throws(()=>applyJarvisEvent(s,ev(2,'progress',p)));
 assert.throws(()=>buildJarvisReply(s,'unaufgefordert'));
 const q=applyJarvisEvent(s,ev(2,'question',{questionId}));
 const r=buildJarvisReply(q,'Antwort');
 assert.throws(()=>acknowledgeJarvisReply(q,r,{...r,questionId:b,accepted:true,seq:3}));
});
