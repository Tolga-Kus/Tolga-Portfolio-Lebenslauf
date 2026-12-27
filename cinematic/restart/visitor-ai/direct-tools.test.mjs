import test from 'node:test';
import assert from 'node:assert/strict';
import {directTools,executeDirectTool} from './direct-tools.mjs';
import {calculate} from './customer-capabilities.mjs';
import {calculateRamp} from './customer-product-factory.mjs';
const load=async()=>({calculate,calculateRamp});
const defaults=id=>Object.fromEntries(directTools[id].fields.map(f=>[f.key,f.value]));
test('runs existing calculator core on user-defined inputs, not fixed examples',async()=>{
 const margin=await executeDirectTool('margin',{...defaults('margin'),units:'100',netRevenueCents:'100.50'},load);
 assert.equal(margin.result.revenueCents,1005000);assert.equal(margin.result.resultBeforeTaxCents,765000);
 assert.equal(margin.externalExecution,false);assert.equal(margin.mode,'local_calculation');
 const ramp=await executeDirectTool('ramp',{...defaults('ramp'),start:'2026-12-15T08:40'},load);
 assert.equal(ramp.result.waitMinutes,30);assert.equal(ramp.result.handlingMinutes,20);
 const roi=await executeDirectTool('roi',{...defaults('roi'),runsPerMonth:'600'},load);
 assert.equal(roi.result.minutesSavedPerMonth,3000);assert.equal(roi.result.estimatedTimeValueCents,200000);
});
test('rejects unknown actions, forged parameters, invalid money, and time order',async()=>{
 for(const id of ['publish','shop','constructor','__proto__',null])await assert.rejects(executeDirectTool(id,{},()=>assert.fail('load')));
 await assert.rejects(executeDirectTool('margin',{...defaults('margin'),publish:'true'},()=>assert.fail('load')));
 for(const v of ['-1','1.001','1e3','1,50','Infinity'])await assert.rejects(executeDirectTool('margin',{...defaults('margin'),netRevenueCents:v},load));
 await assert.rejects(executeDirectTool('ramp',{...defaults('ramp'),end:'2026-12-15T07:00'},load));
});
test('negative net value is not described as a positive payback',async()=>{
 const r=await executeDirectTool('roi',{...defaults('roi'),monthlyCostCents:'2000'},load);
 assert.equal(r.result.paybackMonths,null);assert.match(r.summary,/nicht erreichbar/);
});

import {parseInboundCommand,inboundQuantities,buildInboundDraft} from './direct-tools.mjs';
import {resolveSiteCommand} from './site-command.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {buildPrograms} from '../programs/build.mjs';
const command='Wareneingang 24 erwartet, 22 erhalten, davon 1 beschädigt; Klärfall und Übergabe';
const counts={expected:'24',received:'22',damaged:'1'};
test('strict inbound command routes to local workbench and does not invent quantities',()=>{
 assert.deepEqual(parseInboundCommand(command),counts);
 assert.deepEqual(resolveSiteCommand(command).inbound,counts);
 assert.equal(resolveSiteCommand(command).id,'logistics');
 for(const input of [command+' und versenden','Wareneingang 24 erwartet','Wareneingang etwa 24 erwartet, 22 erhalten, davon 1 beschädigt; Klärfall und Übergabe'])assert.equal(parseInboundCommand(input),null);
 assert.deepEqual(inboundQuantities(counts),{expected:24,received:22,damaged:1,good:21,missing:2,excess:0});
 assert.throws(()=>inboundQuantities({...counts,damaged:'23'}));
 assert.throws(()=>inboundQuantities({...counts,expected:'0'}));
});
test('existing workbench validates and imports inbound draft; no automatic registration',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'mos-inbound-'));
 try{
 await buildPrograms(dir);
 const core=await import(pathToFileURL(join(dir,'logistics-workbench.mjs')).href);
 const fields={...counts,id:'WE-DEMO-001',sku:'ART-DEMO',day:'2027-01-05',shift:'early'};
 const r=await buildInboundDraft(fields,async()=>core);
 assert.equal(r.externalExecution,false);assert.equal(r.shift.team,'inbound');assert.equal(r.shift.priority,'high');
 assert.equal(r.returnCase.state,'review');assert.equal(r.returnCase.damaged,1);
 const records=core.importBackup(r.backup);
 assert.deepEqual(records,{shift:[r.shift],returns:[r.returnCase]});
 assert.equal(core.metrics(records).shortage,2);assert.equal(core.metrics(records).damaged,1);
 await assert.rejects(buildInboundDraft({...fields,day:''},async()=>core));
 await assert.rejects(buildInboundDraft({...fields,received:'24',damaged:'0'},async()=>core));
 }finally{await rm(dir,{recursive:true,force:true})}
});
