import test from 'node:test';
import assert from 'node:assert/strict';
import {searchKnowledge,knowledgeReport,LIMITS} from './knowledge.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',folder='33333333-3333-4333-8333-333333333333',file='44444444-4444-4444-8444-444444444444';
const node={tenant_id:a,parent_id:folder,id:file,kind:'document',name:'Prozess.md'};
const input={token:'token',tenant:a,query:'INVENTUR'};
test('nested document search with literal matching and verifiable line references',async()=>{
 const client={list:async(t,n,p)=>{assert.equal(t,'token');assert.equal(n,a);return p===null?[{tenant_id:a,parent_id:null,id:folder,kind:'folder',name:'Logistik'}]:[node]},preview:async(t,n,p,id)=>{assert.equal(n,a);assert.equal(p,folder);assert.equal(id,file);return {...node,body:'Einleitung\r\nInventur jeden Montag.\nEnde'}}};
 const r=await searchKnowledge({...input,client});
 assert.equal(r.documents,1);assert.deepEqual(r.hits,[{path:'Logistik / Prozess.md',line:2,excerpt:'Inventur jeden Montag.'}]);assert.match(knowledgeReport(r),/Zeile 2/);
});
test('foreign tenant and mismatched document metadata never leak text',async()=>{
 const r=await searchKnowledge({...input,client:{list:async()=>[{...node,parent_id:null}],preview:async()=>({...node,parent_id:null,tenant_id:b,body:'Inventur Geheim'})}});
 assert.equal(r.failed,1);assert.equal(r.hits.length,0);assert.ok(!knowledgeReport(r).includes('Geheim'));
 const x=await searchKnowledge({...input,client:{list:async()=>[{...node,parent_id:null,tenant_id:b}],preview:()=>assert.fail()}});
 assert.equal(x.failed,1);
});
test('bounded traversal and preview count; disabled and incomplete results labelled',async()=>{
 const rows=Array.from({length:50},(_,i)=>({...node,parent_id:null,id:'44444444-4444-4444-8444-'+String(i).padStart(12,'0')}));
 const r=await searchKnowledge({...input,client:{list:async()=>rows,preview:async(t,n,p,id)=>({...rows.find(x=>x.id===id),body:'Inventur\nInventur\nInventur\nInventur'})}});
 assert.equal(r.documents,LIMITS.documents);assert.equal(r.hits.length,LIMITS.hits);assert.equal(r.limited,true);
 assert.match(knowledgeReport(r),/Suchlimit/);
 assert.match(knowledgeReport(await searchKnowledge({...input,client:null})),/nicht freigeschaltet/);
});
test('stale requests stop further reads; invalid queries rejected',async()=>{
 let active=true;
 await assert.rejects(searchKnowledge({...input,isCurrent:()=>active,client:{list:async()=>{active=false;return []},preview:()=>assert.fail()}}),/abgebrochen/);
 await assert.rejects(searchKnowledge({...input,query:' ',client:null}));
});
