import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectNativeReadiness,nativeStartupEvidence} from './native-readiness.mjs';
const tenantId='11111111-1111-4111-8111-111111111111';
const env={CUSTOMER_JARVIS_NATIVE_ENABLED:'true',CUSTOMER_JARVIS_NATIVE_STORAGE_VERIFIED:'true',CUSTOMER_JARVIS_CORE_DESTINATION_VERIFIED:'true',CUSTOMER_AGENT_QUEUE_RLS_VERIFIED:'true',CUSTOMER_JARVIS_DB_SSL_ENFORCEMENT_CONFIRMED:'true',CUSTOMER_JARVIS_CORE_PROJECT_REF:'auhccyenplvtcxxjicjg',CUSTOMER_JARVIS_CORE_COMMIT:'a'.repeat(40),CUSTOMER_JARVIS_DRAFT_CHANNEL_SECRET:'ab'.repeat(32),CUSTOMER_JARVIS_DB_HOST:'db.nflwfylmyhyxsdozkkwy.supabase.co',CUSTOMER_JARVIS_DB_PASSWORD:'fixture-password-do-not-print-0123456789',CUSTOMER_JARVIS_DB_CA:'-----BEGIN CERTIFICATE-----fixture'};
const qualified={tenantId,capabilityId:'landing_page.draft.generate',tenantScoped:true,evidenceFresh:true,availability:'verfügbar',riskClass:'draft_only'};
test('missing or invalid configuration is reported by name, never by value',async()=>{
 const r=await inspectNativeReadiness({env:{...env,CUSTOMER_JARVIS_DB_CA:'',CUSTOMER_JARVIS_NATIVE_ENABLED:'false',CUSTOMER_JARVIS_DRAFT_CHANNEL_SECRET:'bad-secret'},tenantId,makeRuntime:()=>assert.fail('unexpected connection')});
 assert.equal(r.config,'blocked');assert.equal(r.runtime,'not_checked');assert.equal(r.grant,'not_checked');
 assert.deepEqual(r.issues,[{key:'CUSTOMER_JARVIS_NATIVE_ENABLED',status:'invalid_or_disabled'},{key:'CUSTOMER_JARVIS_DRAFT_CHANNEL_SECRET',status:'invalid_or_disabled'},{key:'CUSTOMER_JARVIS_DB_CA',status:'missing'}]);
 for(const value of ['bad-secret',env.CUSTOMER_JARVIS_DB_PASSWORD,env.CUSTOMER_JARVIS_CORE_COMMIT,tenantId])assert.ok(!JSON.stringify(r).includes(value));
});
test('checks only the restricted runtime and intended capability, then closes it',async()=>{
 let closed=0;
 const r=await inspectNativeReadiness({env,tenantId,makeRuntime:async()=>({available:true,resolveNativeCapability:async(t,c)=>{assert.equal(t,tenantId);assert.equal(c,'landing_page.draft.generate');return qualified},close:async()=>{closed++}})});
 assert.equal(r.config,'valid');assert.equal(r.runtime,'verified');assert.equal(r.grant,'verified');assert.equal(r.liveOrderVerified,false);assert.equal(r.productionReady,false);assert.equal(closed,1);
});
test('wrong tenant, stale grant, wrong risk and unavailable runtime cannot pass',async()=>{
 for(const grant of [null,{...qualified,tenantId:'other'},{...qualified,evidenceFresh:false},{...qualified,riskClass:'external_effect'}]){
  const r=await inspectNativeReadiness({env,tenantId,makeRuntime:async()=>({available:true,resolveNativeCapability:async()=>grant,close:async()=>{}})});
  assert.equal(r.grant,'blocked');
 }
 const r=await inspectNativeReadiness({env,tenantId,makeRuntime:async()=>({available:false,close:async()=>{}})});
 assert.equal(r.runtime,'blocked');assert.equal(r.grant,'not_checked');
});
test('invalid tenant, runtime and cleanup failures are fail closed without leaking errors',async()=>{
 const invalid=await inspectNativeReadiness({env,tenantId:'invalid',makeRuntime:()=>assert.fail('unexpected connection')});
 assert.equal(invalid.runtime,'not_checked');
 const r=await inspectNativeReadiness({env,tenantId,makeRuntime:async()=>{throw Error('sensitive fixture')}});
 assert.equal(r.runtime,'blocked');assert.ok(!JSON.stringify(r).includes('sensitive fixture'));
 const cleanup=await inspectNativeReadiness({env,tenantId,makeRuntime:async()=>({available:true,resolveNativeCapability:async()=>qualified,close:async()=>{throw Error('sensitive fixture')}})});
 assert.equal(cleanup.runtime,'blocked');assert.equal(cleanup.grant,'not_checked');
});

test('gateway startup reuses restricted runtime without closing or emitting credentials',async()=>{
 let checks=0,closed=0;
 const runtime={available:true,resolveNativeCapability:async(t,c)=>{checks++;assert.equal(t,tenantId);assert.equal(c,'landing_page.draft.generate');return qualified},close:async()=>{closed++}};
 const report=await nativeStartupEvidence({env:{...env,PILOT_TENANT_ID:tenantId},runtime});
 assert.equal(report.event,'native_jarvis_startup_readiness');assert.equal(report.runtime,'verified');assert.equal(report.grant,'verified');assert.equal(checks,1);assert.equal(closed,0);
 assert.equal(report.liveOrderVerified,false);assert.equal(report.productionReady,false);
 for(const secret of [tenantId,env.CUSTOMER_JARVIS_DRAFT_CHANNEL_SECRET,env.CUSTOMER_JARVIS_DB_PASSWORD,env.CUSTOMER_JARVIS_DB_CA,env.CUSTOMER_JARVIS_CORE_COMMIT])assert.ok(!JSON.stringify(report).includes(secret));
 const noPilot=await nativeStartupEvidence({env,runtime});assert.equal(noPilot.grant,'not_checked');assert.equal(checks,1);
 const disabled=await nativeStartupEvidence({env:{...env,CUSTOMER_JARVIS_NATIVE_ENABLED:'false',PILOT_TENANT_ID:tenantId},runtime});assert.equal(disabled.config,'blocked');assert.equal(checks,1);
 const failed=await nativeStartupEvidence({env:{...env,PILOT_TENANT_ID:tenantId},runtime:{available:true,resolveNativeCapability:async()=>{throw Error('sensitive credential fixture')}}});assert.equal(failed.runtime,'blocked');assert.ok(!JSON.stringify(failed).includes('sensitive credential fixture'));
});
