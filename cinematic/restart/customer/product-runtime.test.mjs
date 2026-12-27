import test from 'node:test';
import assert from 'node:assert/strict';
import {productRuntimeConfig,makeProductRuntime} from './product-runtime.mjs';
const env={CUSTOMER_PRODUCT_REGISTRY_ENABLED:'true',CUSTOMER_PRODUCT_REGISTRY_STORAGE_VERIFIED:'true',CUSTOMER_PRODUCT_DB_SSL_ENFORCEMENT_CONFIRMED:'true',CUSTOMER_PRODUCT_DB_PROJECT_REF:'nflwfylmyhyxsdozkkwy',CUSTOMER_PRODUCT_DB_HOST:'aws-0-eu-central-1.pooler.supabase.com',CUSTOMER_PRODUCT_DB_PASSWORD:'fixture-only-not-a-real-password-0000',CUSTOMER_PRODUCT_DB_CA:'-----BEGIN CERTIFICATE-----fixture'};
const identity={runtime:'customer_product_runtime',login:'customer_product_login',db:'postgres',project:'nflwfylmyhyxsdozkkwy',runtime_ok:true,login_ok:true,membership_ok:true,runtime_membership_ok:true};
function mock(){
 let current={...identity},ended=0;const calls=[];
 class Pool{
  constructor(options){assert.equal(options.user,'customer_product_login.nflwfylmyhyxsdozkkwy');assert.equal(options.ssl.rejectUnauthorized,true);assert.equal(options.max,2)}
  on(event,fn){assert.equal(event,'error');assert.equal(typeof fn,'function')}
  async connect(){return {query:async(sql,params)=>{calls.push({sql,params});if(sql.startsWith('select current_user'))return {rows:[current]};return {rows:[]}},release:()=>{}}}
  async end(){ended++}
 }
 return {Pool,calls,ended:()=>ended,change:patch=>{current={...identity,...patch}}};
}
test('V109 startup requires separate TLS login and pinned customer project',()=>{
 assert.equal(productRuntimeConfig({}),null);
 assert.equal(productRuntimeConfig(env).user,'customer_product_login.nflwfylmyhyxsdozkkwy');
 for(const patch of [{CUSTOMER_PRODUCT_REGISTRY_ENABLED:'false'},{CUSTOMER_PRODUCT_REGISTRY_STORAGE_VERIFIED:'false'},{CUSTOMER_PRODUCT_DB_SSL_ENFORCEMENT_CONFIRMED:'false'},{CUSTOMER_PRODUCT_DB_HOST:'db.auhccyenplvtcxxjicjg.supabase.co'},{CUSTOMER_PRODUCT_DB_PROJECT_REF:'auhccyenplvtcxxjicjg'},{CUSTOMER_PRODUCT_DB_CA:''},{CUSTOMER_JARVIS_DB_PASSWORD:env.CUSTOMER_PRODUCT_DB_PASSWORD}])assert.equal(productRuntimeConfig({...env,...patch}),null);
});
test('V109 startup denies wrong role, project, database or excessive privileges',async()=>{
 for(const patch of [{runtime:'postgres'},{login:'postgres'},{db:'other'},{project:'wrong'},{runtime_ok:false},{login_ok:false},{membership_ok:false},{runtime_membership_ok:false}]){
  const m=mock();m.change(patch);const r=await makeProductRuntime({env,Pool:m.Pool});
  assert.equal(r.available,false);assert.equal(r.productRegistryQuery,null);assert.equal(m.ended(),1);
  assert.ok(m.calls.some(x=>x.sql==='rollback'));assert.ok(!m.calls.some(x=>x.sql==='select 1'));
 }
});
test('V109 checks role identity on every transaction and rejects changed identity before application SQL',async()=>{
 const m=mock(),r=await makeProductRuntime({env,Pool:m.Pool});
 assert.equal(r.available,true);
 await r.productRegistryQuery('select $1',[42]);
 assert.deepEqual(m.calls.find(x=>x.sql==='select $1').params,[42]);
 m.change({membership_ok:false});
 await assert.rejects(r.productRegistryQuery('select $2',[43]),/nicht bestätigt/);
 assert.ok(!m.calls.some(x=>x.sql==='select $2'));await r.close();assert.equal(m.ended(),1);
});
test('V109 missing driver or configuration leaves feature disabled',async()=>{
 const r=await makeProductRuntime({env,loadPg:async()=>{throw Error('private password')}});
 assert.equal(r.available,false);assert.equal(r.productRegistryQuery,null);
 const off=await makeProductRuntime({env:{},loadPg:()=>assert.fail('driver loaded')});assert.equal(off.available,false);
});
