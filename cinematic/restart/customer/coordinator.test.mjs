import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlan,stepQuestion,executeStep,summarizePlan,enqueuePlan,queueState,reportFile,QUEUE_LIMIT,ATTEMPT_LIMIT} from './coordinator.mjs';
test('all supported domains route to a bounded specialist plan ending with quality',()=>{
 for(const domain of ['logistics','office','sales','commerce','coding','automation','marketing','quality']){
  const p=createPlan('Prozess verbessern',domain);
  assert.ok(p.steps.length<=3);assert.equal(p.steps.at(-1).agent,'quality');assert.equal(new Set(p.steps.map(s=>s.agent)).size,p.steps.length);
  assert.ok(p.steps.every(s=>s.state==='pending'));
 }
 for(const domain of ['__proto__','owner','execute'])assert.throws(()=>createPlan('Test',domain));
 assert.throws(()=>createPlan(' ','office'));
});
test('each step requires approval and completion of predecessors, without automatic transfer of results',async()=>{
 const p=createPlan('Wareneingang optimieren','logistics');let calls=0;
 const ask=async input=>{calls++;assert.equal(input.tenant,'tenant-a');assert.equal(input.approved,true);assert.ok(input.question.includes(p.goal));assert.ok(!input.question.includes('Antwort mit internen Daten'));return 'Antwort mit internen Daten'};
 const run=(index,approved=true)=>executeStep({plan:p,index,token:'token',tenant:'tenant-a',approved,ask});
 await assert.rejects(run(0,false));await assert.rejects(run(1));assert.equal(calls,0);
 assert.equal(await run(0),true);assert.equal(p.steps[0].state,'done');await assert.rejects(run(0));assert.equal(calls,1);
 await run(1);await run(2);assert.equal(calls,3);
 assert.match(summarizePlan(p),/3 von 3/);assert.match(summarizePlan(p),/keine fachübergreifende KI-Synthese/);
});
test('failure leaves step retryable; stale tenant cannot commit output',async()=>{
 const p=createPlan('Test','coding');
 const args={plan:p,index:0,token:'token',tenant:'tenant-a',approved:true};
 await assert.rejects(executeStep({...args,ask:async()=>{throw Error('limit')}}));assert.equal(p.steps[0].state,'pending');
 let current=true;
 assert.equal(await executeStep({...args,isCurrent:()=>current,ask:async()=>{current=false;return 'foreign'}}),false);
 assert.equal(p.steps[0].output,'');assert.equal(p.steps[0].state,'pending');
 assert.throws(()=>stepQuestion(p,99));
});

test('queue is bounded and creates independent plans without model calls',()=>{
 let q=[];
 for(let i=0;i<QUEUE_LIMIT;i++)q=enqueuePlan(q,'Beispiel '+i,'quality','job-'+i);
 assert.equal(q.length,5);assert.equal(ATTEMPT_LIMIT,12);
 assert.equal(queueState(q[0]),'Wartet auf Freigabe');
 assert.throws(()=>enqueuePlan(q,'Weiter','quality','six'));
 assert.throws(()=>enqueuePlan(q.slice(0,1),'Doppelt','quality','job-0'));
 assert.throws(()=>enqueuePlan([],'Test','owner','invalid'));
 assert.throws(()=>enqueuePlan([],'Test','quality','../wrong'));
 assert.notEqual(q[0].plan.steps,q[1].plan.steps);
});
test('report export requires all steps done, blocks duplicates and ambiguous writes',async()=>{
 const [entry]=enqueuePlan([],'Beispielprozess','quality','report-test');
 assert.throws(()=>reportFile(entry));
 await executeStep({plan:entry.plan,index:0,token:'test',tenant:'tenant-a',approved:true,ask:async()=> 'Prüfkriterien'});
 assert.equal(queueState(entry),'Entwürfe fertig');
 const file=reportFile(entry);
 assert.equal(file.name,'Jarvis-Beratung-report-test.txt');assert.match(file.body,/Prüfkriterien/);
 assert.throws(()=>reportFile({...entry,saved:true}));
 assert.throws(()=>reportFile({...entry,saveUncertain:true}));
 entry.plan.steps[0].output='😀'.repeat(9000);
 assert.throws(()=>reportFile(entry));
});
