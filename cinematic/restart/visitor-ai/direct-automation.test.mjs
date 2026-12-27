import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDirectAutomation} from './direct-automation.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {buildPrograms} from '../programs/build.mjs';
test('Jarvis executes original workflow engine, binds review to current draft and exports only completed results',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'mos-flow-adapter-'));
 try{
 await buildPrograms(dir);
 const model=await makeDirectAutomation(()=>import(pathToFileURL(join(dir,'automation-studio.mjs')).href));
 assert.throws(()=>model.report());assert.throws(()=>model.approve('pruefung'));
 assert.equal(model.run().status,'awaiting_review');assert.throws(()=>model.approve('wrong'));assert.throws(()=>model.report());
 assert.equal(model.approve('pruefung').status,'completed');assert.equal(JSON.parse(model.report()).results.at(-1).output.externalExecution,false);
 const draft=JSON.parse(model.draft());draft.steps[1].input.value=31;model.replace(JSON.stringify(draft));assert.throws(()=>model.report());assert.throws(()=>model.approve('pruefung'));
 assert.equal(model.run().status,'condition_stopped');assert.throws(()=>model.report());assert.throws(()=>model.approve('pruefung'));
 const old=model.draft();assert.throws(()=>model.replace('{}'));assert.equal(model.draft(),old);
 model.sample();assert.equal(model.run().status,'awaiting_review');model.invalidate();assert.throws(()=>model.approve('pruefung'));
 draft.steps[1].input.value=20;draft.steps.splice(-1,0,{id:'pruefung2',type:'review',input:{note:'Zweite fachliche Prüfung'}});model.replace(JSON.stringify(draft));
 assert.equal(model.run().status,'awaiting_review');assert.equal(model.approve('pruefung').status,'awaiting_review');assert.equal(model.approve('pruefung2').status,'completed');
 }finally{await rm(dir,{recursive:true,force:true})}
});
