import test from 'node:test';
import assert from 'node:assert/strict';
import {validateQuery,collectContext,report} from './jarvis.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222';
test('uses only read clients and selected tenant; minimizes context',async()=>{
 const context=await collectContext({clients:{workspace:{list:async(t,n)=>{assert.equal(t,'token');assert.equal(n,a);return [{tenant_id:a,kind:'task',title:'Inventur',status:'open',private:'excluded'}]}},files:{list:async(t,n,p)=>{assert.equal(n,a);assert.equal(p,null);return [{tenant_id:a,kind:'document',name:'Plan.txt',body:'secret'}]}},comms:{list:async()=>[{tenant_id:a,kind:'draft',title:'Anfrage',details:'secret',recipient:'secret@example.com'}]}},token:'token',tenant:a,mode:'overview'});
 assert.equal(context.workspace.state,'ok');assert.equal(context.files.rows[0].title,'Plan.txt');
 assert.ok(!JSON.stringify(context).includes('secret'));assert.ok(!JSON.stringify(context).includes('private'));
 assert.match(report('overview','',context),/Offen: 1/);
});
test('foreign rows fail closed; disabled and unavailable sources not reported as zero',async()=>{
 const c=await collectContext({clients:{workspace:{list:async()=>[{tenant_id:b,kind:'task',title:'Foreign'}]},comms:{list:async()=>{throw Error('offline')}}},token:'token',tenant:a,mode:'overview'});
 assert.equal(c.workspace.state,'unavailable');assert.equal(c.files.state,'disabled');assert.equal(c.comms.state,'unavailable');
 const r=report('overview','',c);assert.match(r,/Abruf fehlgeschlagen/);assert.match(r,/nicht freigeschaltet/);assert.ok(!r.includes('Foreign'));
});
test('task mode never accesses files or communications; unknown actions rejected',async()=>{
 const c=await collectContext({clients:{workspace:{list:async()=>[]},files:{list:()=>assert.fail()},comms:{list:()=>assert.fail()}},token:'token',tenant:a,mode:'tasks'});
 assert.deepEqual(Object.keys(c),['workspace']);assert.throws(()=>validateQuery('send','hello'));assert.throws(()=>validateQuery('search',' '));
 await assert.rejects(collectContext({clients:{},token:'token',tenant:'bad',mode:'overview'}));
});
test('literal title search, bounded scope and no simulated execution',()=>{
 const c={workspace:{state:'ok',rows:[{kind:'task',title:'Inventur',status:'open'},{kind:'project',title:'Logistik'}]}};
 const r=report('search','INVENTUR',c);assert.match(r,/1 Treffer/);assert.match(r,/Inventur/);assert.ok(!r.includes('Logistik'));assert.match(r,/Keine externen Aktionen ausgeführt/);
});
