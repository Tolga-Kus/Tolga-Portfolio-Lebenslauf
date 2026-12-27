import test from 'node:test';
import assert from 'node:assert/strict';
import {makeWorkspaceClient} from './workspace.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',id='33333333-3333-4333-8333-333333333333';
const cfg={workspace:true,url:'https://abcdefghijklmnopqrst.supabase.co',key:'sb_publishable_fake_key_for_test'};
const row={id,tenant_id:a,kind:'task',title:'Test',status:'open'};
const reply=rows=>new Response(JSON.stringify(rows),{status:200});
test('workspace requires explicit activation and refuses owner project',()=>{
 assert.throws(()=>makeWorkspaceClient({...cfg,workspace:false}));
 assert.throws(()=>makeWorkspaceClient({...cfg,url:'https://auhccyenplvtcxxjicjg.supabase.co'}));
 assert.throws(()=>makeWorkspaceClient({...cfg,key:'sb_secret_not_public'}));
});
test('reads only selected tenant with user token, rejects foreign rows',async()=>{
 const client=makeWorkspaceClient(cfg,async(url,o)=>{assert.equal(new URL(url).searchParams.get('tenant_id'),'eq.'+a);assert.equal(o.headers.Authorization,'Bearer test');return reply([row])});
 assert.deepEqual(await client.list('test',a),[row]);
 await assert.rejects(makeWorkspaceClient(cfg,async()=>reply([{...row,tenant_id:b}])).list('test',a));
});
test('creates permitted fields and changes only status with tenant and id filter',async()=>{
 const client=makeWorkspaceClient(cfg,async(url,o)=>{const q=new URL(url).searchParams;assert.equal(q.get('tenant_id'),'eq.'+a);const body=JSON.parse(o.body);if(o.method==='POST')assert.deepEqual(body,{tenant_id:a,kind:'task',title:'Test',status:'open'});else{assert.equal(q.get('id'),'eq.'+id);assert.deepEqual(body,{status:'done'})}return reply([{...row,status:o.method==='PATCH'?'done':'open'}])});
 await client.create('test',a,'task',' Test ');await client.setStatus('test',a,id,'done');
 assert.throws(()=>client.create('test',a,'admin','Test'));
 assert.throws(()=>client.setStatus('test',a,id,'admin'));
});
test('empty mutation result is failure, invalid tenant fails before network',async()=>{
 const c=makeWorkspaceClient(cfg,async()=>reply([]));
 await assert.rejects(c.setStatus('test',a,id,'done'));
 await assert.rejects(c.list('test','invalid'));
});
