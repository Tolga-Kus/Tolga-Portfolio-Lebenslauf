// Review-only immutable private HTML artifact boundary. Not authentication,
// renderer safety, browser QA, storage, a live capability or publication.
// expected must come from independently verified server approval, render receipt
// and immutable artifact identity, never from request JSON or the returned row.
import {createHash} from 'node:crypto';
const keys=['schemaVersion','tenantId','userId','sessionId','orderId','approvalId','requestId','renderApprovalId','missionId','stepIndex','capabilityId','resultRef','coreCommit','approvedInputHash','designId','registryVersion','designSourceCommit','registryReviewCommit','registryManifestSha256','renderReceiptHash','artifactId','versionId','version','contentHash','byteLength','mimeType','approvalExpiresAt','renderApprovalExpiresAt'];
const ids=['tenantId','userId','sessionId','orderId','approvalId','requestId','renderApprovalId','missionId','resultRef','artifactId','versionId'];
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const sha=/^[a-f0-9]{64}$/;
const commit=/^[a-f0-9]{40}$/;
const design=/^[a-z0-9][a-z0-9-]{0,63}$/;
const deny=()=>{throw Error('PRIVATE_ARTIFACT_UNCONFIRMED')};
const match=(v,r)=>typeof v==='string'&&r.test(v);
const digest=b=>createHash('sha256').update(b).digest('hex');
function exactSnapshot(v){
 if(!v||typeof v!=='object'||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)deny();
 const out={};
 for(const k of keys){
  const d=Object.getOwnPropertyDescriptor(v,k);
  if(!d||!d.enumerable||!Object.hasOwn(d,'value')||!['string','number'].includes(typeof d.value))deny();
  out[k]=d.value;
 }
 return out;
}
function descriptor(v){
 const r=exactSnapshot(v);
 if(r.schemaVersion!==1||!ids.every(k=>match(r[k],uuid))||r.approvalId!==r.requestId||r.renderApprovalId===r.approvalId||r.artifactId===r.versionId||
 r.capabilityId!=='landing_page.draft.generate'||!match(r.designId,design)||!Number.isSafeInteger(r.registryVersion)||r.registryVersion<1||
 !Number.isSafeInteger(r.stepIndex)||r.stepIndex<0||r.stepIndex>10000||r.version!==1||
 !['coreCommit','designSourceCommit','registryReviewCommit'].every(k=>match(r[k],commit))||
 !['approvedInputHash','registryManifestSha256','renderReceiptHash','contentHash'].every(k=>match(r[k],sha))||
 r.mimeType!=='text/html; charset=utf-8'||!Number.isSafeInteger(r.byteLength)||r.byteLength<1||r.byteLength>2*1024*1024||
 !Number.isSafeInteger(r.approvalExpiresAt)||r.approvalExpiresAt<=0||!Number.isSafeInteger(r.renderApprovalExpiresAt)||r.renderApprovalExpiresAt<=0)deny();
 return r;
}
// Same fixed validation for an INSERT candidate or a scoped GET result.
// The independent DB operation must bind the live identity again on the
// same transaction, calculate octet_length/digest, and reject conflicts.
// This function cannot establish storage durability or revoke a response
// after it is given to trusted server code.
export function qualifyPrivateArtifactBytes({expected,stored,bytes,sessionExpiresAt,now}={}){
 const want=descriptor(expected),row=descriptor(stored);
 if(!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(sessionExpiresAt)||sessionExpiresAt<=now||
 want.approvalExpiresAt<=now||want.renderApprovalExpiresAt<=now||keys.some(k=>want[k]!==row[k]))deny();
 if(!Buffer.isBuffer(bytes)||Object.getPrototypeOf(bytes)!==Buffer.prototype||bytes.byteLength!==want.byteLength)deny();
 // Take a private snapshot before hashing. Never trust a caller-owned buffer
 // after validation; database must independently hash the actual INSERT bytes.
 const copy=Buffer.from(bytes);
 if(digest(copy)!==want.contentHash)deny();
 try{new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(copy)}catch{deny()}
 // Digest covers a canonical, fixed field order, never raw extra properties.
 const receiptHash=digest(Buffer.from(JSON.stringify(want),'utf8'));
 return {metadata:Object.freeze(want),bytes:copy,receiptHash};
}
