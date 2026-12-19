import test from 'node:test';
import assert from 'node:assert/strict';
import {registerLocalExecution,makeWorkerRepository} from './worker-storage.mjs';
import {transition} from './worker-control.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',u='33333333-3333-4333-8333-333333333333',orderId='44444444-4444-4444-8444-444444444444',id='55555555-5555-4555-8555-555555555555',sid='66666666-6666-4666-8666-666666666666',token='77777777-7777-4777-8777-777777777777';
const order={id:orderId,tenant_id:a,created_by:u,status:'draft',domain:'logistics',goal:'Inventur prüfen',role:'member'};
const request={tenantId:a,orderId,approved:true,mode:'local_plan'};
const identity={userId:u,sessionId:sid,expiresAt:500000};
const args={header:'verified',request,authenticate:async()=>identity,now:()=>1000,makeId:()=>id};
async function setup(){
 let snapshot=null;
 const query=async(sql,params)=>{
  if(sql.startsWith('select o.id')){assert.deepEqual(params,[a,orderId,u,sid]);assert.match(sql,/m.active/);return {rows:[order]}}
  assert.match(sql,/insert into customer_private.agent_executions/);assert.match(sql,/on conflict do nothing/);assert.deepEqual(params.slice(0,5),[a,orderId,u,sid,id]);snapshot=JSON.parse(params[5]);return {rows:[{id}]};
 };
 assert.deepEqual(await registerLocalExecution({...args,query}),{id,status:'queued'});
 return snapshot;
}
test('server issues approval only for current saved order, bounded to verified session',async()=>{
 const row=await setup();
 assert.equal(row.requester,u);assert.equal(row.sessionId,sid);assert.equal(row.approvalExpires,identity.expiresAt);assert.equal(row.goal,order.goal);
 for(const req of [{...request,approved:false},{...request,mode:'external'},{...request,role:'owner'}])await assert.rejects(registerLocalExecution({...args,request:req,query:()=>assert.fail('DB called')}));
 await assert.rejects(registerLocalExecution({...args,authenticate:async()=>null,query:()=>assert.fail('DB called')}));
 await assert.rejects(registerLocalExecution({...args,query:async()=>({rows:[]})}));
 let calls=0;await assert.rejects(registerLocalExecution({...args,query:async()=>({rows:++calls===1?[order]:[]})}));assert.equal(calls,2);
});
test('repository validates tenant and version, includes atomic journal and live-access predicates',async()=>{
 const row=await setup();
 const next=transition(row,{type:'claim',tenantId:a,expectedVersion:0,token},2000);
 let updates=0;
 const repo=makeWorkerRepository({tenantId:a,query:async(sql,params)=>{
  assert.deepEqual(params.slice(0,2),[a,id]);
  if(sql.startsWith('select snapshot'))return {rows:[{snapshot:row}]};
  if(sql.startsWith('select 1')){assert.equal(params[2],0);assert.match(sql,/customer_private\.runtime_session_identity\(m\.user_id,\(e\.snapshot->>.sessionId.\)::uuid\)/);assert.doesNotMatch(sql,/auth\./);return {rows:[{}]}}
  assert.match(sql,/e.version=\$3/);assert.match(sql,/e.snapshot->'events'/);assert.match(sql,/m.active/);assert.equal(params[2],0);assert.deepEqual(JSON.parse(params[3]),next);return {rows:++updates===1?[{id}]:[]};
 }});
 assert.deepEqual(await repo.get(id),row);assert.equal(await repo.authorize(row),true);
 assert.equal(await repo.compareAndSwap(id,0,next),true);assert.equal(await repo.compareAndSwap(id,0,next),false);
 await assert.rejects(repo.compareAndSwap(id,1,next));
 await assert.rejects(repo.compareAndSwap(id,0,{...next,tenantId:b}));
 const foreign=makeWorkerRepository({tenantId:b,query:async()=>({rows:[{snapshot:row}]})});
 await assert.rejects(foreign.get(id));
});
