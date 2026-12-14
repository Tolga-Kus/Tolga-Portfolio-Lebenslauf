import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeRuntimeConfig,makeNativeRuntime} from './jarvis-native-runtime.mjs';
const tenant='11111111-1111-4111-8111-111111111111',capability='landing_page.draft.generate',commit='a'.repeat(40);
const env={CUSTOMER_JARVIS_NATIVE_ENABLED:'true',CUSTOMER_JARVIS_NATIVE_STORAGE_VERIFIED:'true',CUSTOMER_JARVIS_CORE_DESTINATION_VERIFIED:'true',CUSTOMER_AGENT_QUEUE_RLS_VERIFIED:'true',CUSTOMER_JARVIS_DB_SSL_ENFORCEMENT_CONFIRMED:'true',CUSTOMER_JARVIS_CORE_PROJECT_REF:'auhccyenplvtcxxjicjg',CUSTOMER_JARVIS_CORE_COMMIT:commit,CUSTOMER_JARVIS_DRAFT_CHANNEL_SECRET:'ab'.repeat(32),CUSTOMER_JARVIS_DB_HOST:'aws-0-eu-central-1.pooler.supabase.com',CUSTOMER_JARVIS_DB_PASSWORD:'fixture-only-not-a-real-password-0000',CUSTOMER_JARVIS_DB_CA:'-----BEGIN CERTIFICATE-----fixture'};
const identity={runtime:'customer_jarvis_runtime',login:'customer_jarvis_login',db:'postgres',project:'nflwfylmyhyxsdozkkwy',runtime_ok:true,login_ok:true,membership_ok:true,runtime_membership_ok:true};
function mock({identityPatch={},grant=null}={}){
 let ended=0;const calls=[];
 class Pool{
  constructor(options){assert.equal(options.user,'customer_jarvis_login.nflwfylmyhyxsdozkkwy');assert.equal(options.ssl.rejectUnauthorized,true);assert.equal(options.max,2)}
  on(event,fn){assert.equal(event,'error');assert.equal(typeof fn,'function')}
  async connect(){return {query:async(sql,params)=>{calls.push({sql,params});if(sql.startsWith('select current_user'))return {rows:[{...identity,...identityPatch}]};if(sql.startsWith('select tenant_id'))return {rows:grant?[grant]:[]};return {rows:[]}},release:()=>{}}}
  async end(){ended++}
 }
 return {Pool,calls,ended:()=>ended}
}
test('native startup configuration pins customer project, core and restricted TLS identity',()=>{
 assert.equal(nativeRuntimeConfig(env).connection.user,'customer_jarvis_login.nflwfylmyhyxsdozkkwy');
 for(const patch of [{CUSTOMER_JARVIS_NATIVE_ENABLED:'false'},{CUSTOMER_JARVIS_CORE_PROJECT_REF:'nflwfylmyhyxsdozkkwy'},{CUSTOMER_JARVIS_DB_HOST:'db.auhccyenplvtcxxjicjg.supabase.co'},{CUSTOMER_JARVIS_DB_HOST:'example.invalid'},{CUSTOMER_JARVIS_DB_SSL_ENFORCEMENT_CONFIRMED:'false'},{CUSTOMER_JARVIS_DB_CA:''},{CUSTOMER_JARVIS_CORE_COMMIT:''}])assert.equal(nativeRuntimeConfig({...env,...patch}),null);
 assert.equal(nativeRuntimeConfig({...env,CUSTOMER_JARVIS_DB_HOST:'db.nflwfylmyhyxsdozkkwy.supabase.co'}).connection.user,'customer_jarvis_login');
});
test('native runtime fails closed if database role/project/login is not verified',async()=>{
 for(const patch of [{runtime:'postgres'},{login:'postgres'},{project:'wrong'},{runtime_ok:false},{login_ok:false},{membership_ok:false},{runtime_membership_ok:false}]){
  const m=mock({identityPatch:patch});const r=await makeNativeRuntime({env,Pool:m.Pool});
  assert.equal(r.available,false);assert.equal(r.nativeQuery,null);assert.equal(m.ended(),1);
  assert.ok(m.calls.some(x=>x.sql==='rollback'));assert.ok(!m.calls.some(x=>x.sql==='select 1'));
 }
});
test('native runtime only resolves explicit, current, commit-bound tenant grants',async()=>{
 const evidence_hash='sha256:'+'1'.repeat(64);const m=mock({grant:{tenant_id:tenant,capability_id:capability,evidence_hash}});
 const r=await makeNativeRuntime({env,Pool:m.Pool});assert.equal(r.available,true);
 assert.equal(await r.resolveNativeCapability(tenant,'gmail.send'),null);
 const v=await r.resolveNativeCapability(tenant,capability);
 assert.equal(v.evidenceHash,evidence_hash);assert.equal(v.tenantScoped,true);assert.equal(v.evidenceFresh,true);
 const q=m.calls.find(x=>x.sql.startsWith('select tenant_id'));assert.deepEqual(q.params,[tenant,capability,'auhccyenplvtcxxjicjg',commit]);assert.match(q.sql,/expires_at>statement_timestamp/);
 await r.close();assert.equal(m.ended(),1);
 const missing=mock();const denied=await makeNativeRuntime({env,Pool:missing.Pool});assert.equal(await denied.resolveNativeCapability(tenant,capability),null);await denied.close();
});
test('missing database driver does not activate or break public gateway',async()=>{
 const r=await makeNativeRuntime({env,loadPg:async()=>{throw Error('driver absent')}});assert.equal(r.available,false);assert.equal(r.resolveNativeCapability,null);
});
