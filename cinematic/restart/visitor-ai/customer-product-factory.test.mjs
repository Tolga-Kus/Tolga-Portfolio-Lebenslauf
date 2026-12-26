import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Script} from 'node:vm';
import {buildProductKit,calculateRamp,summarize,selfTest} from './customer-product-factory.mjs';
import {handleCapabilityRequest} from './customer-capabilities.mjs';

const input={template:'rampencontrol-de-tr'};
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
test('V94 creates a reproducible five-file kit; SHA256 and byte lengths match exactly',()=>{
 const kit=buildProductKit(input);
 assert.deepEqual(kit,buildProductKit(input));
 assert.equal(kit.files.length,5);
 assert.equal(kit.manifest.publicationVerified,false);
 assert.equal(kit.manifest.marketValidation,'category_evidence_only');
 assert.equal(kit.manifest.files.length,4);
 for(const entry of kit.manifest.files){
  const f=kit.files.find(f=>f.name===entry.name);
  assert.equal(sha(f.content),entry.sha256);
  assert.equal(Buffer.byteLength(f.content,'utf8'),entry.bytes);
 }
 const manifest=kit.files.find(f=>f.name==='manifest.json').content;
 assert.equal(sha(manifest),kit.manifestSha256);
 assert.deepEqual(JSON.parse(manifest),kit.manifest);
 const html=kit.files.find(f=>f.name==='rampencontrol.html').content;
 assert.match(html,/RampenControl DE\/TR/);
 assert.doesNotMatch(html,/<script[^>]+src=|<link[^>]+href=/i);
 const js=html.match(/<script>([\s\S]+)<\/script>/)[1];
 assert.doesNotThrow(()=>new Script(js));
 const csv=kit.files.find(f=>f.name==='beispiele.csv').content;
 assert.equal(csv.trim().split('\r\n').length,31);
 const report=JSON.parse(kit.files.find(f=>f.name==='tests.json').content);
 assert.equal(report.cases.length,10);
 assert.ok(report.cases.every(c=>c.pass===true));
 assert.equal(report.browserVerified,false);
});
test('V94 rejects arbitrary template, additional inputs and unsafe record IDs',()=>{
 for(const bad of [{template:'custom'}, {...input,filename:'../unsafe'},null,[]])assert.throws(()=>buildProductKit(bad));
 assert.ok(selfTest().every(t=>t.pass===true));
 assert.equal(summarize([]).averageWait,null);
 assert.throws(()=>calculateRamp({id:'=1+1',planned:'2026-01-05T08:00',arrival:'2026-01-05T08:00',start:'2026-01-05T08:00',end:'2026-01-05T08:00'}));
});
test('V94 requires current customer membership and exposes no external side effects',async()=>{
 const tenantId='11111111-1111-4111-8111-111111111111',foreign='22222222-2222-4222-8222-222222222222';
 let memberships=[{tenantId,role:'member'}];
 const readAccount=async()=>({status:200,body:{memberships}});
 const invoke=(body,mode='run')=>handleCapabilityRequest({readAccount,body,mode});
 const request={tenantId,id:'product.kit.generate',input};
 assert.equal((await invoke({...request,tenantId:foreign})).status,403);
 assert.equal((await invoke({...request,input:{template:'rampencontrol-de-tr',publish:true}})).status,400);
 const result=await invoke(request);assert.equal(result.status,200);assert.equal(result.body.externalExecution,false);
 assert.equal(result.body.output.files.length,5);
 assert.equal((await invoke({tenantId},'catalog')).body.localProductTemplates[0].id,'rampencontrol-de-tr');
 memberships=[];assert.equal((await invoke(request)).status,403);
});
