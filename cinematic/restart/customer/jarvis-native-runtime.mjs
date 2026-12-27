// V97: explicit live runtime, no administrator or owner credentials.
const customer='nflwfylmyhyxsdozkkwy',core='auhccyenplvtcxxjicjg';
const login='customer_jarvis_login',role='customer_jarvis_runtime';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const disabled=()=>({available:false,nativeQuery:null,resolveNativeCapability:null,close:async()=>{}});
export function nativeRuntimeConfig(env){
 if(env.CUSTOMER_JARVIS_NATIVE_ENABLED!=='true'||env.CUSTOMER_JARVIS_NATIVE_STORAGE_VERIFIED!=='true'||env.CUSTOMER_JARVIS_CORE_DESTINATION_VERIFIED!=='true'||env.CUSTOMER_AGENT_QUEUE_RLS_VERIFIED!=='true'||env.CUSTOMER_JARVIS_DB_SSL_ENFORCEMENT_CONFIRMED!=='true'||env.CUSTOMER_JARVIS_CORE_PROJECT_REF!==core||!/^[a-f0-9]{40}$/.test(env.CUSTOMER_JARVIS_CORE_COMMIT||'')||!/^[a-f0-9]{64}$/.test(env.CUSTOMER_JARVIS_DRAFT_CHANNEL_SECRET||''))return null;
 const host=env.CUSTOMER_JARVIS_DB_HOST||'',password=env.CUSTOMER_JARVIS_DB_PASSWORD||'',ca=env.CUSTOMER_JARVIS_DB_CA||'';
 const direct=host==='db.'+customer+'.supabase.co',pooler=/^aws-\d+-eu-central-1\.pooler\.supabase\.com$/.test(host);
 if(!direct&&!pooler||password.length<32||password.length>512||!ca.startsWith('-----BEGIN CERTIFICATE-----')||ca.length>20000)return null;
 return {commit:env.CUSTOMER_JARVIS_CORE_COMMIT,connection:{host,port:5432,database:'postgres',user:direct?login:login+'.'+customer,password,ssl:{ca,rejectUnauthorized:true},max:2,idleTimeoutMillis:10000,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:6000,application_name:'mos_customer_jarvis'}};
}
export async function makeNativeRuntime({env=process.env,Pool,loadPg=()=>import('pg')}={}){
 const config=nativeRuntimeConfig(env);if(!config)return disabled();
 let pool;
 try{
  const P=Pool??(await loadPg()).default.Pool;
  pool=new P(config.connection);
  // Never log pool errors, connection settings or customer data.
  pool.on('error',()=>{});
  async function nativeQuery(sql,params=[]){
   const c=await pool.connect();let destroy=false;
   try{
    await c.query('begin');
    await c.query('set local role customer_jarvis_runtime');
    const check=await c.query("select current_user as runtime,session_user as login,current_database() as db, (select project_ref from customer_private.jarvis_runtime_identity where singleton) as project, exists(select 1 from pg_roles where rolname=current_user and not rolsuper and not rolbypassrls and not rolcreaterole and not rolcreatedb and not rolcanlogin and not rolinherit and not rolreplication) as runtime_ok, exists(select 1 from pg_roles where rolname=session_user and not rolsuper and not rolbypassrls and not rolcreaterole and not rolcreatedb and not rolinherit and not rolreplication and rolcanlogin) as login_ok, (select count(*)=1 and bool_and(pg_get_userbyid(roleid)='customer_jarvis_runtime' and not admin_option and not inherit_option and set_option) from pg_auth_members where member=(select oid from pg_roles where rolname=session_user)) as membership_ok, not exists(select 1 from pg_auth_members where member=(select oid from pg_roles where rolname=current_user)) as runtime_membership_ok");
    const v=check.rows[0];
    if(check.rows.length!==1||v.runtime!==role||v.login!==login||v.db!=='postgres'||v.project!==customer||v.runtime_ok!==true||v.login_ok!==true||v.membership_ok!==true||v.runtime_membership_ok!==true)throw Error('runtime_identity');
    const r=await c.query(sql,params);await c.query('commit');return r;
   }catch{try{await c.query('rollback')}catch{destroy=true}throw Error('Native Datenbankoperation nicht bestätigt.')}
   finally{c.release(destroy)}
  }
  await nativeQuery('select 1');
  async function resolveNativeCapability(tenantId,capabilityId){
   if(typeof tenantId!=='string'||!uuid.test(tenantId)||capabilityId!=='landing_page.draft.generate')return null;
   try{
    const r=await nativeQuery("select tenant_id,capability_id,evidence_hash from customer_private.jarvis_native_capability_grants where tenant_id=$1 and capability_id=$2 and core_project_ref=$3 and core_commit=$4 and enabled and checked_at<=statement_timestamp() and checked_at>statement_timestamp()-interval '24 hours' and expires_at>statement_timestamp()",[tenantId,capabilityId,core,config.commit]);
    const v=r.rows[0];if(r.rows.length!==1||v.tenant_id!==tenantId||v.capability_id!==capabilityId||!/^sha256:[a-f0-9]{64}$/.test(v.evidence_hash||''))return null;
    return {tenantId,capabilityId,tenantScoped:true,evidenceFresh:true,availability:'verfügbar',riskClass:'draft_only',evidenceHash:v.evidence_hash};
   }catch{return null}
  }
  return {available:true,nativeQuery,resolveNativeCapability,close:()=>pool.end()};
 }catch{try{await pool?.end()}catch{}return disabled()}
}
