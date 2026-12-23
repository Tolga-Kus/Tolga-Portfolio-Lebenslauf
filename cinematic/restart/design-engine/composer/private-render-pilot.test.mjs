
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {makeSandboxStudioStore} from './private-render-pilot.mjs';
import {createSyntheticPilot,approval,tenant,order,user,session} from './private-render-pilot-fixture.mjs';
import {sha256} from './private-renderer.mjs';
async function temp(t){const root=await mkdtemp(join(tmpdir(),'mos-private-render-'));t.after(()=>rm(root,{recursive:true,force:true}));return {root,store:await makeSandboxStudioStore(root)}}
test('default-off and actual V2 authority checks prevent unapproved storage',async t=>{
 const {root,store}=await temp(t);
 for(const opts of [{enabled:false},{authMode:'missing'},{authMode:'foreign-row'},{authMode:'expire-after-render'},{jobMode:'wrong-hash'},{jobMode:'production'},{jobMode:'changed'},{jobMode:'foreign-scope'}]){
 const f=createSyntheticPilot(store,opts);await assert.rejects(f.run(approval),/PILOT_(?:DISABLED|AUTHORITY_DENIED|VERIFIED_JOB_REQUIRED|VERIFIED_JOB_CHANGED|SCOPE_MISMATCH)/);
 if(opts.enabled===false)assert.deepEqual(f.counters(),{authCalls:0,queryCalls:0,jobCalls:0});
 assert.deepEqual(await readdir(root),[]);
 }
});
test('sandbox writes once, exact persisted envelope and HTML readback survive reopen, foreign scope denied',async t=>{
 const {root,store}=await temp(t);const f=createSyntheticPilot(store),r=await f.run(approval);
 assert.equal(r.status,'stored_sandbox_private');assert.equal(r.browserQa,'not_run');assert.equal(r.published,false);assert.equal(r.productionReady,false);
 assert.equal(f.counters().queryCalls,2);
 const again=await makeSandboxStudioStore(root),saved=await again.get(f.scope,r.ref);
 assert.equal(sha256(saved.html),r.ref.contentHash);assert.equal(saved.receipt.receiptHash,r.renderReceipt.receiptHash);
 const [dir]=await readdir(root),[file]=await readdir(join(root,dir));const bytes=await readFile(join(root,dir,file),'utf8');
 assert.equal(sha256(bytes),r.ref.artifactSha256);assert.notEqual(r.ref.artifactSha256,r.ref.contentHash);
 assert.deepEqual((await f.run(approval)).ref,r.ref);
 await assert.rejects(createSyntheticPilot(store,{name:'Muster Studio Süd'}).run(approval),/PILOT_IMMUTABLE_CONFLICT/);
 for(const s of [{...f.scope,tenantId:order},{...f.scope,ownerId:session},{...f.scope,requestId:order},{...f.scope,missionId:tenant},{...f.scope,stepIndex:2}])await assert.rejects(again.get(s,r.ref),/PILOT_ARTIFACT_NOT_FOUND/);
 await assert.rejects(again.get(f.scope,{...r.ref,artifactSha256:'0'.repeat(64)}),/PILOT_ARTIFACT_NOT_FOUND/);
 await assert.rejects(again.get(f.scope,{...r.ref,contentHash:'0'.repeat(64)}),/PILOT_ARTIFACT_NOT_FOUND/);
 await assert.rejects(again.readSandboxQa(f.scope,r.ref),/PILOT_ARTIFACT_NOT_FOUND/);
 await assert.rejects(again.recordSandboxQa(f.scope,r.ref,{kind:'synthetic_chromium_browser_qa',contentHash:r.ref.contentHash,artifactId:r.ref.artifactId,versionId:r.ref.versionId,artifactSha256:'0'.repeat(64),scope:f.scope,checks:{},browserVersion:'1.0'}),/PILOT_QA_INVALID/);
 // Corrupt stored bytes: no optimistic readback survives exact hash comparison.
 await writeFile(join(root,dir,file),bytes.replace('Muster Studio Nord','Muster Studio Süd'));await assert.rejects(again.get(f.scope,r.ref),/PILOT_ARTIFACT_NOT_FOUND/);
});
