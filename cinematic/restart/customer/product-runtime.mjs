// V109: isolated product registry database connection, disabled by default.
const project='nflwfylmyhyxsdozkkwy',login='customer_product_login',role='customer_product_runtime';
const off=()=>({available:false,productRegistryQuery:null,close:async()=>{}});
export function productRuntimeConfig(env={}){
 if(env.CUSTOMER_PRODUCT_REGISTRY_ENABLED!=='true'||env.CUSTOMER_PRODUCT_REGISTRY_STORAGE_VERIFIED!=='true'||env.CUSTOMER_PRODUCT_DB_SSL_ENFORCEMENT_CONFIRMED!=='true'||env.CUSTOMER_PRODUCT_DB_PROJECT_REF!==project)return null;
 const host=env.CUSTOMER_PRODUCT_DB_HOST,password=env.CUSTOMER_PRODUCT_DB_PASSWORD,ca=env.CUSTOMER_PRODUCT_DB_CA;
 if(typeof host!=='string'||typeof password!=='string'||typeof ca!=='string')return null;
 const direct=host==='db.'+project+'.supabase.co',pooler=/^aws-\d+-eu-central-1\.pooler\.supabase\.com$/.test(host);
 if(!direct&&!pooler||password.length<32||password.length>512||!ca.startsWith('-----BEGIN CERTIFICATE-----')||ca.length>20000)return null;
 // Separate login, no fallback to native Jarvis or administrator credentials.
 if([env.CUSTOMER_JARVIS_DB_PASSWORD,env.CUSTOMER_WORKER_DB_PASSWORD,env.SUPABASE_DB_PASSWORD,env.DATABASE_URL].includes(password))return null;
 return {host,port:5432,database:'postgres',user:direct?login:login+'.'+project,password,ssl:{ca,rejectUnauthorized:true},max:2,idleTimeoutMillis:10000,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:6000,application_name:'mos_customer_product'};
}
const identitySQL="select current_user as runtime,session_user as login,current_database() as db,(select project_ref from customer_private.product_runtime_identity where singleton) as project,exists(select 1 from pg_roles where rolname=current_user and not rolsuper and not rolbypassrls and not rolcreaterole and not rolcreatedb and not rolcanlogin and not rolinherit and not rolreplication) as runtime_ok,exists(select 1 from pg_roles where rolname=session_user and not rolsuper and not rolbypassrls and not rolcreaterole and not rolcreatedb and not rolinherit and not rolreplication and rolcanlogin) as login_ok,(select count(*)=1 and bool_and(pg_get_userbyid(roleid)='customer_product_runtime' and not admin_option and not inherit_option and set_option) from pg_auth_members where member=(select oid from pg_roles where rolname=session_user)) as membership_ok,not exists(select 1 from pg_auth_members where member=(select oid from pg_roles where rolname=current_user)) as runtime_membership_ok";
export async function makeProductRuntime({env=process.env,Pool,loadPg=()=>import('pg')}={}){
 const config=productRuntimeConfig(env);if(!config)return off();
 let pool;
 try{
  const P=Pool??(await loadPg()).default.Pool;
  pool=new P(config);pool.on('error',()=>{});
  async function productRegistryQuery(sql,params=[]){
   const c=await pool.connect();let destroy=false;
   try{
    await c.query('begin');
    await c.query('set local role customer_product_runtime');
    const check=await c.query(identitySQL),v=check.rows[0];
    if(check.rows.length!==1||v.runtime!==role||v.login!==login||v.db!=='postgres'||v.project!==project||v.runtime_ok!==true||v.login_ok!==true||v.membership_ok!==true||v.runtime_membership_ok!==true)throw Error('runtime_identity');
    const r=await c.query(sql,params);await c.query('commit');return r;
   }catch{try{await c.query('rollback')}catch{destroy=true}throw Error('Produktdatenbankoperation nicht bestätigt.')}
   finally{c.release(destroy)}
  }
  await productRegistryQuery('select 1');
  return {available:true,productRegistryQuery,close:()=>pool.end()};
 }catch{try{await pool?.end()}catch{}return off()}
}
