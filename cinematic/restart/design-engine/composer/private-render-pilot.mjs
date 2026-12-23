
/** Private V2 render pilot, default off and NOT registered as a route.
 * Actual V2 authority comes from makeV2Authority server-authenticated closure.
 * loadVerifiedJob must load an independently verified, persisted Core receipt
 * and company brief/design selection from existing private authority, never
 * request JSON. Sandbox store below is NOT production storage or Core ledger.
 */
import {mkdir,lstat,open} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {constants} from 'node:fs';
import {basename,dirname,join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {makeV2Authority} from '../../customer/jarvis-v2-authority.mjs';
import {renderPrivateStudio,sha256} from './private-renderer.mjs';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const digest=/^[a-f0-9]{64}$/;
const fail=code=>{throw new Error(code)};
const validId=v=>typeof v==='string'&&uuid.test(v);
const keys=['tenantKind','tenantId','ownerId','requestId','missionId','stepIndex'];
const equalScope=(a,b)=>a&&b&&keys.every(k=>a[k]===b[k])&&Object.keys(a).length===keys.length&&Object.keys(b).length===keys.length;
const canonicalScope=s=>Object.fromEntries(keys.map(k=>[k,s[k]]));
function checkScope(scope){
 if(!scope||Object.keys(scope).length!==keys.length||scope.tenantKind!=='customer'||!['tenantId','ownerId','requestId','missionId'].every(k=>validId(scope[k]))||!Number.isSafeInteger(scope.stepIndex)||scope.stepIndex<0||scope.stepIndex>10000)fail('PILOT_SCOPE_INVALID');
 return canonicalScope(scope);
}
const scopeDir=s=>sha256(JSON.stringify({tenantKind:s.tenantKind,tenantId:s.tenantId,ownerId:s.ownerId}));
const artifactId=s=>sha256(JSON.stringify(canonicalScope(s)));
const versionId=r=>sha256(r.receipt.receiptHash);
function assertPrivateRender(r,s){
 if(!r||!equalScope(r.context,s)||!equalScope(r.receipt?.scope,s)||typeof r.html!=='string'||!digest.test(r.contentHash)||sha256(r.html)!==r.contentHash||r.receipt.contentHash!==r.contentHash||r.receipt.storage!=='none'||r.receipt.browserQa!=='not_run'||r.receipt.published!==false||r.receipt.externalActions!==false)fail('PILOT_RENDER_INVALID');
 const {receiptHash,...receipt}=r.receipt;
 if(!digest.test(receiptHash)||receiptHash!==sha256(JSON.stringify({schemaVersion:1,context:canonicalScope(s),design:r.design,receipt})))fail('PILOT_RENDER_INVALID');
}
function assertRef(ref,s){
 if(!ref||Object.keys(ref).length!==5||ref.storage!=='sandbox_private'||ref.artifactId!==artifactId(s)||!digest.test(ref.versionId)||!digest.test(ref.contentHash)||!digest.test(ref.artifactSha256))fail('PILOT_ARTIFACT_NOT_FOUND');
}
async function privateDir(path,create=false){
 if(create)await mkdir(path,{mode:0o700}).catch(e=>{if(e.code!=='EEXIST')throw e});
 const st=await lstat(path);
 if(!st.isDirectory()||st.isSymbolicLink()||(st.mode&0o077)!==0)fail('PILOT_STORAGE_UNSAFE');
}
async function readJson(path,max=3*1024*1024,raw=false){
 let fd;
 try{fd=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW);const s=await fd.stat();if(!s.isFile()||s.size>max||(s.mode&0o077)!==0)fail('PILOT_STORAGE_UNSAFE');const bytes=await fd.readFile();const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);const value=JSON.parse(text);return raw?{value,bytesHash:createHash('sha256').update(bytes).digest('hex')}:value}
 catch{fail('PILOT_ARTIFACT_NOT_FOUND')}finally{await fd?.close()}
}
async function writeOnce(path,value){
 const body=JSON.stringify(value);let fd;
 try{fd=await open(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);await fd.writeFile(body,'utf8');await fd.sync()}
 catch(e){if(e.code!=='EEXIST')fail('PILOT_STORAGE_WRITE_FAILED');const stored=await readJson(path);if(JSON.stringify(stored)!==body)fail('PILOT_IMMUTABLE_CONFLICT')}
 finally{await fd?.close()}
}
/** Test-only sandbox root, created by mkdtemp in OS temp dir. Never public path. */
export async function makeSandboxStudioStore(root){
 const absolute=resolve(root);
 if(dirname(absolute)!==resolve(tmpdir())||!/^mos-private-render-[A-Za-z0-9_-]+$/.test(basename(absolute)))fail('PILOT_STORAGE_UNSAFE');
 await privateDir(absolute);
 const file=async(s,suffix,create=false)=>{const dir=join(absolute,scopeDir(s));await privateDir(dir,create).catch(()=>fail('PILOT_ARTIFACT_NOT_FOUND'));return join(dir,artifactId(s)+suffix)};
 const get=async(scope,ref)=>{
  const s=checkScope(scope);assertRef(ref,s);
  const {value:envelope,bytesHash}=await readJson(await file(s,'.json'),3*1024*1024,true);
  const {artifactSha256,...storedRef}=ref;
  if(bytesHash!==artifactSha256||!equalScope(envelope?.scope,s)||JSON.stringify(envelope.ref)!==JSON.stringify(storedRef))fail('PILOT_ARTIFACT_NOT_FOUND');
  assertPrivateRender(envelope.result,s);
  if(versionId(envelope.result)!==ref.versionId||sha256(envelope.result.html)!==ref.contentHash)fail('PILOT_ARTIFACT_NOT_FOUND');
  return envelope.result;
 };
 return Object.freeze({
  async put(scope,r){
   const s=checkScope(scope);assertPrivateRender(r,s);
   const storedRef={storage:'sandbox_private',artifactId:artifactId(s),versionId:versionId(r),contentHash:r.contentHash};
   const envelope={scope:s,ref:storedRef,result:r};const ref={...storedRef,artifactSha256:sha256(JSON.stringify(envelope))};
   await writeOnce(await file(s,'.json',true),envelope);
   // Fresh byte readback; never report persisted on optimistic write alone.
   await get(s,ref);return ref;
  },
  get,
  async recordSandboxQa(scope,ref,evidence){
   const s=checkScope(scope);await get(s,ref);
   const checks=['desktop','mobile375','keyboard','reducedMotion','noExternalRequests','noOutboundAction','interactiveLocal'];
   if(!evidence||evidence.kind!=='synthetic_chromium_browser_qa'||evidence.verifierId!=='sandbox-chromium-ci'||evidence.contentHash!==ref.contentHash||evidence.artifactId!==ref.artifactId||evidence.versionId!==ref.versionId||evidence.artifactSha256!==ref.artifactSha256||!equalScope(evidence.scope,s)||!evidence.checks||Object.keys(evidence.checks).length!==checks.length||!checks.every(k=>evidence.checks[k]===true)||typeof evidence.browserVersion!=='string'||!/^\d+(?:\.\d+){1,4}$/.test(evidence.browserVersion))fail('PILOT_QA_INVALID');
   const record={kind:'sandbox_browser_qa',verifierId:'sandbox-chromium-ci',providerId:'sandbox-private-render',scope:s,ref,browserVersion:evidence.browserVersion,checks:Object.fromEntries(checks.map(k=>[k,true])),externalActions:false,published:false};
   const qa={...record,qaEvidenceHash:sha256(JSON.stringify(record))};
   await writeOnce(await file(s,'.qa.json'),qa);return qa;
  },
  async readSandboxQa(scope,ref){
   const s=checkScope(scope);await get(s,ref);
   const q=await readJson(await file(s,'.qa.json'),32768);
   const {qaEvidenceHash,...record}=q;
   if(!equalScope(q.scope,s)||JSON.stringify(q.ref)!==JSON.stringify(ref)||qaEvidenceHash!==sha256(JSON.stringify(record))||q.kind!=='sandbox_browser_qa'||q.published!==false||q.externalActions!==false)fail('PILOT_QA_INVALID');
   return q;
  }
 });
}
function validateJob(a,stepId,job){
 if(!a||a.step?.requestId!==stepId||a.step?.approvalId!==stepId||a.approval?.id!==stepId||a.approval?.approved!==true||a.approval.capabilityId!=='landing_page.draft.generate'||a.approval.mode!=='draft_only'||a.order?.mode!=='draft_only'||a.order?.id!==a.step.orderId||a.order.tenantId!==a.step.tenantId||a.approval.userId==null)fail('PILOT_AUTHORITY_DENIED');
 const q=job?.request,o=job?.verifiedOutcome;
 if(!job||job.inputHash!==a.step.inputHash||!o||o.status!=='draft_ready'||o.tenantId!==a.order.tenantId||o.orderId!==a.order.id||o.requestId!==stepId||o.approvalId!==stepId||o.reviewRequired!==true||o.productionReady!==false||!validId(o.resultRef)||o.payload?.payload_type!=='landing_page_draft_v1'||o.payload.draft_status!=='DRAFT_ONLY'||o.payload.offer_ref!==null||o.payload.claims_verified!==false||o.payload.legal?.order_on_page!==false||!q)fail('PILOT_VERIFIED_JOB_REQUIRED');
 const s=checkScope(q.context);
 if(s.tenantId!==a.order.tenantId||s.ownerId!==a.approval.userId||s.requestId!==stepId||s.missionId!==a.order.id)fail('PILOT_SCOPE_MISMATCH');
 return {scope:s,request:q};
}
/** Default-off server closure. The argument is ONLY existing approval/step ID. */
export function makePrivateStudioV2Pilot({enabled=false,query,authenticate,resolveCapability,loadVerifiedJob,store,engine,now=Date.now}={}){
 const authorize=makeV2Authority({query,authenticate,resolveCapability,now});
 return async function run(stepId){
  if(enabled!==true)fail('PILOT_DISABLED');
  if(!validId(stepId)||typeof loadVerifiedJob!=='function'||typeof store?.put!=='function'||typeof store?.get!=='function')fail('PILOT_NOT_CONFIGURED');
  const before=await authorize(stepId);if(!before)fail('PILOT_AUTHORITY_DENIED');
  let job;try{job=await loadVerifiedJob(before)}catch{fail('PILOT_VERIFIED_JOB_REQUIRED')}
  const {scope,request}=validateJob(before,stepId,job),result=renderPrivateStudio(request,scope,engine);
  // Authority and persisted receipt are rechecked directly before writing.
  const again=await authorize(stepId);if(!again)fail('PILOT_AUTHORITY_DENIED');
  let updated;try{updated=await loadVerifiedJob(again)}catch{fail('PILOT_VERIFIED_JOB_REQUIRED')}
  const confirmed=validateJob(again,stepId,updated);
  if(!equalScope(scope,confirmed.scope)||again.step.inputHash!==before.step.inputHash||JSON.stringify(confirmed.request)!==JSON.stringify(request)||updated.verifiedOutcome.resultRef!==job.verifiedOutcome.resultRef)fail('PILOT_VERIFIED_JOB_CHANGED');
  const ref=await store.put(scope,result);
  const readback=await store.get(scope,ref);
  if(sha256(readback.html)!==result.contentHash||readback.receipt.receiptHash!==result.receipt.receiptHash)fail('PILOT_READBACK_FAILED');
  return {status:'stored_sandbox_private',scope,ref,renderReceipt:result.receipt,browserQa:'not_run',productionReady:false,externalActions:false,published:false};
 };
}
