import test from 'node:test';
import assert from 'node:assert/strict';
import {makeProductRegistry} from './product-registry.mjs';
import {buildShopHandoff} from '../visitor-ai/customer-product-handoff.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',u='33333333-3333-4333-8333-333333333333',s='44444444-4444-4444-8444-444444444444';
const env={CUSTOMER_PRODUCT_REGISTRY_ENABLED:'true',CUSTOMER_PRODUCT_REGISTRY_STORAGE_VERIFIED:'true'},request={tenantId:a,template:'rampencontrol-de-tr'},now=()=>100000;
const authenticate=async()=>({userId:u,sessionId:s,expiresAt:200000});
const kit=buildShopHandoff({template:request.template}),h=kit.handoff;
function fixture(){
 let row=null,calls=0,allowed=true;
 const query=async(sql,p)=>{
  calls++;
  if(sql.startsWith('select 1'))return {rows:allowed&&p[0]===a?[{}]:[]};
  if(sql.startsWith('insert')){
   assert.equal(p[0],a);assert.equal(p[1],u);assert.equal(p[2],s);assert.equal(p[7],h.idempotencyKey);assert.match(sql,/m.role='owner'/);assert.match(sql,/on conflict do nothing/);
   if(row||!allowed)return {rows:[]};
   row={tenant_id:a,product_id:p[4],version:p[5],channel:p[6],idempotency_key:p[7],archive_sha256:p[8],manifest_sha256:p[9],archive:p[10],created_at:new Date(now())};return {rows:[{tenant_id:a}]};
  }
  assert.match(sql,/p.tenant_id=\$1/);assert.match(sql,/m.role='owner'/);return {rows:row&&allowed&&p[0]===a?[row]:[]};
 };
 const service=makeProductRegistry({env,query,authenticate,now});
 return {service,calls:()=>calls,deny:()=>{allowed=false},corrupt:()=>{row.archive=Buffer.from('bad')},query};
}
test('V108 default disabled and input cannot supply provider effects, version or tenant authority',async()=>{
 const off=makeProductRegistry({env:{},query:()=>assert.fail('DB called'),authenticate,now});
 assert.equal(off.available,false);assert.equal((await off.reserve('x',request)).status,503);
 const f=fixture();
 for(const r of [{...request,publish:true},{...request,template:'unknown'},{...request,version:'1.1'}])assert.equal((await f.service.reserve('x',r)).status,400);
 assert.equal(f.calls(),0);
 assert.equal((await f.service.reserve('x',{...request,tenantId:b})).status,403);
 assert.equal(f.calls(),1);
});
test('V108 immutable exact package, idempotent readback, revocation and conflict',async()=>{
 const f=fixture();
 assert.equal((await f.service.status('x',request)).body.package,null);
 const first=await f.service.reserve('x',request),again=await f.service.reserve('x',request);
 assert.equal(first.status,200);assert.equal(first.body.package.created,true);assert.equal(again.body.package.created,false);
 assert.equal(first.body.package.archiveBase64,kit.archiveBase64);assert.equal(again.body.package.archiveSha256,h.archiveSha256);
 assert.equal(first.body.package.publicationVerified,false);assert.equal(first.body.package.externalExecution,false);
 f.corrupt();assert.equal((await f.service.reserve('x',request)).status,409);
 f.deny();assert.equal((await f.service.status('x',request)).status,403);
});
test('V108 expired identity fails before DB; unavailable storage fails closed',async()=>{
 const f=fixture();
 const expired=makeProductRegistry({env,query:f.query,now,authenticate:async()=>({userId:u,sessionId:s,expiresAt:now()})});
 assert.equal((await expired.status('x',request)).status,403);assert.equal(f.calls(),0);
 const broken=makeProductRegistry({env,query:async()=>{throw Error('private token')},authenticate,now});
 const r=await broken.reserve('x',request);assert.equal(r.status,503);assert.doesNotMatch(JSON.stringify(r),/private token/);
});
