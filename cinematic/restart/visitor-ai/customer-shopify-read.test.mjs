import test from 'node:test';
import assert from 'node:assert/strict';
import {customerShopConfig,makeCustomerShopRead} from './customer-shopify-read.mjs';
import {handleCapabilityRequest} from './customer-capabilities.mjs';

const tenant='11111111-1111-4111-8111-111111111111', other='22222222-2222-4222-8222-222222222222';
const domain='customer-pilot.myshopify.com', shopId='gid://shopify/Shop/12345', token='fixture_not_real_read_token_123';
const env={CUSTOMER_SHOPIFY_READ_ENABLED:'true',CUSTOMER_SHOPIFY_READ_GRANT_VERIFIED:'true',CUSTOMER_SHOPIFY_DATA_TERMS_CONFIRMED:'true',CUSTOMER_SHOPIFY_PILOT_TENANT:tenant,CUSTOMER_SHOPIFY_PILOT_DOMAIN:domain,CUSTOMER_SHOPIFY_PILOT_SHOP_ID:shopId,CUSTOMER_SHOPIFY_PILOT_TOKEN:token};
const sample={data:{shop:{id:shopId,myshopifyDomain:domain},currentAppInstallation:{accessScopes:[{handle:'read_products'}]},productsCount:{count:11,precision:'EXACT'},active:{count:5,precision:'EXACT'}}};
const request={tenantId:tenant,role:'owner',input:{}};
function fixture({payload=sample,settings=env,responseStatus=200}={}){
 let calls=0;
 const adapter=makeCustomerShopRead({env:settings,now:()=>100000,upstream:async(url,options)=>{
  calls++;
  assert.equal(url,'https://'+domain+'/admin/api/2026-10/graphql.json');
  assert.equal(options.redirect,'error');
  assert.equal(options.headers['X-Shopify-Access-Token'],token);
  assert.match(JSON.parse(options.body).query,/^query CustomerProductCounts/);
  assert.doesNotMatch(JSON.parse(options.body).query,/mutation/);
  return new Response(JSON.stringify(payload),{status:responseStatus});
 }});
 return {adapter,calls:()=>calls};
}
test('V92 shop adapter defaults off and rejects operator shop, token, or arbitrary host',()=>{
 assert.equal(customerShopConfig({}),null);
 for(const patch of [{CUSTOMER_SHOPIFY_READ_GRANT_VERIFIED:'false'},{CUSTOMER_SHOPIFY_DATA_TERMS_CONFIRMED:'false'},{CUSTOMER_SHOPIFY_PILOT_DOMAIN:'maschine-os-test.myshopify.com'},{SHOPIFY_ACCESS_TOKEN:token},{CUSTOMER_SHOPIFY_PILOT_DOMAIN:'evil.example'},{CUSTOMER_SHOPIFY_PILOT_SHOP_ID:'invalid'}])assert.equal(customerShopConfig({...env,...patch}),null);
});
test('V92 cross-tenant, member, caller query and disabled access never reach provider',async()=>{
 const f=fixture();
 for(const bad of [{tenantId:other},{role:'member'}])assert.equal((await f.adapter.run({...request,...bad})).status,403);
 assert.equal((await f.adapter.run({...request,input:{query:'mutation'}})).status,400);
 assert.equal(f.calls(),0);
 const off=fixture({settings:{}});
 assert.equal((await off.adapter.run(request)).status,403);assert.equal(off.calls(),0);
});
test('V92 only returns verified aggregate counts, preserves precision, and prevents rapid repeat',async()=>{
 const f=fixture({payload:{data:{...sample.data,productsCount:{count:10000,precision:'AT_LEAST'}}}});
 const r=await f.adapter.run(request);
 assert.equal(r.status,200);assert.equal(r.body.output.total,10000);assert.equal(r.body.output.totalPrecision,'AT_LEAST');assert.equal(r.body.output.active,5);
 assert.equal(r.body.externalRead,true);assert.equal(r.body.externalExecution,false);
 assert.equal(JSON.stringify(r).includes(token),false);
 assert.equal((await f.adapter.run(request)).status,429);assert.equal(f.calls(),1);
});
test('V92 wrong shop, broad scopes, GraphQL errors and bad counts fail closed',async()=>{
 for(const [payload,status] of [
  [{data:{...sample.data,shop:{...sample.data.shop,id:'gid://shopify/Shop/678'}}},502],
  [{data:{...sample.data,shop:{...sample.data.shop,myshopifyDomain:'other.myshopify.com'}}},502],
  [{data:{...sample.data,currentAppInstallation:{accessScopes:[{handle:'read_products'},{handle:'write_products'}]}}},403],
  [{errors:[{message:'secret provider error'}],data:sample.data},502],
  [{data:{...sample.data,productsCount:{count:-1,precision:'EXACT'}}},502]
 ]){
  const r=await fixture({payload}).adapter.run(request);
  assert.equal(r.status,status);assert.equal(JSON.stringify(r).includes('secret provider error'),false);
 }
 assert.equal((await fixture({responseStatus:429}).adapter.run(request)).status,429);
});
test('V92 route rechecks authenticated memberships and revocation before read',async()=>{
 const f=fixture();let role='owner',member=true;
 const readAccount=async()=>({status:200,body:{memberships:member?[{tenantId:tenant,role}]:[]}});
 const invoke=(body,mode='run')=>handleCapabilityRequest({readAccount,body,mode,shopRead:f.adapter});
 const catalog=await invoke({tenantId:tenant},'catalog');assert.equal(catalog.body.customerShopRead,'configured_unverified');
 assert.equal((await invoke({tenantId:other,id:'shop.counts.read',input:{}})).status,403);
 role='member';assert.equal((await invoke({tenantId:tenant,id:'shop.counts.read',input:{}})).status,403);
 member=false;assert.equal((await invoke({tenantId:tenant,id:'shop.counts.read',input:{}})).status,403);
 assert.equal(f.calls(),0);
 member=true;role='owner';assert.equal((await invoke({tenantId:tenant,id:'shop.counts.read',input:{}})).status,200);
 member=false;assert.equal((await invoke({tenantId:tenant,id:'shop.counts.read',input:{}})).status,403);assert.equal(f.calls(),1);
});

