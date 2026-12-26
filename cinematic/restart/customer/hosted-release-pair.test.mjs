import test from 'node:test';
import assert from 'node:assert/strict';
import {readHostedReleasePair} from './hosted-release-pair.mjs';
import {waitForHostedRelease} from './hosted-release-waiter.mjs';
const expected='a'.repeat(40),old='b'.repeat(40),newer='c'.repeat(40);
const stat=(commit,status=200,contentType='application/json')=>({status,headers:{get:()=>contentType},json:async()=>({commit})});
const health=(commit,status=200,flags={access:'invite_only',available:false})=>({status,json:async()=>({commit,...flags})});
test('exact simultaneous static and gateway identities share one request bound',async()=>{
 const seen=[];const result=await readHostedReleasePair(async ms=>{seen.push(['static',ms]);return stat(expected)},async ms=>{seen.push(['gateway',ms]);return health(expected)},expected,123);
 assert.equal(result.status,200);assert.deepEqual(await result.json(),{commit:expected,access:'invite_only',available:false,staticCommit:expected});
 assert.deepEqual(seen,[['static',123],['gateway',123]]);
});
test('static previous, newer, null, missing, malformed, wrong media type and gateway mismatch never qualify',async()=>{
 for(const bad of [stat(old),stat(newer),stat(null),stat(expected,404),stat(expected,200,'text/html'),{status:200,headers:{get:()=> 'application/json'},json:async()=>({unknown:expected})},{status:200,headers:{get:()=> 'application/json'},json:async()=>{throw Error('malformed')}}]){
  const r=await readHostedReleasePair(async()=>bad,async()=>health(expected),expected,10);assert.equal(r.status,503);assert.equal(await r.json(),null);
 }
 for(const bad of [health(old),health(newer),health(null),health(expected,503)]){
  assert.equal((await readHostedReleasePair(async()=>stat(expected),async()=>bad,expected,10)).status,503);
 }
 assert.equal((await readHostedReleasePair(async()=>{throw Error('offline')},async()=>health(expected),expected,10)).status,503);
});
test('exact unsafe gateway is surfaced immediately even during static lag',async()=>{
 const r=await readHostedReleasePair(async()=>stat(old),async()=>health(expected,200,{access:'public',available:true}),expected,10);
 assert.equal(r.status,200);assert.deepEqual(await r.json(),{commit:expected,access:'public',available:true,staticCommit:old});
});
test('invalid expected identity or request bound fails before calls',async()=>{
 for(const args of [['main',10],[expected,0],[expected,Infinity]])await assert.rejects(readHostedReleasePair(async()=>{throw Error('called')},async()=>{throw Error('called')},...args),/Exact release SHA/);
});

test('production waiter combines static and gateway under one deadline, handles lag/ahead, rejects mismatch',async()=>{
 let tick=0,calls=0,st=[old,newer,expected],gw=[expected,old,expected];
 const opts={timeoutMs:100,pollMs:20,requestMs:15,now:()=>tick,sleep:async x=>{tick+=x;}};
 let result=await waitForHostedRelease(ms=>readHostedReleasePair(async req=>{assert.equal(ms,req);calls++;return stat(st.shift());},async req=>{assert.equal(req,ms);return health(gw.shift());},expected,ms),expected,opts);
 assert.equal(result.staticCommit,expected);assert.equal(calls,3);assert.equal(tick,40);
 tick=0;calls=0;
 await assert.rejects(waitForHostedRelease(ms=>readHostedReleasePair(async()=>{calls++;return stat(newer)},async()=>health(expected),expected,ms),expected,opts),/not available/);
 assert.equal(tick,100);assert.equal(calls,5);
 tick=0;calls=0;
 result=await waitForHostedRelease(ms=>readHostedReleasePair(async()=>{calls++;return stat(old)},async()=>health(expected,200,{available:true,access:'public'}),expected,ms),expected,opts);
 assert.equal(calls,1);assert.equal(result.available,true);assert.equal(result.staticCommit,old);
});

test('default readiness window waits for static release after a slower separate deployment',async()=>{
 let tick=0,calls=0;
 const r=await waitForHostedRelease(ms=>readHostedReleasePair(async req=>{assert.equal(req,ms);assert.ok(req<=15000);calls++;return stat(tick>=125000?expected:old)},async req=>{assert.equal(req,ms);return health(tick>=80000?expected:old)},expected,ms),expected,{now:()=>tick,sleep:async x=>{tick+=x}});
 assert.equal(r.commit,expected);assert.equal(r.staticCommit,expected);assert.equal(tick,125000);assert.equal(calls,26);
});

test('timeout identifies stale gateway and exact static using only validated SHA strings',async()=>{
 let tick=0;
 const opts={timeoutMs:100,pollMs:20,requestMs:15,now:()=>tick,sleep:async x=>{tick+=x;}};
 await assert.rejects(waitForHostedRelease(ms=>readHostedReleasePair(async()=>stat(expected),async()=>health(old),expected,ms),expected,opts),e=>{
  assert.match(e.message,new RegExp('gateway='+old+' static='+expected));
  return true;
 });
 assert.equal(tick,100);
 tick=0;
 await assert.rejects(waitForHostedRelease(ms=>readHostedReleasePair(async()=>stat('untrusted secret\nline'),async()=>health('invalid sensitive text'),expected,ms),expected,opts),e=>{
  assert.match(e.message,/gateway=unknown static=unknown/);
  assert.doesNotMatch(e.message,/secret|sensitive/);
  return true;
 });
});
