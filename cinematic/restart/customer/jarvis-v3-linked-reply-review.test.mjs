import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,createHmac} from 'node:crypto';
import {makeLinkedV3ReplyReview,makeDurableLinkedV3ReplyReview} from './jarvis-v3-linked-reply-review.mjs';

const NOW=1900000000000;
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const H=c=>'sha256:'+c.repeat(64);
const SECRET='b'.repeat(64);
const canonical=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(canonical).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
const hash=v=>'sha256:'+createHash('sha256').update(v).digest('hex');
const sign=(direction,v,domain='mos-customer-linked-draft-v3')=>createHmac('sha256',Buffer.from(SECRET,'hex')).update(domain+':'+direction+'\n'+v).digest('hex');
function facts(changes={}){
 const scope={requestId:id(1),approvalId:id(1),tenantId:id(2),orderId:id(3),linkId:id(4),...changes.scope};
 const input={topic:'Überprüfung – Lager 📦',benefits:['Zeit sparen','Fehler erkennen','Arbeit prüfen'],steps:['Daten erfassen','Prüfen']};
 const request={version:3,issuedAt:NOW,...scope,input,...changes.request};
 const common={...scope,approvedInputHash:hash(canonical(request.input)),principalLinkHash:H('1'),grantEvidenceHash:H('2'),qualifiedCommit:'c'.repeat(40),expiresAt:NOW+60000};
 const auth={...common,scopeKind:'customer',originalOwner:true,sessionCurrent:true,userId:id(7),sessionId:id(8),sessionExpiresAt:NOW+180000,grantCheckedAt:NOW-60000,grantExpiresAt:NOW+120000,...changes.auth};
 const link={...common,tenantKind:'customer',missionCurrent:true,stepCurrent:true,missionId:'m-o8ab12-x7z',conversationId:id(5),planTurnId:id(6),planSeq:7,stepIndex:3,planHash:H('3'),plannedAt:NOW-1000,releaseProof:null,...changes.link};
 const provenance={linkId:scope.linkId,coreProjectRef:'auhccyenplvtcxxjicjg',missionId:'m-o8ab12-x7z',conversationId:id(5),planTurnId:id(6),planSeq:7,stepIndex:3,planHash:H('3'),protocolInputHash:common.approvedInputHash,grantEvidenceHash:H('2'),grantQualifiedCommit:'c'.repeat(40),sourceExpiresAt:NOW+60000,releaseProof:null,...changes.provenance};
 const requestRaw=canonical(request);
 const reply={version:3,requestId:request.requestId,issuedAt:request.issuedAt,requestHash:hash(requestRaw),result:{kind:'linked_scope_review',provenance,productionReady:false,externalActions:false,jobCreated:false},...changes.reply};
 const responseRaw=canonical(reply);
 return {scope,request,auth,link,provenance,reply,args:{requestRaw,requestSignature:sign('request',requestRaw),responseRaw,signature:sign('response',responseRaw)}};
}
function fixture(changes={},hooks={}){
 const f=facts(changes);let a=0,l=0;
 const readCustomerAuthority=async scope=>{assert.deepEqual(scope,f.scope);a++;if(hooks.auth)return hooks.auth(f,a);return structuredClone(f.auth)};
 const readCoreLink=async scope=>{assert.deepEqual(scope,f.scope);l++;if(hooks.link)return hooks.link(f,l);return structuredClone(f.link)};
 const review=makeLinkedV3ReplyReview({enabled:true,secret:SECRET,now:hooks.now??(()=>NOW),readCustomerAuthority,readCoreLink});
 return {...f,review,counts:()=>[a,l]};
}
const rejects=(review,args)=>assert.rejects(review.verify(args),/LINKED_V3_REVIEW_UNCONFIRMED_NO_RETRY/);
const resignResponse=(f,responseRaw)=>({...f.args,responseRaw,signature:sign('response',responseRaw)});
const resignRequest=(f,requestRaw)=>({...f.args,requestRaw,requestSignature:sign('request',requestRaw)});
test('default disabled; canonical actual mission review only, no identity or effect leak',async()=>{
 const f=fixture();await rejects(makeLinkedV3ReplyReview(),f.args);
 const result=await f.review.verify(f.args);
 assert.deepEqual(result,f.reply.result);
 assert.equal(Object.isFrozen(result),true);assert.equal(Object.isFrozen(result.provenance),true);
 assert.deepEqual(f.counts(),[2,2]);assert.equal(JSON.stringify(result).includes(id(7)),false);assert.equal(JSON.stringify(result).includes(id(8)),false);
});
test('strict request and response bytes, direction and canonical Unicode before reads',async()=>{
 const f=fixture();
 for(const requestRaw of [' '+f.args.requestRaw,f.args.requestRaw.replace('"version":3','"version":3.0'),f.args.requestRaw.replace('"version":3','"version":3,"version":3'),canonical({...f.request,ownerId:id(9)}),canonical({...f.request,version:2}),canonical({...f.request,input:{topic:'A\ud800B'}}),canonical({...f.request,input:{topic:'A\u0000B'}}),canonical({...f.request,input:{topic:'<b>'}}),canonical({...f.request,input:{benefits:['one']}}),canonical({...f.request,issuedAt:NOW-30001}),canonical({...f.request,issuedAt:NOW+1})])await rejects(f.review,resignRequest(f,requestRaw));
 await rejects(f.review,{...f.args,requestSignature:sign('request',f.args.requestRaw,'mos-customer-draft-v2')});
 await rejects(f.review,{...f.args,signature:sign('request',f.args.responseRaw)});
 await rejects(f.review,{...f.args,signature:'0'.repeat(64)});
 for(const responseRaw of [' '+f.args.responseRaw,f.args.responseRaw.replace('"version":3','"version":3.0'),f.args.responseRaw.replace('"version":3','"version":3,"version":3'),canonical({...f.reply,requestHash:H('0')})])await rejects(f.review,resignResponse(f,responseRaw));
 assert.deepEqual(f.counts(),[0,0]);
});
test('even valid signatures cannot supply foreign mission, plan, grant, scope or release',async()=>{
 for(const patch of [{linkId:id(99)},{missionId:'m-other-abc'},{missionId:id(9)},{conversationId:id(99)},{planTurnId:id(99)},{planSeq:8},{stepIndex:4},{planHash:H('9')},{protocolInputHash:H('9')},{grantEvidenceHash:H('9')},{grantQualifiedCommit:'d'.repeat(40)},{sourceExpiresAt:NOW+50000},{releaseProof:{claimed:true}}]){
  const f=fixture({provenance:patch});await rejects(f.review,f.args);
 }
 for(const patch of [{productionReady:true},{externalActions:true},{jobCreated:true},{kind:'draft_ready'},{resultRef:id(99)}]){
  const f=fixture();await rejects(f.review,resignResponse(f,canonical({...f.reply,result:{...f.reply.result,...patch}})));
 }
});
test('independent source scope and freshness required',async()=>{
 for(const changes of [{auth:{scopeKind:'owner'}},{auth:{originalOwner:false}},{auth:{sessionCurrent:false}},{auth:{sessionExpiresAt:NOW}},{auth:{sessionExpiresAt:NOW+50000}},{auth:{sessionId:null}},{auth:{principalLinkHash:H('9')}},{auth:{grantCheckedAt:NOW-86400000}},{auth:{grantCheckedAt:NOW+1}},{auth:{grantExpiresAt:NOW}},{auth:{expiresAt:NOW+600001}},{auth:{tenantId:id(99)}},{link:{tenantKind:'owner'}},{link:{missionCurrent:false}},{link:{stepCurrent:false}},{link:{plannedAt:NOW}},{link:{plannedAt:NOW-172800001}},{link:{grantEvidenceHash:H('9')}},{link:{orderId:id(99)}},{link:{linkId:id(99)}},{link:{releaseProof:{claimed:true}}},{link:{expiresAt:NOW}},{link:{missionId:id(99)}}]){
  const f=fixture(changes);await rejects(f.review,f.args);
 }
 for(const hooks of [{auth:()=>null},{link:()=>null},{auth:()=>{throw Error('private database details')}},{auth:(f)=>({...f.auth,get sessionId(){throw Error('getter invoked')}})}]){
  const f=fixture({},hooks);await rejects(f.review,f.args);
 }
});
test('dual snapshots must be identical even when public provenance unchanged',async()=>{
 for(const patch of [{principalLinkHash:H('9')},{sessionId:id(99)},{userId:id(99)},{grantCheckedAt:NOW-70000}]){
  const f=fixture({}, {auth:(facts,n)=>n===2?{...facts.auth,...patch}:structuredClone(facts.auth)});
  await rejects(f.review,f.args);
 }
 const f=fixture({}, {link:(facts,n)=>n===2?{...facts.link,plannedAt:NOW-2000}:structuredClone(facts.link)});
 await rejects(f.review,f.args);
});
test('local request and link single use under concurrency, uncertain trusted read no retry',async()=>{
 const f=fixture();const results=await Promise.allSettled([f.review.verify(f.args),f.review.verify(f.args)]);
 assert.equal(results.filter(x=>x.status==='fulfilled').length,1);await rejects(f.review,f.args);assert.deepEqual(f.counts(),[2,2]);
 const failing=fixture({}, {auth:()=>null});await rejects(failing.review,failing.args);await rejects(failing.review,failing.args);assert.deepEqual(failing.counts(),[1,0]);
 const variants=facts({scope:{requestId:id(31),approvalId:id(31)}});await rejects(f.review,variants.args);assert.deepEqual(f.counts(),[2,2]);
});
test('clock rollback or expiry between snapshots fails closed',async()=>{
 let i=0;const back=fixture({}, {now:()=>++i===3?NOW-1:NOW});await rejects(back.review,back.args);
 let j=0;const late=fixture({}, {now:()=>++j===5?NOW+30001:NOW});await rejects(late.review,late.args);
});
test('bounded local registry refuses new requests when full, never evicts',async()=>{
 let current=facts();const review=makeLinkedV3ReplyReview({enabled:true,secret:SECRET,now:()=>NOW,readCustomerAuthority:async()=>structuredClone(current.auth),readCoreLink:async()=>structuredClone(current.link)});
 for(let n=0;n<1024;n++){const q=id(n+2000);current=facts({scope:{requestId:q,approvalId:q,linkId:id(n+4000)}});await review.verify(current.args)}
 current=facts({scope:{requestId:id(9000),approvalId:id(9000),linkId:id(9001)}});await rejects(review,current.args);
});
test('known synthetic wire vector generated by pinned Core #944, independent consumer',async()=>{
 const f=fixture();
 // These exact signatures were additionally produced by running the actual
 // pinned Core producer (not this test's local signing helper).
 assert.equal(f.args.requestSignature,'6edcf988895de465b9f3ccf6f1a14d124ce9a0b5a2354565fe40e6c328bfecbf');
 assert.equal(f.args.signature,'737b892d585269fac2846fc458129aae8b31d212f8475bcc7cbe8fb3cf2744ee');
 assert.equal(hash(f.args.requestRaw),'sha256:53b2048730992b600c535c81a6982d94e51306179791006b093662b4b824361a');
 assert.deepEqual(await f.review.verify(f.args),f.reply.result);
});