test('V117 catalog pages use a fixed query and only return product identifiers, titles and status',async()=>{
 let time=100000,calls=0;
 const adapter=makeCustomerShopRead({env,now:()=>time,upstream:async(url,options)=>{
  calls++;const body=JSON.parse(options.body);
  assert.equal(url,'https://'+domain+'/admin/api/2026-10/graphql.json');
  assert.match(body.query,/^query CustomerProductPage/);assert.doesNotMatch(body.query,/mutation/);
  assert.deepEqual(body.variables,{after:calls===1?null:'cursor1'});
  return new Response(JSON.stringify({data:{...sample.data,products:{nodes:[{id:'gid://shopify/Product/'+calls,title:'Test '+calls,status:calls===1?'DRAFT':'ACTIVE',secret:'not returned'}],pageInfo:{hasNextPage:calls===1,endCursor:'cursor1'}}}}));
 }});
 const input={cursor:null},invoke=(body,role='owner',member=true)=>handleCapabilityRequest({readAccount:async()=>({status:200,body:{memberships:member?[{tenantId:tenant,role}]:[]}}),body,mode:'run',shopRead:adapter});
 const body={tenantId:tenant,id:'shop.catalog.read',input};
 assert.equal((await invoke({...body,tenantId:other})).status,403);
 assert.equal((await invoke(body,'member')).status,403);
 assert.equal((await invoke(body,'owner',false)).status,403);
 assert.equal((await invoke({...body,input:{cursor:'invalid cursor'}})).status,400);
 assert.equal((await invoke({...body,input:{cursor:null,query:'mutation'}})).status,400);
 assert.equal(calls,0);
 const first=await invoke(body);assert.equal(first.status,200);
 assert.deepEqual(first.body.output.products,[{id:'gid://shopify/Product/1',title:'Test 1',status:'DRAFT'}]);
 assert.equal(first.body.output.nextCursor,'cursor1');assert.equal(first.body.externalExecution,false);
 assert.equal((await invoke({...body,input:{cursor:'cursor1'}})).status,429);
 time+=30000;
 const next=await invoke({...body,input:{cursor:'cursor1'}});assert.equal(next.status,200);assert.equal(next.body.output.nextCursor,null);assert.equal(next.body.output.products[0].status,'ACTIVE');assert.equal(calls,2);
});
test('V117 invalid provider catalog and excess privileges fail closed',async()=>{
 const node={id:'gid://shopify/Product/1',title:'Test',status:'DRAFT'};
 for(const [patch,expected] of [
  [{products:{nodes:[node,node],pageInfo:{hasNextPage:false}}},502],
  [{products:{nodes:[{...node,status:'INVALID'}],pageInfo:{hasNextPage:false}}},502],
  [{products:{nodes:[node],pageInfo:{hasNextPage:true,endCursor:null}}},502],
  [{products:{nodes:[node],pageInfo:{hasNextPage:true,endCursor:'same'}}},502],
  [{currentAppInstallation:{accessScopes:[{handle:'read_products'},{handle:'write_products'}]}},403],
  [{shop:{id:'gid://shopify/Shop/999',myshopifyDomain:domain}},502]
 ]){
  const adapter=makeCustomerShopRead({env,upstream:async()=>new Response(JSON.stringify({data:{...sample.data,products:{nodes:[node],pageInfo:{hasNextPage:false}},...patch}}))});
  assert.equal((await adapter.run({tenantId:tenant,role:'owner',input:{cursor:'same'},mode:'catalog'})).status,expected);
 }
});
