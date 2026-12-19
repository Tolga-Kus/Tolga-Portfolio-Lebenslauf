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
