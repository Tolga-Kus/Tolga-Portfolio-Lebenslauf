// V92: isolated, one-tenant pilot; never falls back to operator credentials.
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const SHOP_QUERY="query CustomerProductCounts { shop { id myshopifyDomain } currentAppInstallation { accessScopes { handle } } productsCount(limit:10000) { count precision } active:productsCount(limit:10000,query:\"status:active\") { count precision } }";
export function customerShopConfig(env){
 const tenantId=env.CUSTOMER_SHOPIFY_PILOT_TENANT, domain=env.CUSTOMER_SHOPIFY_PILOT_DOMAIN, shopId=env.CUSTOMER_SHOPIFY_PILOT_SHOP_ID, token=env.CUSTOMER_SHOPIFY_PILOT_TOKEN;
 if(env.CUSTOMER_SHOPIFY_READ_ENABLED!=='true'||env.CUSTOMER_SHOPIFY_READ_GRANT_VERIFIED!=='true'||env.CUSTOMER_SHOPIFY_DATA_TERMS_CONFIRMED!=='true')return null;
 if(typeof tenantId!=='string'||!uuid.test(tenantId)||typeof domain!=='string'||! /^[a-z0-9][a-z0-9-]{0,62}\.myshopify\.com$/.test(domain)||domain==='maschine-os-test.myshopify.com'||domain===env.SHOPIFY_SHOP_DOMAIN||domain===env.MOS_SHOPIFY_SHOP_DOMAIN)return null;
 if(typeof shopId!=='string'||!/^gid:\/\/shopify\/Shop\/[1-9]\d{0,19}$/.test(shopId)||typeof token!=='string'||!/^[A-Za-z0-9_-]{20,300}$/.test(token)||[env.SHOPIFY_ACCESS_TOKEN,env.MOS_SHOPIFY_ACCESS_TOKEN,env.JARVIS_PROVIDER_KEY].includes(token))return null;
 return {tenantId,domain,shopId,token};
}
export function makeCustomerShopRead({env={},upstream=fetch,now=Date.now,timeoutSignal=()=>AbortSignal.timeout(7000)}={}){
 const cfg=customerShopConfig(env);
 let active=false,last=null;
 const allowed=(tenantId,role)=>!!cfg&&tenantId===cfg.tenantId&&role==='owner';
 const status=(tenantId,role)=>allowed(tenantId,role)?'configured_unverified':'not_connected';
 const reply=(status,body)=>({status,body});
 const fail=(status)=>reply(status,{error:'Shop-Lesezugriff nicht bestätigt.'});
 function count(value){
  if(!value||!Number.isInteger(value.count)||value.count<0||value.count>10000||!['EXACT','AT_LEAST'].includes(value.precision))throw Error('count');
  return {count:value.count,precision:value.precision};
 }
 async function run({tenantId,role,input}){
  if(!allowed(tenantId,role))return fail(403);
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==0)return fail(400);
  const started=now();
  if(active||(last!==null&&started-last<30000))return fail(429);
  active=true;last=started;
  try{
   const response=await upstream('https://'+cfg.domain+'/admin/api/2026-10/graphql.json',{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json','X-Shopify-Access-Token':cfg.token},body:JSON.stringify({query:SHOP_QUERY}),redirect:'error',cache:'no-store',signal:timeoutSignal()});
   if(!response.ok)return fail(response.status===429?429:502);
   const payload=await response.json(),d=payload?.data;
   if(payload.errors!==undefined&&(!Array.isArray(payload.errors)||payload.errors.length!==0))return fail(502);
   if(d?.shop?.id!==cfg.shopId||d.shop.myshopifyDomain!==cfg.domain)return fail(502);
   const scopes=d.currentAppInstallation?.accessScopes;
   if(!Array.isArray(scopes)||scopes.length!==1||scopes[0]?.handle!=='read_products')return fail(403);
   const total=count(d.productsCount),activeProducts=count(d.active);
   if(total.precision==='EXACT'&&activeProducts.count>total.count)return fail(502);
   return reply(200,{tenantId,id:'shop.counts.read',mode:'customer_shopify_readonly',externalRead:true,externalExecution:false,output:{total:total.count,totalPrecision:total.precision,active:activeProducts.count,activePrecision:activeProducts.precision,checkedAt:new Date(now()).toISOString(),note:'Produktstatus aktiv ist kein Nachweis einer Veröffentlichung, Kaufbarkeit oder Bestellung.'}});
  }catch{return fail(502)}finally{active=false}
 }
 return {status,run};
}
