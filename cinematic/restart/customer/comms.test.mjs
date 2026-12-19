import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeRecord,makeCommsClient} from './comms.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',id='33333333-3333-4333-8333-333333333333';
const cfg={comms:true,url:'https://abcdefghijklmnopqrst.supabase.co',key:'sb_publishable_fake_key_for_test'};
const draft={kind:'draft',title:'Anfrage',recipient:'test@example.com',details:'Hallo',day:''};
const reply=rows=>new Response(JSON.stringify(rows));
test('validates drafts, contacts, dates and requests without sending',()=>{
 assert.deepEqual(normalizeRecord(draft),{...draft,day:null});
 assert.equal(normalizeRecord({kind:'appointment',title:'Termin',day:'2028-02-29'}).day,'2028-02-29');
 assert.equal(normalizeRecord({kind:'contact',title:'Name'}).recipient,null);
 assert.equal(normalizeRecord({kind:'request',title:'Projekt'}).kind,'request');
 for(const input of [{...draft,recipient:'bad'},{...draft,recipient:'a@example.com\nb@example.com'},{kind:'appointment',title:'Termin',day:'2027-02-29'},{kind:'request',title:'Projekt',recipient:'a@example.com'},{...draft,details:'x'.repeat(4001)}])assert.throws(()=>normalizeRecord(input));
});
test('requires explicit activation, refuses private owner project and secret keys',()=>{
 for(const c of [{...cfg,comms:false},{...cfg,url:'https://auhccyenplvtcxxjicjg.supabase.co'},{...cfg,key:'sb_secret_not_public'}])assert.throws(()=>makeCommsClient(c));
});
test('only database requests; tenant and user token scoped, no client-chosen id',async()=>{
 const row={...normalizeRecord(draft),id,tenant_id:a};let calls=0;
 const c=makeCommsClient(cfg,async(url,o)=>{calls++;assert.ok(url.startsWith(cfg.url+'/rest/v1/customer_comms_records?'));assert.equal(new URL(url).searchParams.get('tenant_id'),'eq.'+a);assert.equal(o.headers.Authorization,'Bearer test');if(o.method==='POST')assert.deepEqual(JSON.parse(o.body),{tenant_id:a,...normalizeRecord(draft)});return reply([row])});
 await c.create('test',a,{...draft,id:b,tenant_id:b});assert.deepEqual(await c.list('test',a),[row]);assert.equal(calls,2);
 await assert.rejects(makeCommsClient(cfg,async()=>reply([{...row,tenant_id:b}])).list('test',a));
 await assert.rejects(makeCommsClient(cfg,async()=>reply([])).create('test',a,draft));
});
