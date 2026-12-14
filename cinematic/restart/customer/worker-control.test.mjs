import test from 'node:test';
import assert from 'node:assert/strict';
import {createExecution,transition,localBrief,runLocalExecution} from './worker-control.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',u='33333333-3333-4333-8333-333333333333',id='44444444-4444-4444-8444-444444444444',receiptId='55555555-5555-4555-8555-555555555555',session='66666666-6666-4666-8666-666666666666',token='77777777-7777-4777-8777-777777777777',other='88888888-8888-4888-8888-888888888888';
const order={id,tenant_id:a,created_by:u,status:'draft',domain:'logistics',goal:'Wareneingang prüfen'};
const receipt={id:receiptId,userId:u,sessionId:session,tenantId:a,orderId:id,domain:order.domain,goal:order.goal,role:'member',approved:true,mode:'local_plan',expiresAt:600000};
const create=()=>createExecution(order,receipt,1000);
const change=(row,type,extra={},at=2000)=>transition(row,{type,tenantId:a,expectedVersion:row.version,token,...extra},at);
function memory(initial){
 let row=initial;
 return {async get(key){return key===row.id?row:null},async compareAndSwap(key,version,next){if(key!==row.id||row.version!==version||next.tenantId!==row.tenantId||next.id!==row.id)return false;row=next;return true},read:()=>row};
}
test('approval is bound to tenant, order, creator or owner, domain, goal and expiry',()=>{
 assert.equal(create().status,'queued');
 for(const patch of [{tenantId:b},{approved:false},{goal:'other'},{domain:'coding'},{role:'member',userId:other},{mode:'external'},{expiresAt:1000},{expiresAt:999999},{sessionId:'bad'},{orderId:other}])assert.throws(()=>createExecution(order,{...receipt,...patch},1000));
 assert.throws(()=>createExecution({...order,status:'cancelled'},receipt,1000));
 assert.equal(createExecution(order,{...receipt,role:'owner',userId:other},1000).requester,other);
});
test('lease fencing, version and tenant checks prevent stale or wrong-worker completion',()=>{
 const queued=create(),claimed=change(queued,'claim'),running=change(claimed,'start');
 assert.throws(()=>change(queued,'complete',{result:'test'}));
 assert.throws(()=>change(claimed,'start',{token:other}));
 assert.throws(()=>change(running,'complete',{token:other,result:'test'}));
 assert.throws(()=>change(running,'complete',{tenantId:b,result:'test'}));
 assert.throws(()=>change(running,'complete',{expectedVersion:0,result:'test'}));
 assert.throws(()=>change(running,'complete',{result:'test'},62000));
 assert.throws(()=>change(running,'complete',{result:'x'.repeat(8001)}));
 const done=change(running,'complete',{result:localBrief(running)});
 assert.equal(done.status,'review_pending');assert.equal(done.lease,null);assert.equal(done.events.length,4);
 assert.throws(()=>change(done,'claim'));
});
test('expired running lease is uncertain, not retried; unstarted lease cancels',()=>{
 const claimed=change(create(),'claim'),running=change(claimed,'start');
 assert.equal(change(claimed,'expire',{},62000).status,'cancelled');
 const expired=change(running,'expire',{},62000);assert.equal(expired.status,'uncertain');
 assert.throws(()=>change(expired,'claim',{},62001));
 assert.throws(()=>change(expired,'complete',{result:'late'},62001));
 assert.equal(change(create(),'expire',{},600000).status,'cancelled');
});
test('only one concurrent worker wins an atomic CAS and returns a deterministic brief',async()=>{
 const repository=memory(create()),params={id:receiptId,tenantId:a,repository,authorize:async()=>true,now:()=>2000};
 const results=await Promise.all([runLocalExecution({...params,token}),runLocalExecution({...params,token:other})]);
 assert.equal(results.filter(x=>x.status==='review_pending').length,1);
 assert.equal(results.filter(x=>x.status==='not_claimed').length,1);
 assert.equal(repository.read().status,'review_pending');
 assert.match(repository.read().result,/Keine externe Ausführung, kein Modellaufruf/);
 assert.equal(repository.read().events.filter(x=>x.event==='started').length,1);
});
test('revoked permission blocks start or result; foreign tenant never touches worker',async()=>{
 for(const allowed of [0,1,2]){
  const repository=memory(create());let checks=0;
  const r=await runLocalExecution({id:receiptId,tenantId:a,token,repository,authorize:async()=>checks++<allowed,now:()=>2000});
  assert.equal(r.status,allowed===0?'not_authorized':'failed');
  assert.equal(repository.read().result,null);
 }
 const repository=memory(create());
 const foreign=await runLocalExecution({id:receiptId,tenantId:b,token,repository,authorize:async()=>{throw Error('must not check')},now:()=>2000});
 assert.equal(foreign.status,'not_claimed');assert.equal(repository.read().status,'queued');
});
test('lost completion write stays unconfirmed and is not automatically repeated',async()=>{
 const repository=memory(create()),cas=repository.compareAndSwap;
 repository.compareAndSwap=async(key,version,next)=>next.status==='review_pending'?false:cas(key,version,next);
 const params={id:receiptId,tenantId:a,token,repository,authorize:async()=>true,now:()=>2000};
 assert.equal((await runLocalExecution(params)).status,'unconfirmed');
 assert.equal(repository.read().status,'running');
 assert.equal((await runLocalExecution(params)).status,'not_claimed');
 const expired=change(repository.read(),'expire',{},62000);assert.equal(expired.status,'uncertain');
});
