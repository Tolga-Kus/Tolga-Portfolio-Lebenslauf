// Disposable composition proof only. No route, database, authorization issuer,
// storage, approval, browser QA, external effects or production registration.
import {createHash} from 'node:crypto';
import {validateCustomerLandingDraft} from './jarvis-v2-landing-validator.mjs';
import {renderPrivateStudio,REGISTRY_REVIEW_COMMIT,REGISTRY_MANIFEST_SHA256} from '../design-engine/composer/private-renderer.mjs';
import {loadEngine} from '../design-engine/composer/compose.mjs';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const sha=/^[a-f0-9]{64}$/;
const commit=/^[a-f0-9]{40}$/;
const hash=b=>createHash('sha256').update(b).digest('hex');
const deny=()=>{throw Error('TRUSTED_RENDER_UNCONFIRMED')};
const ids=['tenantId','userId','sessionId','orderId','approvalId','requestId','missionId','resultRef','intentId'];
const identityKeys=[...ids,'stepIndex','approvedInputHash','coreCommit','grantEvidenceHash'];
const exact=(v,ks)=>{if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==ks.length)deny();const out={};for(const k of ks){const d=Object.getOwnPropertyDescriptor(v,k);if(!d?.enumerable||!Object.hasOwn(d,'value'))deny();out[k]=d.value}return out};
const match=(v,r)=>typeof v==='string'&&r.test(v);
function binding(value){
 const v=exact(value,identityKeys);
 if(!ids.every(k=>match(v[k],uuid))||v.approvalId!==v.requestId||v.intentId===v.approvalId||!Number.isSafeInteger(v.stepIndex)||v.stepIndex<0||v.stepIndex>10000||!match(v.coreCommit,commit)||![v.approvedInputHash,v.grantEvidenceHash].every(x=>match(x,sha)))deny();
 return Object.freeze(v);
}
const same=(a,b)=>identityKeys.every(k=>a[k]===b[k]);
const integer=v=>Number.isSafeInteger(v)&&v>0;
const immutableBytes=v=>{if(!Buffer.isBuffer(v)||Object.getPrototypeOf(v)!==Buffer.prototype||v.length<2||v.length>16384)deny();return Buffer.from(v)};
const decode=v=>{try{return JSON.parse(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(v))}catch{deny()}};
// Reader is a trusted server-only boundary, NOT an arbitrary client parameter;
// it must independently scope persisted V2 approval, immutable receipt, current
// authenticated owner/session, signed grant and pending render intent in one query.
// In particular, inputBytes are PostgreSQL convert_to(a.input::text,'UTF8')
// exact bytes; NEVER JSON.stringify(a.input) in JavaScript for the input hash.
// This fixture does not establish that production reader or any authority.
export function makeTrustedRenderPreparer({readVerifiedSource,now=Date.now}={}){
 if(typeof readVerifiedSource!=='function'||typeof now!=='function')deny();
 const retained=new WeakMap();
 const live=(v,t)=>integer(t)&&[v.sessionExpiresAt,v.approvalExpiresAt,v.grantExpiresAt,v.intentExpiresAt].every(x=>integer(x)&&x>t);
 async function prepare(trustedBinding){
  const wanted=binding(trustedBinding),started=now();
  if(!integer(started))deny();
  const raw=await readVerifiedSource(wanted);
  const row=exact(raw,['binding','activeOwner','protocolVersion','capability','grantEnabled','grantCheckedAt','sessionExpiresAt','approvalExpiresAt','grantExpiresAt','intentExpiresAt','intentState','inputBytes','outcomeBytes']);
  const actual=binding(row.binding),at=now();
  if(!same(actual,wanted)||at<started||!live(row,at)||row.activeOwner!==true||row.protocolVersion!==2||row.capability!=='landing_page.draft.generate'||row.grantEnabled!==true||row.intentState!=='pending_review'||!integer(row.grantCheckedAt)||row.grantCheckedAt>at||row.grantCheckedAt<=at-86400000)deny();
  const bytes=immutableBytes(row.inputBytes),outcomeBytes=immutableBytes(row.outcomeBytes);
  if(hash(bytes)!==wanted.approvedInputHash)deny();
  const input=decode(bytes),outcome=exact(decode(outcomeBytes),['status','tenantId','orderId','approvalId','requestId','resultRef','productionReady','reviewRequired','payload']);
  if(outcome.status!=='draft_ready'||outcome.productionReady!==false||outcome.reviewRequired!==true||!['tenantId','orderId','approvalId','requestId','resultRef'].every(k=>outcome[k]===wanted[k])||!validateCustomerLandingDraft(outcome.payload,input))deny();
  // Narrow design study only, explicitly synthetic. It maps the title and
  // 3–4 exact approved benefit strings; it is NOT a complete landing export.
  // Never truncate, substitute or infer unavailable copy.
  const name='Muster '+outcome.payload.topic_title,benefits=outcome.payload.benefits;
  if(name.length>80||benefits.length<3||benefits.length>4||benefits.some(v=>v.length>100))deny();
  const engine=loadEngine(),item=engine.registry.templates.find(t=>t.id==='murmur');
  if(!item)deny();
  const design={id:'murmur',registryVersion:1,commit:item.source.commit,kind:'native-8b',origin:item.source.repo,license:item.source.license,registryReviewCommit:REGISTRY_REVIEW_COMMIT};
  const context={tenantKind:'customer',tenantId:wanted.tenantId,ownerId:wanted.userId,requestId:wanted.requestId,missionId:wanted.missionId,stepIndex:wanted.stepIndex};
  const brief={mode:'synthetic',template:'murmur',name,officialUrl:'',checkedOn:'',services:benefits.map(label=>({label,sourceUrl:''}))};
  const r=renderPrivateStudio({schemaVersion:1,context,design,brief},context,engine),html=Buffer.from(r.html,'utf8'),end=now();
  if(end<at||!live(row,end)||r.contentHash!==hash(html)||r.receipt.contentHash!==r.contentHash||r.receipt.bytes!==html.length||r.receipt.registryManifestSha256!==REGISTRY_MANIFEST_SHA256||r.receipt.registryReviewCommit!==REGISTRY_REVIEW_COMMIT||r.receipt.published!==false||r.receipt.externalActions!==false||r.receipt.storage!=='none'||r.receipt.browserQa!=='not_run')deny();
  const token=Object.freeze({});retained.set(token,{wanted,html,receipt:structuredClone(r.receipt),expiresAt:Math.min(...[row.sessionExpiresAt,row.approvalExpiresAt,row.grantExpiresAt,row.intentExpiresAt]),preparedAt:end,sourceOutcomeHash:hash(outcomeBytes)});
  return token;
 }
 function inspect(token,trustedBinding){
  const p=retained.get(token),wanted=binding(trustedBinding),at=now();
  if(!p||!same(p.wanted,wanted)||!integer(at)||at<p.preparedAt||at>=p.expiresAt||hash(p.html)!==p.receipt.contentHash)deny();
  return {bytes:Buffer.from(p.html),receipt:structuredClone(p.receipt),sourceOutcomeHash:p.sourceOutcomeHash,approvedInputHash:p.wanted.approvedInputHash,scope:'local-synthetic-study-only',renderApprovalIssued:false};
 }
 return Object.freeze({prepare,inspect});
}
