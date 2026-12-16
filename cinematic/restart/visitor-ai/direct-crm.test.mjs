import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDirectCrm} from './direct-crm.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {buildPrograms} from '../programs/build.mjs';
test('direct CRM creates, edits, calculates and exports through the original CRM engine',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'mos-crm-adapter-'));
 try{
 await buildPrograms(dir);
 const load=()=>import(pathToFileURL(join(dir,'crm.mjs')).href);
 const c=await makeDirectCrm(load),input={id:'TEST-1',company:'Musterbetrieb',service:'Prozessanalyse',stage:'proposal',netCents:'1000.50',costCents:'200',followUp:'2026-12-15',note:'Intern'};
 c.save(input);assert.equal(c.report('2026-12-16').openContributionCents,80050);assert.equal(c.report('2026-12-16').dueCount,1);
 assert.throws(()=>c.save(input));assert.throws(()=>c.save({...input,publish:'true'}));
 c.save({...input,stage:'won'},'TEST-1');assert.equal(c.report('2026-12-16').dueCount,0);
 const offer=c.offer('TEST-1');assert.match(offer,/Unverbindlicher Angebotsentwurf/);assert.match(offer,/1.000,50/);assert.doesNotMatch(offer,/Intern|Variable Kosten|Deckungsbeitrag/);
 const copy=await makeDirectCrm(load);assert.equal(copy.import(c.backup()),1);assert.deepEqual(copy.list(),c.list());
 assert.throws(()=>copy.import('{}'));assert.equal(copy.list().length,1);assert.throws(()=>copy.offer('missing'));
 assert.equal(copy.sample(),3);assert.equal(c.list().length,1);
 }finally{await rm(dir,{recursive:true,force:true})}
});