test('pinned V3 wire reserves exact hash-only first snapshot before final review',async()=>{
 const f=facts();let events=[],reservation;
 const review=makeDurableLinkedV3ReplyReview({enabled:true,secret:SECRET,now:()=>NOW,
  readCustomerAuthority:async()=>{events.push('auth');return structuredClone(f.auth)},
  readCoreLink:async()=>{events.push('link');return structuredClone(f.link)},
  reserveCommitted:async v=>{events.push('committed');reservation=v;return structuredClone(v)}
 });
 assert.equal(f.args.signature,'737b892d585269fac2846fc458129aae8b31d212f8475bcc7cbe8fb3cf2744ee');
 assert.deepEqual(await review.verify(f.args),f.reply.result);
 assert.deepEqual(events,['auth','link','committed','auth','link']);
 assert.deepEqual(Object.keys(reservation).sort(),['requestKey','linkKey','requestHash','responseHash','authorityDigest','linkDigest','issuedAt','sourceExpiresAt'].sort());
 assert.equal(reservation.authorityDigest,hash(canonical(f.auth)));
 assert.equal(reservation.linkDigest,hash(canonical(f.link)));
 assert.equal(reservation.requestHash,hash(f.args.requestRaw));assert.equal(reservation.responseHash,hash(f.args.responseRaw));
 for(const v of [...Object.values(f.scope),f.auth.userId,f.auth.sessionId])assert.equal(JSON.stringify(reservation).includes(v),false);
});
