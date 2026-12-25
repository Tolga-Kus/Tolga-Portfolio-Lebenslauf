import {test} from 'node:test';
import assert from 'node:assert/strict';
import {calculateRoi} from './roi.mjs';

const base={volume:900,before:12,after:9,rate:32,monthly:120,setup:2640};
test('capacity arithmetic and payback',()=>assert.deepEqual(calculateRoi(base),{hours:45,net:1320,payback:2}));
test('slower pilot includes the actual incremental time and costs',()=>assert.deepEqual(calculateRoi({...base,after:15}),{hours:-45,net:-1560,payback:null}));
test('no change or zero volume still includes explicit recurring cost',()=>{
 assert.deepEqual(calculateRoi({...base,after:12}),{hours:0,net:-120,payback:null});
 assert.deepEqual(calculateRoi({...base,volume:0}),{hours:0,net:-120,payback:null});
});
test('reject missing, negative, nonfinite, fractional count and unsafe results',()=>{
 for(const bad of [{volume:undefined},{monthly:-120},{rate:NaN},{before:Infinity},{volume:1.5},{volume:Number.MAX_SAFE_INTEGER+1},{rate:Number.MAX_VALUE}])assert.equal(calculateRoi({...base,...bad}),null);
 assert.equal(calculateRoi(null),null);
});
test('fractional costs and time produce currency precision; sub-cent net never implies positive payback',()=>{
 const result=calculateRoi({volume:60,before:1.1,after:1,rate:20,monthly:.25,setup:1.75});
 assert.ok(Math.abs(result.hours-.1)<1e-10);assert.equal(result.net,1.75);assert.equal(result.payback,1);
 assert.deepEqual(calculateRoi({volume:1,before:1,after:0,rate:.01,monthly:0,setup:1}),{hours:1/60,net:0,payback:null});
});
