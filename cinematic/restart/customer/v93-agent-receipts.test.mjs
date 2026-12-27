import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createExecution,transition,localBrief,runLocalExecution} from './worker-control.mjs';
import {executionReceipt} from './execution-receipt.mjs';
import {validWorkerReceipt,makeWorkerClient,domains} from './agent-queue.mjs';
import {makeWorkerService} from './worker-service.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',u='33333333-3333-4333-8333-333333333333',id='44444444-4444-4444-8444-444444444444',rid='55555555-5555-4555-8555-555555555555',session='66666666-6666-4666-8666-666666666666',token='77777777-7777-4777-8777-777777777777';
const order={id,tenant_id:a,created_by:u,status:'draft',domain:'logistics',goal:'Wareneingang prüfen'};
const receipt={id:rid,userId:u,sessionId:session,tenantId:a,orderId:id,domain:order.domain,goal:order.goal,role:'member',approved:true,mode:'local_plan',expiresAt:600000};
const create=()=>createExecution(order,receipt,1000);
const change=(row,type,extra={},at=2000)=>transition(row,{type,tenantId:a,expectedVersion:row.version,token,...extra},at);
const options={tenantId:a,orderId:id,now:5000};
const done=()=>{const r=change(change(create(),'claim'),'start');return change(r,'complete',{result:localBrief(r)})};
test('V93 all eight domains create distinct plans with four expected artifacts and acceptance criteria',()=>{
 const plans=Object.keys(domains).map(domain=>localBrief({...create(),domain}));
 assert.equal(new Set(plans).size,8);
 for(const p of plans){assert.equal(p.match(/Erwartetes Artefakt:/g).length,4);assert.equal(p.match(/Abnahmekriterium:/g).length,4);assert.match(p,/nicht fachlich abgearbeitet/);assert.match(p,/Keine externe Ausführung, kein Modellaufruf/);assert.ok(p.length<8000)}
 assert.throws(()=>localBrief({...create(),domain:'owner'}));
 assert.throws(()=>localBrief({...create(),mode:'external'}));
});
test('V93 receipt validates history, exposes only customer-safe fields and binds SHA-256 to exact result',()=>{
 const raw=done(),p=executionReceipt(raw,options);
 assert.equal(p.status,'review_pending');assert.equal(p.receipt.version,3);assert.equal(p.receipt.resultSha256,createHash('sha256').update(raw.result,'utf8').digest('hex'));
 assert.equal(validWorkerReceipt(p),true);assert.equal(p.receipt.externalExecution,false);assert.equal(p.receipt.modelInvocation,false);
 assert.equal(p.receipt.events.length,4);assert.equal(p.result,raw.result);
 for(const secret of [u,session,token])assert.ok(!JSON.stringify(p).includes(secret));
 assert.throws(()=>executionReceipt(raw,{...options,tenantId:b}));
 assert.throws(()=>executionReceipt({...raw,version:2},options));
 assert.throws(()=>executionReceipt({...raw,events:[...raw.events.slice(0,3),{event:'cancelled',at:2000}]},options));
 assert.throws(()=>executionReceipt({...raw,result:null},options));
 assert.throws(()=>executionReceipt({...raw,events:[...raw.events.slice(0,3),{event:'result_ready',at:9999}]},options));
});
test('V93 stale leases are explicit warnings, not retries or fabricated cancellation',()=>{
 const claimed=change(create(),'claim'),running=change(claimed,'start');
 const p=executionReceipt(running,{...options,now:62000});
 assert.equal(p.status,'running');assert.equal(p.receipt.recoveryRequired,true);assert.equal(p.result,null);
 assert.equal(validWorkerReceipt(p),true);
 assert.equal(executionReceipt(change(running,'expire',{},62000),{...options,now:62000}).status,'uncertain');
 assert.equal(executionReceipt(create(),{...options,now:600000}).receipt.recoveryRequired,true);
});
test('V93 worker client rejects inconsistent receipt and accepts legacy response without claiming receipt',async()=>{
 const p=executionReceipt(done(),options),cfg={agentQueue:true,localWorker:true};
 const client=e=>makeWorkerClient(cfg,async()=>Response.json({tenantId:a,orderId:id,execution:e}));
 assert.deepEqual(await client(p).status('test',a,id),p);
 await assert.rejects(client({...p,receipt:{...p.receipt,externalExecution:true}}).status('test',a,id));
 await assert.rejects(client({...p,receipt:{...p.receipt,events:p.receipt.events.slice(1)}}).status('test',a,id));
 await assert.rejects(client({...p,receipt:{...p.receipt,resultSha256:'bad'}}).status('test',a,id));
 const legacy={id:rid,status:'review_pending',result:'alt'};
 assert.deepEqual(await client(legacy).status('test',a,id),legacy);
});
test('V93 service returns existing authorized execution on repeated start without new writes',async()=>{
 const raw=done();let reads=0;
 const svc=makeWorkerService({env:{CUSTOMER_WORKER_LOCAL_ENABLED:'true',CUSTOMER_WORKER_STORAGE_VERIFIED:'true',CUSTOMER_AGENT_QUEUE_RLS_VERIFIED:'true'},now:()=>5000,authenticate:async()=>({userId:u,sessionId:session,expiresAt:600000}),query:async(sql,params)=>{
  reads++;assert.match(sql,/select e.snapshot/);assert.match(sql,/m.role='member'/);assert.deepEqual(params,[a,id,u,session]);return {rows:[{snapshot:raw}]};
 }});
 const start={tenantId:a,orderId:id,approved:true,mode:'local_plan'};
 const first=await svc.start('test',start),again=await svc.start('test',start);
 assert.equal(first.status,200);assert.deepEqual(first,again);assert.equal(reads,2);assert.equal(first.body.execution.receipt.version,3);
});
