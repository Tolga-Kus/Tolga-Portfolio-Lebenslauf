import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,createHmac} from 'node:crypto';
import {prepareJournalRequest} from './jarvis-v2-request.mjs';
const tenantId='11111111-1111-4111-8111-111111111111',orderId='22222222-2222-4222-8222-222222222222',approvalId='33333333-3333-4333-8333-333333333333',requestId='44444444-4444-4444-8444-444444444444',userId='55555555-5555-4555-8555-555555555555';
const now=100000,secret='a'.repeat(64),capabilityId='landing_page.draft.generate',goal='Synthetic warehouse landing page';
const hash=input=>'sha256:'+createHash('sha256').update(JSON.stringify(Object.fromEntries(Object.keys(input).sort().map(k=>[k,input[k]])))).digest('hex');
const input={topic:'Warehouse pilot',pageGoal:'lead',businessType:'b2b'};
const fixture={order:{id:orderId,tenantId,goal,capabilityId,mode:'draft_only'},approval:{id:approvalId,userId,tenantId,orderId,goal,capabilityId,mode:'draft_only',approved:true,expiresAt:now+60000},capability:{tenantId,capabilityId,tenantScoped:true,availability:'verfügbar',evidenceFresh:true,riskClass:'draft_only'},step:{requestId,tenantId,orderId,approvalId,inputHash:hash(input)},input,now,secret};
test('binds immutable step identity and exact signed request bytes',()=>{
 const r=prepareJournalRequest(fixture);
 assert.deepEqual(JSON.parse(r.requestRaw),{version:2,requestId,issuedAt:now,tenantId,orderId,approvalId,input});
 assert.equal(r.signature,createHmac('sha256',Buffer.from(secret,'hex')).update('mos-customer-draft-v2:request\n'+r.requestRaw).digest('hex'));
 assert.deepEqual(Object.keys(r).sort(),['expiresAt','requestRaw','signature']);
 const again=prepareJournalRequest({...fixture,now:now+1,input:{businessType:'b2b',topic:'Warehouse pilot',pageGoal:'lead'}});
 assert.equal(JSON.parse(again.requestRaw).requestId,requestId);
});
test('rejects altered input and cross-tenant or approval step',()=>{
 for(const patch of [{input:{...input,topic:'changed'}},{step:{...fixture.step,tenantId:userId}},{step:{...fixture.step,approvalId:userId}},{step:{...fixture.step,requestId:'new'}},{step:null}])
 assert.throws(()=>prepareJournalRequest({...fixture,...patch}));
});
test('rejects expired or unverified authority',()=>{
 for(const patch of [{now:fixture.approval.expiresAt},{approval:{...fixture.approval,approved:false}},{capability:{...fixture.capability,evidenceFresh:false}},{capability:{...fixture.capability,tenantScoped:false}},{secret:'invalid'}])
 assert.throws(()=>prepareJournalRequest({...fixture,...patch}));
});
test('rejects provider directives and invalid fields even with matching step hash',()=>{
 for(const bad of [{publish:true},{pageGoal:'sale'},{topic:'<script>'},{benefits:['one']},{steps:['one']},{businessType:'owner'},{topic:'a'.repeat(91)}]){
 const changed={...input,...bad};
 assert.throws(()=>prepareJournalRequest({...fixture,input:changed,step:{...fixture.step,inputHash:hash(changed)}}));
 }
});
test('allows bounded incomplete input to request clarifications',()=>{
 const partial={topic:'',benefits:[],steps:[]};
 const r=prepareJournalRequest({...fixture,input:partial,step:{...fixture.step,inputHash:hash(partial)}});
 assert.deepEqual(JSON.parse(r.requestRaw).input,partial);
});
