import test from 'node:test';
import assert from 'node:assert/strict';
import {waitForHostedRelease} from './hosted-release-waiter.mjs';
const expected='a'.repeat(40),old='b'.repeat(40),newer='c'.repeat(40);
const response=(commit,status=200,extra={})=>({status,json:async()=>({commit,...extra})});
function clock(){let t=0;return {now:()=>t,sleep:async ms=>{t+=ms},tick:ms=>{t+=ms}};}
const opts=c=>({timeoutMs:100,pollMs:20,requestMs:15,now:c.now,sleep:c.sleep});
test('waits for exact expected gateway commit, ignores previous/newer identities and temporary unavailability',async()=>{
 const c=clock();let calls=0;
 const queue=[response(old),response(newer),new Error('temporarily unavailable'),response(expected,503),response(expected,200,{available:false,access:'invite_only'})];
 const result=await waitForHostedRelease(async ms=>{assert.ok(ms<=15&&ms>0);calls++;const r=queue.shift();if(r instanceof Error)throw r;return r;},expected,opts(c));
 assert.equal(result.commit,expected);assert.equal(calls,5);assert.equal(c.now(),80);assert.equal(result.available,false);
});
test('wrong commit, broken network, and missing expected release never pass',async()=>{
 for(const get of [async()=>response(newer),async()=>{throw Error('offline')},async()=>response(null)]){
  const c=clock();let calls=0;await assert.rejects(waitForHostedRelease(async()=>{calls++;return get()},expected,opts(c)),/Exact deployed release identity not available/);
  assert.equal(c.now(),100);assert.equal(calls,5);
 }
 const c=clock();await assert.rejects(waitForHostedRelease(async()=>{throw Error('must not fetch')},'main',opts(c)),/Exact expected release SHA required/);
});
test('exact release security violation is returned immediately for fail-closed caller, not retried until good',async()=>{
 const c=clock();let calls=0;
 const h=await waitForHostedRelease(async()=>{calls++;return response(expected,200,{access:'public',available:true})},expected,opts(c));
 assert.equal(calls,1);assert.equal(h.available,true);assert.equal(h.access,'public');
});
test('late response after deadline never qualifies and request time budget is bounded',async()=>{
 const c=clock();await assert.rejects(waitForHostedRelease(async ms=>{assert.ok(ms<=15);c.tick(101);return response(expected)},expected,opts(c)),/not available/);
});

test('hosted smoke preserves all positive/negative checks and never retries a failed customer config',async()=>{
 const originalFetch=globalThis.fetch,originalExpected=process.env.EXPECTED_RELEASE_COMMIT,originalExit=process.exitCode;
 let mode='ok',calls=[];
 process.env.EXPECTED_RELEASE_COMMIT=expected;
 globalThis.fetch=async (url,options)=>{
  const path=new URL(url).pathname,origin=options.headers?.Origin||null;calls.push({path,origin});
  if(path==='/health')return response(expected,200,{access:mode==='public'?'public':'invite_only',available:false});
  if(path==='/version.json')return {status:200,headers:{get:()=> 'application/json'},json:async()=>({commit:mode==='static-changed'&&calls.filter(x=>x.path==='/version.json').length>1?newer:expected})};
  if(path==='/customer/')return {status:200,headers:{get:()=> 'text/html'},text:async()=> 'account.mjs dashboard'};
  if(path==='/customer/account.mjs')return {ok:true,text:async()=> 'native-jarvis-ui.mjs'};
  if(path==='/customer/native-jarvis-ui.mjs')return {ok:true,text:async()=> 'mountNativeOrder'};
  if(path==='/account/config'&&origin==='https://foreign.invalid')return {status:403};
  if(path==='/account/config')return {status:mode==='config-down'?503:200,json:async()=>({available:true,url:'https://nflwfylmyhyxsdozkkwy.supabase.co',nativeJarvis:false,localWorker:false,agentQueue:false,model:false})};
  if(path==='/account/me')return {status:401};throw Error('Unexpected mocked route');
 };
 try{
  process.exitCode=0;await import('./hosted-release-smoke.mjs?fixture=ok');
  assert.equal(process.exitCode,0);assert.equal(calls.filter(x=>x.path==='/health').length,2);assert.equal(calls.filter(x=>x.path==='/version.json').length,2);
  assert.equal(calls.filter(x=>x.path==='/account/config').length,2);assert.equal(calls.filter(x=>x.path==='/account/me').length,1);
  mode='config-down';calls=[];await import('./hosted-release-smoke.mjs?fixture=config-down');
  assert.equal(process.exitCode,1);assert.equal(calls.filter(x=>x.path==='/account/config').length,1);assert.equal(calls.filter(x=>x.path==='/account/me').length,0);
  mode='public';calls=[];await import('./hosted-release-smoke.mjs?fixture=public');
  assert.equal(process.exitCode,1);assert.deepEqual(calls.map(x=>x.path),['/version.json','/health']);
  mode='static-changed';calls=[];await import('./hosted-release-smoke.mjs?fixture=static-changed');
  assert.equal(process.exitCode,1);assert.equal(calls.filter(x=>x.path==='/version.json').length,2);assert.equal(calls.filter(x=>x.path==='/account/me').length,1);
 }finally{
  globalThis.fetch=originalFetch;
  if(originalExpected===undefined)delete process.env.EXPECTED_RELEASE_COMMIT;else process.env.EXPECTED_RELEASE_COMMIT=originalExpected;
  process.exitCode=originalExit;
 }
});

test('default readiness window accepts exact release after two minutes without increasing per-request cap',async()=>{
 const c=clock();let calls=0;
 const h=await waitForHostedRelease(async ms=>{calls++;assert.ok(ms<=15000&&ms>0);return response(c.now()>=125000?expected:old)},expected,{now:c.now,sleep:c.sleep});
 assert.equal(h.commit,expected);assert.equal(c.now(),125000);assert.equal(calls,26);
});
test('default four-minute deadline is absolute; wrong identity and responses after deadline fail',async()=>{
 const c=clock();let calls=0;
 await assert.rejects(waitForHostedRelease(async ms=>{calls++;assert.ok(ms<=15000&&ms>0);return response(newer)},expected,{now:c.now,sleep:c.sleep}),/bounded 240s release window/);
 assert.equal(c.now(),240000);assert.equal(calls,48);
 const late=clock();let lateCalls=0;
 await assert.rejects(waitForHostedRelease(async ms=>{lateCalls++;assert.equal(ms,15000);late.tick(240001);return response(expected)},expected,{now:late.now,sleep:late.sleep}),/bounded 240s release window/);
 assert.equal(late.now(),240001);assert.equal(lateCalls,1);
});
