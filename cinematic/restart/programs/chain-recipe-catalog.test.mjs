import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,findRecipe,searchRecipes,summarize,validateRecipe,healingDecision,relatedRecipes,localTemplateForRecipe} from './chain-recipe-catalog.mjs';
test('exactly 10,000 stable distinct recipes, with blocked and eligible candidates counted honestly',()=>{
 const rows=catalog(); assert.equal(rows.length,10000); assert.equal(new Set(rows.map(r=>r.id)).size,10000);
 assert.deepEqual(rows.map(x=>x.id),catalog().map(x=>x.id));
 assert.equal(new Set(rows.map(x=>x.scenario.id)).size,100);
 assert.equal(new Set(rows.map(x=>x.outcome.id)).size,20);
 assert.equal(new Set(rows.map(x=>x.strategy.id)).size,5);
 const count=summarize(rows);assert.equal(count.total,10000);assert.equal(count.eligible+count.blocked,10000);assert.equal(count.eligible,6535);assert.equal(count.blocked,3465);assert.equal(count.nativeVerified,0);
 assert.ok(rows.every(r=>validateRecipe(r)));assert.equal(rows.reduce((n,r)=>n+relatedRecipes(r.id).length,0),19615);
});
test('specific workflow graph contains type-correct dependencies, manual release, denied authority and no effects',()=>{
 const r=findRecipe('MOS-CAT-warehouse-inbound--process--review');
 assert.ok(r);assert.equal(r.eligibility,'candidate');assert.equal(r.nativeStatus,'not_verified');
 assert.equal(r.authority,'none');assert.equal(r.executionAuthorized,false);assert.equal(r.externalEffect,false);
 assert.equal(r.stages.at(-1).effect,'external_action_not_implemented');
 assert.ok(r.stages.find(x=>x.kind==='manual_gate'));
 assert.ok(r.stages.every(x=>x.requiredEvidence.length));
 assert.ok(r.stages.some(x=>x.capability==='automation.workflow_draft.generate'));
 const blocked=findRecipe('MOS-CAT-clinic-admissions--social--review');assert.equal(blocked.eligibility,'blocked');assert.ok(blocked.blockedReasons.length);
 const forged=structuredClone(r);forged.executionAuthorized=true;assert.equal(validateRecipe(forged),false);
 const broken=structuredClone(r);broken.stages.at(-1).dependsOn=['missing'];assert.equal(validateRecipe(broken),false);
});
test('search filters and pagination reflect deterministic catalog, not generated claims',()=>{
 const page=searchRecipes({query:'wareneingang',outcome:'process',strategy:'review',status:'candidate',limit:20,offset:0});
 assert.equal(page.total,1);assert.equal(page.items[0].scenario.id,'warehouse-inbound');
 const a=searchRecipes({limit:20,offset:0}),b=searchRecipes({limit:20,offset:20});
 assert.ok(a.items.every(x=>!b.items.some(y=>y.id===x.id)));
 assert.throws(()=>searchRecipes({limit:10000}));assert.throws(()=>searchRecipes({status:'live'}));
 assert.equal(findRecipe('__proto__'),null);
});
test('healing is bounded, deterministic, and never retries or grants authority for external action',()=>{
 const r=findRecipe('MOS-CAT-warehouse-inbound--process--review'),stage=r.stages.find(x=>x.kind==='draft');
 assert.equal(healingDecision(r,stage.id,'validation',0).action,'manual_review');
 assert.equal(healingDecision(r,stage.id,'transient',0).action,'retry_local_draft');
 assert.equal(healingDecision(r,stage.id,'transient',stage.healing.maxRetries).action,'stop_and_review');
 assert.equal(healingDecision(r,r.stages.at(-1).id,'transient',0).action,'stop_and_review');
 assert.equal(healingDecision(r,stage.id,'permission_denied',0).action,'stop_and_review');
 assert.equal(healingDecision(r,stage.id,'unknown',0).action,'stop_and_review');
 assert.equal(healingDecision(findRecipe('MOS-CAT-clinic-admissions--social--review'),stage.id,'transient',0).action,'stop_and_review');
});

test('related candidates have deterministic same-scenario review links, not execution edges',()=>{
 const r=findRecipe('MOS-CAT-warehouse-inbound--process--review');
 const links=relatedRecipes(r.id);assert.ok(links.length>=2);
 assert.ok(links.every(l=>l.transferMode==='manual_rebrief'&&l.executionAuthorized===false&&findRecipe(l.targetId).eligibility==='candidate'&&findRecipe(l.targetId).scenario.id===r.scenario.id));
 assert.deepEqual(relatedRecipes('MOS-CAT-clinic-admissions--social--review'),[]);
 assert.deepEqual(relatedRecipes('invalid'),[]);
});

test('only explicit compatible single-case plans link to existing local partial templates',()=>{
 const rows=catalog();const links=rows.filter(r=>localTemplateForRecipe(r.id)!==null);assert.equal(links.length,5);
 const delivery=localTemplateForRecipe('MOS-CAT-warehouse-inbound--process--review');
 assert.equal(delivery.href,'./automation-studio.html?goal=delivery');assert.equal(delivery.executionAuthorized,false);assert.equal(delivery.externalEffect,false);assert.equal(delivery.nativeStatus,'not_verified');
 assert.equal(localTemplateForRecipe('MOS-CAT-warehouse-inbound--process--batch'),null);
 assert.equal(localTemplateForRecipe('MOS-CAT-clinic-admissions--social--review'),null);
 assert.equal(localTemplateForRecipe('MOS-CAT-warehouse-inbound--quality--review'),null);
});
