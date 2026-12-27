import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {qualifyPrivateArtifactBytes} from './jarvis-v2-private-artifact-contract.mjs';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const sha='a'.repeat(64),commit='b'.repeat(40),now=1900000000000;
const bytes=Buffer.from('<!doctype html><title>Synthetic</title>','utf8');
const digest=b=>createHash('sha256').update(b).digest('hex');
const a={schemaVersion:1,tenantId:id(1),userId:id(2),sessionId:id(3),orderId:id(4),approvalId:id(5),requestId:id(5),renderApprovalId:id(10),missionId:id(6),stepIndex:0,capabilityId:'landing_page.draft.generate',resultRef:id(7),coreCommit:commit,approvedInputHash:sha,designId:'undertone',registryVersion:1,designSourceCommit:commit,registryReviewCommit:commit,registryManifestSha256:sha,renderReceiptHash:sha,artifactId:id(8),versionId:id(9),version:1,contentHash:digest(bytes),byteLength:bytes.length,mimeType:'text/html; charset=utf-8',approvalExpiresAt:now+60000,renderApprovalExpiresAt:now+45000};
const b={...a,tenantId:id(11),userId:id(12),sessionId:id(13),orderId:id(14),approvalId:id(15),requestId:id(15),renderApprovalId:id(20),artifactId:id(18),versionId:id(19)};
const accept=(stored=a,patch={})=>qualifyPrivateArtifactBytes({expected:a,stored,bytes,sessionExpiresAt:now+30000,now,...patch});
const denied=(fn)=>assert.throws(fn,/^Error: PRIVATE_ARTIFACT_UNCONFIRMED$/);
test('same canonical metadata and byte digest; private copy and immutable metadata',()=>{
 const source=Buffer.from(bytes),r=accept({...a},{bytes:source});
 const reversed=Object.fromEntries(Object.entries(a).reverse());assert.equal(accept(reversed).receiptHash,r.receiptHash);
 assert.equal(r.receiptHash.length,64);assert.ok(Object.isFrozen(r.metadata));assert.deepEqual(r.bytes,bytes);
 source[0]=0;assert.deepEqual(r.bytes,bytes);
});
test('foreign tenant, user, session, order and approval cannot replay another artifact',()=>{
 denied(()=>accept(b));assert.equal(accept(b,{expected:b}).metadata.tenantId,b.tenantId);
 for(const key of ['tenantId','userId','sessionId','orderId','renderApprovalId','missionId','resultRef','artifactId','versionId'])denied(()=>accept({...a,[key]:id(88)}));
 denied(()=>accept({...a,approvalId:id(88),requestId:id(88)}));
});
test('version, commit, approved input, receipt and design manifest pinning',()=>{
 for(const key of ['contentHash','approvedInputHash','registryManifestSha256','renderReceiptHash'])denied(()=>accept({...a,[key]:'c'.repeat(64)}));
 for(const key of ['coreCommit','designSourceCommit','registryReviewCommit'])denied(()=>accept({...a,[key]:'c'.repeat(40)}));
 for(const patch of [{designId:'murmur'},{registryVersion:2},{version:2},{stepIndex:1},{mimeType:'application/javascript'},{byteLength:a.byteLength+1},{capabilityId:'gmail.send'}])denied(()=>accept({...a,...patch}));
});
test('expiry and malformed or changed bytes cannot become an artifact proof',()=>{
 denied(()=>accept(a,{now:a.approvalExpiresAt}));denied(()=>accept(a,{now:a.renderApprovalExpiresAt}));const sameApproval={...a,renderApprovalId:a.approvalId};denied(()=>accept(sameApproval,{expected:sameApproval}));denied(()=>accept(a,{sessionExpiresAt:now}));denied(()=>accept(a,{now:NaN}));
 denied(()=>accept(a,{bytes:Buffer.alloc(bytes.length)}));denied(()=>accept(a,{bytes:new Uint8Array(bytes)}));
 const invalid=Buffer.from([0xff]);const x={...a,byteLength:1,contentHash:digest(invalid)};denied(()=>accept(x,{expected:x,bytes:invalid}));
 const tooLarge={...a,byteLength:2*1024*1024+1};denied(()=>accept(tooLarge,{expected:tooLarge}));
});
test('extra and hidden fields, accessors and nonplain records rejected without executing getters',()=>{
 let invoked=0;const accessor={...a};Object.defineProperty(accessor,'tenantId',{get(){invoked++;return a.tenantId},enumerable:true});
 const hidden={...a};Object.defineProperty(hidden,'toJSON',{value:()=>{invoked++;return a}});
 for(const x of [accessor,hidden,{...a,publicUrl:'https://example.invalid'},Object.assign(Object.create({}),a)])denied(()=>accept(x));
 denied(()=>accept(a,{expected:accessor}));assert.equal(invoked,0);
});
