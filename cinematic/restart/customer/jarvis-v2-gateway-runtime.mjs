
/** Dedicated V2 gateway runtime candidate, no startup registration.
 * Existing native route can explicitly select this service; missing V2 config,
 * distinct verified runtime, trusted binding repo or private HTML store fails
 * closed. No V1 secrets, owner runtime, actual role grants or public new URL.
 */
import {randomUUID} from 'node:crypto';
import {makeWorkerAuthenticator} from './worker-auth.mjs';
import {makeNativeV2Service} from './jarvis-v2-service.mjs';
const customer='nflwfylmyhyxsdozkkwy',core='auhccyenplvtcxxjicjg';
const login='customer_jarvis_v2_login',role='customer_jarvis_v2_runtime';
const cap='landing_page.draft.generate';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const verified=new WeakSet();
const unavailable=()=>({available:false,protocol:2,nativeQuery:null,resolveNativeCapability:null,close:async()=>{}});
const disabled=()=>({status:503,body:{error:'Nativer Jarvis V2 nicht freigeschaltet.'}});
const noService=()=>({available:false,history:async()=>disabled(),exchange:async()=>disabled(),resolveCapability:null});
const required=['CUSTOMER_JARVIS_V2_ENABLED','CUSTOMER_JARVIS_V2_STORAGE_VERIFIED','CUSTOMER_JARVIS_V2_CORE_DESTINATION_VERIFIED','CUSTOMER_JARVIS_V2_DB_SSL_ENFORCEMENT_CONFIRMED','CUSTOMER_JARVIS_V2_BINDING_REPO_VERIFIED','CUSTOMER_JARVIS_V2_HTML_STORAGE_VERIFIED','CUSTOMER_AGENT_QUEUE_RLS_VERIFIED'];
export function nativeV2RuntimeConfig(env={}){
 if(env.CUSTOMER_JARVIS_NATIVE_PROTOCOL!=='v2'||required.some(k=>env[k]!=='true')||env.CUSTOMER_JARVIS_V2_CORE_PROJECT_REF!==core||!/^[a-f0-9]{40}$/.test(env.CUSTOMER_JARVIS_V2_CORE_COMMIT||'')||!/^[a-f0-9]{64}$/.test(env.CUSTOMER_JARVIS_V2_DRAFT_CHANNEL_SECRET||''))return null;
 const host=env.CUSTOMER_JARVIS_V2_DB_HOST||'',password=env.CUSTOMER_JARVIS_V2_DB_PASSWORD||'',ca=env.CUSTOMER_JARVIS_V2_DB_CA||'';
 const direct=host==='db.'+customer+'.supabase.co',pooler=/^aws-\d+-eu-central-1\.pooler\.supabase\.com$/.test(host);
 // V2 channel and DB login credential must never silently reuse the V1 values.
 if(!direct&&!pooler||password.length<32||password.length>512||!ca.startsWith('-----BEGIN CERTIFICATE-----')||ca.length>20000||password===env.CUSTOMER_JARVIS_DB_PASSWORD||env.CUSTOMER_JARVIS_V2_DRAFT_CHANNEL_SECRET===env.CUSTOMER_JARVIS_DRAFT_CHANNEL_SECRET)return null;
 return {commit:env.CUSTOMER_JARVIS_V2_CORE_COMMIT,secret:env.CUSTOMER_JARVIS_V2_DRAFT_CHANNEL_SECRET,connection:{host,port:5432,database:'postgres',user:direct?login:login+'.'+customer,password,ssl:{ca,rejectUnauthorized:true},max:2,idleTimeoutMillis:10000,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:6000,application_name:'mos_customer_jarvis_v2'}};
}
async function fromPool({pool,commit,database,testOnly=false}){
 try{
  if(!pool||typeof pool.connect!=='function'||!/^[a-f0-9]{40}$/.test(commit)||database!==(testOnly?'customer_ci':'postgres'))return unavailable();
  pool.on?.('error',()=>{});
  async function nativeQuery(sql,params=[]){
   const c=await pool.connect();let destroy=false;
   try{
    await c.query('begin');
    await c.query('set local role '+role);
    const check=await c.query("select current_user as runtime,session_user as login,current_database() as db, (select project_ref from customer_private.jarvis_runtime_identity where singleton) as project, exists(select 1 from pg_roles where rolname=current_user and not rolsuper and not rolbypassrls and not rolcreaterole and not rolcreatedb and not rolcanlogin and not rolinherit and not rolreplication) as runtime_ok, exists(select 1 from pg_roles where rolname=session_user and not rolsuper and not rolbypassrls and not rolcreaterole and not rolcreatedb and not rolinherit and not rolreplication and rolcanlogin) as login_ok, (select count(*)=1 and bool_and(pg_get_userbyid(roleid)='customer_jarvis_v2_runtime' and not admin_option and not inherit_option and set_option) from pg_auth_members where member=(select oid from pg_roles where rolname=session_user)) as membership_ok, not exists(select 1 from pg_auth_members where member=(select oid from pg_roles where rolname=current_user)) as runtime_membership_ok");
    const v=check.rows[0];
    if(check.rows.length!==1||v.runtime!==role||v.login!==login||v.db!==database||v.project!==customer||v.runtime_ok!==true||v.login_ok!==true||v.membership_ok!==true||v.runtime_membership_ok!==true)throw Error('runtime_identity');
    const r=await c.query(sql,params);await c.query('commit');return r;
   }catch{try{await c.query('rollback')}catch{destroy=true}throw Error('Native V2 Datenbankoperation nicht bestätigt.')}
   finally{c.release(destroy)}
  }
  await nativeQuery('select 1');
  async function resolveNativeCapability(tenantId,capabilityId){
   if(typeof tenantId!=='string'||!uuid.test(tenantId)||capabilityId!==cap)return null;
   try{
    const r=await nativeQuery("select tenant_id,capability_id,evidence_hash from customer_private.jarvis_native_capability_grants where tenant_id=$1 and capability_id=$2 and core_project_ref=$3 and core_commit=$4 and enabled and checked_at<=statement_timestamp() and checked_at>statement_timestamp()-interval '24 hours' and expires_at>statement_timestamp()",[tenantId,capabilityId,core,commit]);
    const v=r.rows[0];if(r.rows.length!==1||v.tenant_id!==tenantId||v.capability_id!==cap||!/^sha256:[a-f0-9]{64}$/.test(v.evidence_hash||''))return null;
    return {tenantId,capabilityId,tenantScoped:true,evidenceFresh:true,availability:'verfügbar',riskClass:'draft_only',evidenceHash:v.evidence_hash};
   }catch{return null}
  }
  const runtime=Object.freeze({available:true,protocol:2,commit,testOnly,nativeQuery,resolveNativeCapability,close:()=>pool.end()});
  verified.add(runtime);return runtime;
 }catch{try{await pool?.end()}catch{}return unavailable()}
}
// No caller in production startup until separate runtime/schema/credentials are authorized.
export async function makeNativeV2Runtime({env=process.env,Pool,loadPg=()=>import('pg')}={}){
 const config=nativeV2RuntimeConfig(env);if(!config)return unavailable();
 try{const P=Pool??(await loadPg()).default.Pool;return await fromPool({pool:new P(config.connection),commit:config.commit,database:'postgres'})}
 catch{return unavailable()}
}
// Test-only entrypoint: actual login, dedicated role, disposable database and
// current_user/session_user verification; never a production alias.
export async function makeDisposableV2Runtime({pool,commit}={}){
 if(process.env.GITHUB_ACTIONS!=='true'||process.env.PGHOST!=='localhost'||process.env.PGDATABASE!=='customer_ci'||process.env.PGUSER!=='postgres')return unavailable();
 return fromPool({pool,commit,database:'customer_ci',testOnly:true});
}
function repoReady(bindingRepo,artifactRepo,testOnly){
 // Shape labels are not proof of a real owner-bound binding or immutable
 // private artifact store. Until a separately verified implementation exists,
 // production must stay unavailable; the isolated disposable HTTP fixture is
 // the only accepted synthetic repository context.
 if(testOnly!==true)return false;
 return bindingRepo?.available===true&&bindingRepo.kind==='synthetic_ci_binding'&&typeof bindingRepo.loadStoredBinding==='function'&&artifactRepo?.available===true&&artifactRepo.kind==='synthetic_ci_artifact'&&typeof artifactRepo.put==='function'&&typeof artifactRepo.get==='function';
}
/** Existing V2 draft receipt route only. Repository interfaces must be trusted
 * and independently provisioned before availability; do not pretend this
 * draft route renders/stores HTML. The renderer endpoint remains separate.
 */
export function makeNativeV2GatewayService({env={},runtime,bindingRepo,artifactRepo,upstream,now=Date.now,makeId=randomUUID}={}){
 const config=nativeV2RuntimeConfig(env);
 if(!config||!verified.has(runtime)||runtime.available!==true||runtime.protocol!==2||runtime.commit!==config.commit||typeof upstream!=='function'||!repoReady(bindingRepo,artifactRepo,runtime.testOnly))return noService();
 const authenticate=makeWorkerAuthenticator({env:{...env,CUSTOMER_WORKER_LOCAL_ENABLED:'true'},upstream,now});
 const service=makeNativeV2Service({enabled:true,projectRef:core,secret:config.secret,coreCommit:config.commit,query:runtime.nativeQuery,authenticate,resolveCapability:runtime.resolveNativeCapability,upstream,now,makeId});
 return {...service,resolveCapability:runtime.resolveNativeCapability};
}
