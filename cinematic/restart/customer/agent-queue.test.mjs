import test from 'node:test';
import assert from 'node:assert/strict';
import {makeAgentQueueClient,nextSlot,makeWorkerClient} from './agent-queue.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',id='33333333-3333-4333-8333-333333333333',usr='44444444-4444-4444-8444-444444444444';
const cfg={agentQueue:true,url:'https://nflwfylmyhyxsdozkkwy.supabase.co',key:'sb_publishable_fake_key_for_test'};
const row={id,tenant_id:a,slot:1,created_by:usr,domain:'logistics',goal:'QA draft',status:'draft',created_at:'2026-01-01T00:00:00Z'};
const reply=rows=>new Response(JSON.stringify(rows),{status:200});
test('queue is explicitly gated and pinned to the customer project',()=>{
 assert.throws(()=>makeAgentQueueClient({...cfg,agentQueue:false}));
 assert.throws(()=>makeAgentQueueClient({...cfg,url:'https://auhccyenplvtcxxjicjg.supabase.co'}));
 assert.throws(()=>makeAgentQueueClient({...cfg,key:'sb_secret_not_public'}));
});
test('list rejects foreign rows, duplicate slots, unknown profiles and fabricated status',async()=>{
 const client=makeAgentQueueClient(cfg,async(url,o)=>{const u=new URL(url);assert.equal(u.origin,cfg.url);assert.equal(u.pathname,'/rest/v1/customer_agent_orders');assert.equal(u.searchParams.get('tenant_id'),'eq.'+a);assert.equal(o.headers.Authorization,'Bearer test');assert.equal(o.cache,'no-store');return reply([row])});
 assert.deepEqual(await client.list('test',a),[row]);
 for(const rows of [[{...row,tenant_id:b}],[row,{...row,id:b}],[{...row,status:'running'}],[{...row,domain:'owner'}],[{...row,slot:101}]]){
  await assert.rejects(makeAgentQueueClient(cfg,async()=>reply(rows)).list('test',a));
 }
});
test('draft write body cannot set owner, status or execution permission; cancel/delete scoped',async()=>{
 const client=makeAgentQueueClient(cfg,async(url,o)=>{
  const q=new URL(url).searchParams;assert.equal(q.get('tenant_id'),'eq.'+a);
  if(o.method==='POST'){assert.deepEqual(JSON.parse(o.body),{tenant_id:a,slot:1,domain:'logistics',goal:'QA draft'});return reply([row])}
  assert.equal(q.get('id'),'eq.'+id);
  if(o.method==='PATCH'){assert.equal(q.get('status'),'eq.draft');assert.deepEqual(JSON.parse(o.body),{status:'cancelled'})}
  else {assert.equal(o.method,'DELETE');assert.equal(q.get('status'),'eq.cancelled');assert.equal(o.body,undefined)}
  return reply([{...row,status:'cancelled'}]);
 });
 await client.create('test',a,1,'logistics',' QA draft ');await client.cancel('test',a,id);await client.remove('test',a,id);
 assert.throws(()=>client.create('test',a,101,'logistics','x'));
 assert.throws(()=>client.create('test',a,1,'owner','x'));
 assert.throws(()=>client.create('test',a,1,'logistics',' '.repeat(5)));
 await assert.rejects(client.list('test','not-a-uuid'));
});
test('slot allocation fails closed at capacity and stale writes are not silently accepted',async()=>{
 assert.equal(nextSlot([{slot:1},{slot:3}]),2);
 assert.throws(()=>nextSlot(Array.from({length:100},(_,i)=>({slot:i+1}))));
 const empty=makeAgentQueueClient(cfg,async()=>reply([]));await assert.rejects(empty.cancel('test',a,id));
 const conflict=makeAgentQueueClient(cfg,async()=>new Response('{}',{status:409}));await assert.rejects(conflict.create('test',a,1,'logistics','QA draft'),/inzwischen belegt/);
 const mismatch=makeAgentQueueClient(cfg,async()=>reply([{...row,goal:'other'}]));await assert.rejects(mismatch.create('test',a,1,'logistics','QA draft'));
});

test('worker client is separately gated and only sends explicit local action to pinned gateway',async()=>{
 assert.throws(()=>makeWorkerClient({agentQueue:true,localWorker:false}));
 const execution={id,status:'review_pending',result:'Beratungsentwurf'};
 const worker=makeWorkerClient({agentQueue:true,localWorker:true},async(url,o)=>{
  assert.equal(o.headers.Authorization,'Bearer test');assert.equal(o.redirect,'error');
  const data=JSON.parse(o.body);assert.equal(data.tenantId,a);assert.equal(data.orderId,id);
  if(url.endsWith('/start'))assert.deepEqual(data,{tenantId:a,orderId:id,approved:true,mode:'local_plan'});
  else assert.deepEqual(data,{tenantId:a,orderId:id});
  assert.equal(new URL(url).origin,'https://maschine-os-jarvis-api.onrender.com');
  return reply({tenantId:a,orderId:id,execution});
 });
 assert.deepEqual(await worker.status('test',a,id),execution);
 assert.deepEqual(await worker.start('test',a,id),execution);
 const wrong=makeWorkerClient({agentQueue:true,localWorker:true},async()=>reply({tenantId:b,orderId:id,execution}));
 await assert.rejects(wrong.status('test',a,id));
 const hidden=makeWorkerClient({agentQueue:true,localWorker:true},async()=>reply({tenantId:a,orderId:id,execution:{...execution,status:'running'}}));
 await assert.rejects(hidden.status('test',a,id));
});
