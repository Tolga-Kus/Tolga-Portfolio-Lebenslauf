// V129: operator-only, read-only startup diagnostics. Never bundled in public/.
import {nativeRuntimeConfig,makeNativeRuntime} from './jarvis-native-runtime.mjs';
import {pathToFileURL} from 'node:url';
const flags=['CUSTOMER_JARVIS_NATIVE_ENABLED','CUSTOMER_JARVIS_NATIVE_STORAGE_VERIFIED','CUSTOMER_JARVIS_CORE_DESTINATION_VERIFIED','CUSTOMER_AGENT_QUEUE_RLS_VERIFIED','CUSTOMER_JARVIS_DB_SSL_ENFORCEMENT_CONFIRMED'];
const checks={
 CUSTOMER_JARVIS_CORE_PROJECT_REF:v=>v==='auhccyenplvtcxxjicjg',
 CUSTOMER_JARVIS_CORE_COMMIT:v=>/^[a-f0-9]{40}$/.test(v),
 CUSTOMER_JARVIS_DRAFT_CHANNEL_SECRET:v=>/^[a-f0-9]{64}$/.test(v),
 CUSTOMER_JARVIS_DB_HOST:v=>v==='db.nflwfylmyhyxsdozkkwy.supabase.co'||/^aws-\d+-eu-central-1\.pooler\.supabase\.com$/.test(v),
 CUSTOMER_JARVIS_DB_PASSWORD:v=>v.length>=32&&v.length<=512,
 CUSTOMER_JARVIS_DB_CA:v=>v.startsWith('-----BEGIN CERTIFICATE-----')&&v.length<=20000,
};
export async function inspectNativeReadiness({env=process.env,makeRuntime=makeNativeRuntime,tenantId}={}){
 // The gateway intentionally has no registered V2 startup runtime yet. Never
 // evaluate legacy credentials or report a V1 grant for a selected V2 protocol.
 const protocol=env.CUSTOMER_JARVIS_NATIVE_PROTOCOL;
 if(protocol!==undefined&&protocol!=='v1'){
  return {protocol:protocol==='v2'?'v2':'unsupported',blocker:protocol==='v2'?'v2_startup_unregistered':'unsupported_native_protocol',
   config:'blocked',issues:[],runtime:'blocked',grant:'not_checked',liveOrderVerified:false,productionReady:false};
 }
 const fields=[...flags.map(key=>({key,check:v=>v==='true'})),...Object.entries(checks).map(([key,check])=>({key,check}))];
 const issues=fields.flatMap(({key,check})=>typeof env[key]!=='string'||!env[key]?[{key,status:'missing'}]:check(env[key])?[]:[{key,status:'invalid_or_disabled'}]);
 const result={config:issues.length===0&&!!nativeRuntimeConfig(env)?'valid':'blocked',issues,runtime:'not_checked',grant:'not_checked',liveOrderVerified:false,productionReady:false};
 if(result.config!=='valid')return result;
 if(tenantId!==undefined&&(typeof tenantId!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(tenantId))){result.issues.push({key:'PILOT_TENANT_ID',status:'invalid'});return result;}
 let runtime;
 try{
  runtime=await makeRuntime({env});
  if(runtime?.available!==true){result.runtime='blocked';return result;}
  result.runtime='verified';
  if(tenantId!==undefined){
   const grant=await runtime.resolveNativeCapability(tenantId,'landing_page.draft.generate');
   result.grant=grant?.tenantId===tenantId&&grant.capabilityId==='landing_page.draft.generate'&&grant.tenantScoped===true&&grant.evidenceFresh===true&&grant.availability==='verfügbar'&&grant.riskClass==='draft_only'?'verified':'blocked';
  }
 }catch{result.runtime='blocked';result.grant='not_checked';}
 finally{try{await runtime?.close()}catch{result.runtime='blocked';result.grant='not_checked';}}
 return result;
}
// V135: use the already constructed restricted gateway runtime; do not create or close another pool.
// This report is emitted only to operator-side startup logs, never to an HTTP endpoint.
export async function nativeStartupEvidence({env=process.env,runtime}={}){
 const report=await inspectNativeReadiness({env,tenantId:env.PILOT_TENANT_ID||undefined,makeRuntime:async()=>({
  available:runtime?.available===true,
  resolveNativeCapability:async(tenantId,capabilityId)=>runtime?.resolveNativeCapability?.(tenantId,capabilityId),
  close:async()=>{}
 })});
 return {event:'native_jarvis_startup_readiness',schemaVersion:1,...report};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 // No parameters, credentials or identity values are printed. No Core calls or database writes.
 const report=await inspectNativeReadiness({tenantId:process.env.PILOT_TENANT_ID||undefined});
 console.log(JSON.stringify(report,null,2));
 if(report.config!=='valid'||report.runtime!=='verified'||report.grant!=='verified')process.exitCode=1;
}
