// V72: read-only customer identity and membership discovery. No owner tools or provider access.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const projectUrl=/^https:\/\/[a-z0-9]{20}\.supabase\.co$/;
export function accountConfig(env){
 const url=env.CUSTOMER_SUPABASE_URL,key=env.CUSTOMER_SUPABASE_PUBLISHABLE_KEY;
 if(env.CUSTOMER_ACCOUNTS_ENABLED!=='true'||env.CUSTOMER_PROJECT_ISOLATION_CONFIRMED!=='true'||url==='https://auhccyenplvtcxxjicjg.supabase.co'||!projectUrl.test(url||'')||typeof key!=='string'||!/^sb_publishable_[A-Za-z0-9_-]{10,200}$/.test(key))return null;
 return {url,key};
}
export function makeAccountReader({env=process.env,upstream=fetch}={}){
 const config=accountConfig(env);
 return async function readAccount(header){
  if(!config)return {status:503,body:{error:'Kundenkonten noch nicht freigeschaltet.'}};
  if(typeof header!=='string'||header.length>8192||!/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(header))return {status:401,body:{error:'Anmeldung erforderlich.'}};
  const options=()=>({headers:{apikey:config.key,Authorization:header,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(8000)});
  try{
   const identity=await upstream(config.url+'/auth/v1/user',options());
   if(identity.status===401||identity.status===403)return {status:401,body:{error:'Sitzung ungültig.'}};
   if(!identity.ok)return {status:503,body:{error:'Anmeldung derzeit nicht verfügbar.'}};
   const user=await identity.json();
   if(!uuid.test(user.id||'')||!user.email_confirmed_at||user.is_anonymous===true)return {status:403,body:{error:'Bestätigtes Kundenkonto erforderlich.'}};
   const query=new URLSearchParams({select:'tenant_id,role',user_id:'eq.'+user.id,active:'eq.true',limit:'101'});
   const membership=await upstream(config.url+'/rest/v1/customer_memberships?'+query,options());
   if(!membership.ok)return {status:503,body:{error:'Unternehmenszugang derzeit nicht verfügbar.'}};
   const rows=await membership.json();
   if(!Array.isArray(rows)||rows.length>100||rows.some(r=>!uuid.test(r?.tenant_id||'')||!['owner','member'].includes(r?.role)))return {status:503,body:{error:'Unternehmenszugang muss geprüft werden.'}};
   if(!rows.length)return {status:403,body:{error:'Kein aktiver Unternehmenszugang.'}};
   return {status:200,body:{userId:user.id,memberships:rows.map(({tenant_id,role})=>({tenantId:tenant_id,role}))}};
  }catch{return {status:503,body:{error:'Kundenkonto derzeit nicht verfügbar.'}}}
 };
}
