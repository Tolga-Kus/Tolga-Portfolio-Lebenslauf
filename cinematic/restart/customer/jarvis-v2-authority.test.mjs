import test from 'node:test';
import assert from 'node:assert/strict';
import {makeV2Authority} from './jarvis-v2-authority.mjs';
import {prepareJournalRequest} from './jarvis-v2-request.mjs';
const tenant='11111111-1111-4111-8111-111111111111',order='22222222-2222-4222-8222-222222222222',approval='33333333-3333-4333-8333-333333333333',user='44444444-4444-4444-8444-444444444444',session='55555555-5555-4555-8555-555555555555',now=100000;
const identity={userId:user,sessionId:session,expiresAt:now+120000};
const row={approval_id:approval,tenant_id:tenant,order_id:order,requester:user,session_id:session,goal:'Synthetic logistics pilot',input:{topic:'Warehouse'},protocol_version:2,expires_ms:String(now+60000)};
const grant={tenantId:tenant,capabilityId:'landing_page.draft.generate',tenantScoped:true,availability:'verfügbar',evidenceFresh:true,riskClass:'draft_only'};
function setup({rows=[row],auth=identity,capability=grant}={}){
 let count=0;
 const authorize=makeV2Authority({authenticate:async()=>auth,query:async(sql,params)=>{
  count++;assert.deepEqual(params,[approval,user,session]);
  for(const clause of ['a.protocol_version=2','m.active','a.goal=o.goal',"o.status='draft'",'s.id=a.session_id','a.expires_at>statement_timestamp()'])assert.ok(sql.includes(clause));
  return {rows};
 },resolveCapability:async(t,c)=>{assert.equal(t,tenant);assert.equal(c,grant.capabilityId);return capability},now:()=>now});
 return {authorize,count:()=>count};
}
test('existing immutable approval produces a signable V2 step',async()=>{
 const t=setup(),a=await t.authorize(approval);
 assert.equal(a.step.requestId,approval);assert.equal(a.step.approvalId,approval);
 const prepared=prepareJournalRequest({...a,now,secret:'a'.repeat(64)});
 assert.equal(JSON.parse(prepared.requestRaw).requestId,approval);
 assert.deepEqual(JSON.parse(prepared.requestRaw).input,row.input);
 assert.equal(t.count(),1);
});
test('rejects missing, duplicate, V1 and foreign rows',async()=>{
 for(const rows of [[],[row,row],[{...row,protocol_version:1}],[{...row,requester:session}],[{...row,session_id:user}],[{...row,approval_id:order}],[{...row,expires_ms:String(now)}]])
 assert.equal(await setup({rows}).authorize(approval),null);
});
test('rejects invalid current session and stale or mismatched capability',async()=>{
 for(const auth of [null,{...identity,expiresAt:now}]){const t=setup({auth});assert.equal(await t.authorize(approval),null);assert.equal(t.count(),0)}
 for(const capability of [null,{...grant,evidenceFresh:false},{...grant,tenantId:order}])assert.equal(await setup({capability}).authorize(approval),null);
});
test('every authorization reloads persisted approval and grant',async()=>{
 const t=setup();assert.ok(await t.authorize(approval));assert.ok(await t.authorize(approval));assert.equal(t.count(),2);
});
