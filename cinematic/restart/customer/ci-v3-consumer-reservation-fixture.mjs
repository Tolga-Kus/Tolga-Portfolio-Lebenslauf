import assert from 'node:assert/strict';
import {createHash,createHmac} from 'node:crypto';
import {makeDurableLinkedV3ReplyReview} from './jarvis-v3-linked-reply-review.mjs';
import {makeDisposableConsumerReservation} from './jarvis-v3-consumer-reservation-review.mjs';
const secret='b'.repeat(64),id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`,H=c=>'sha256:'+c.repeat(64);
const canonical=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(canonical).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
const hash=v=>'sha256:'+createHash('sha256').update(v).digest('hex');
const sign=(direction,v)=>createHmac('sha256',Buffer.from(secret,'hex')).update('mos-customer-linked-draft-v3:'+direction+'\n'+v).digest('hex');
export const reserveSql='select * from customer_private.ci_v3_consumer_reserve($1::text,$2::text,$3::text,$4::text,$5::text,$6::text,$7::bigint,$8::bigint)';
export const table='customer_private.ci_v3_consumer_reservations';
export function wire(n,now=Date.now(),changes={}){
 const q=id(n*4+100),scope={requestId:q,approvalId:q,tenantId:id(2),orderId:id(3),linkId:id(n*4+101),...changes.scope};
 const input={topic:'Überprüfung – Lager 📦',benefits:['Zeit sparen','Fehler erkennen','Arbeit prüfen'],steps:['Daten erfassen','Prüfen']};
 const request={version:3,issuedAt:now,...scope,input};
 const common={...scope,approvedInputHash:hash(canonical(input)),principalLinkHash:H('1'),grantEvidenceHash:H('2'),qualifiedCommit:'c'.repeat(40),expiresAt:now+60000};
 const auth={...common,scopeKind:'customer',originalOwner:true,sessionCurrent:true,userId:id(7),sessionId:id(8),sessionExpiresAt:now+180000,grantCheckedAt:now-60000,grantExpiresAt:now+120000};
 const link={...common,tenantKind:'customer',missionCurrent:true,stepCurrent:true,missionId:'m-o8ab12-x7z',conversationId:id(5),planTurnId:id(6),planSeq:7,stepIndex:3,planHash:H('3'),plannedAt:now-1000,releaseProof:null};
 const provenance={linkId:scope.linkId,coreProjectRef:'auhccyenplvtcxxjicjg',missionId:link.missionId,conversationId:link.conversationId,planTurnId:link.planTurnId,planSeq:link.planSeq,stepIndex:link.stepIndex,planHash:link.planHash,protocolInputHash:common.approvedInputHash,grantEvidenceHash:H('2'),grantQualifiedCommit:'c'.repeat(40),sourceExpiresAt:now+60000,releaseProof:null};
 const requestRaw=canonical(request);
 const result={kind:'linked_scope_review',provenance,productionReady:false,externalActions:false,jobCreated:false};
 const responseRaw=canonical({version:3,requestId:request.requestId,issuedAt:now,requestHash:hash(requestRaw),result});
 return {scope,auth,link,result,args:{requestRaw,requestSignature:sign('request',requestRaw),responseRaw,signature:sign('response',responseRaw)},now};
}
export function verifier(f,reserveCommitted,hooks={}){
 let a=0,l=0;
 const review=makeDurableLinkedV3ReplyReview({enabled:true,secret,now:hooks.now??(()=>Date.now()),reserveCommitted,
 readCustomerAuthority:async scope=>{assert.deepEqual(scope,f.scope);a++;return hooks.auth?hooks.auth(f,a):structuredClone(f.auth)},
 readCoreLink:async scope=>{assert.deepEqual(scope,f.scope);l++;return hooks.link?hooks.link(f,l):structuredClone(f.link)}});
 return {review,counts:()=>[a,l]};
}
export async function checkConsumerReservations({query,writer,roleQuery,reopen,capacity=true}){
 let assertions=0;
 const ok=()=>assertions++;
 const yes=(x)=>{assert.ok(x);ok()};
 const eq=(x,y)=>{assert.deepEqual(x,y);ok()};
 const deny=async(p)=>{await assert.rejects(p,/LINKED_V3_REVIEW_UNCONFIRMED_NO_RETRY/);ok()};
 const sqlDenied=async(p)=>{await assert.rejects(p,e=>e.code==='42501');ok()};
 let reserve=makeDisposableConsumerReservation({enabled:true,queryCommitted:writer});
 const count=async()=>Number((await query('select count(*) as n from '+table)).rows[0].n);
 const first=wire(1);const v=verifier(first,reserve);eq(await v.review.verify(first.args),first.result);eq(v.counts(),[2,2]);eq(await count(),1);
 const rows=(await query('select * from '+table)).rows;eq(rows.length,1);const row=rows[0];
 eq(Object.keys(row).sort(),['request_key','link_key','request_hash','response_hash','authority_digest','link_digest','issued_ms','source_expires_ms','reserved_at'].sort());
 eq(row.request_key,hash('mos-v3-consumer-request\n'+first.scope.requestId));eq(row.link_key,hash('mos-v3-consumer-link\n'+first.scope.linkId));eq(row.request_hash,hash(first.args.requestRaw));eq(row.response_hash,hash(first.args.responseRaw));
 eq(row.authority_digest,hash(canonical(first.auth)));eq(row.link_digest,hash(canonical(first.link)));
 for(const s of [...Object.values(first.scope),first.auth.userId,first.auth.sessionId,first.link.missionId,secret,first.args.requestRaw,first.args.responseRaw])yes(!JSON.stringify(row).includes(s));
 if(reopen){await reopen();reserve=makeDisposableConsumerReservation({enabled:true,queryCommitted:writer});}
 const newConsumer=verifier(first,reserve);await deny(newConsumer.review.verify(first.args));eq(newConsumer.counts(),[1,1]);eq(await count(),1);
 const sameLink=wire(2,Date.now(),{scope:{linkId:first.scope.linkId}});await deny(verifier(sameLink,reserve).review.verify(sameLink.args));eq(await count(),1);
 const sameRequest=wire(3,Date.now(),{scope:{requestId:first.scope.requestId,approvalId:first.scope.approvalId}});await deny(verifier(sameRequest,reserve).review.verify(sameRequest.args));eq(await count(),1);
 const changed=wire(4);const cv=verifier(changed,reserve,{auth:(f,n)=>n===2?{...f.auth,sessionId:id(999)}:structuredClone(f.auth)});
 await deny(cv.review.verify(changed.args));eq(cv.counts(),[2,2]);eq(await count(),2);await deny(verifier(changed,reserve).review.verify(changed.args));
 const invalidFirst=wire(5);let called=0;const bad=verifier(invalidFirst,async x=>{called++;return reserve(x)}, {link:f=>({...f.link,planHash:H('9')})});await deny(bad.review.verify(invalidFirst.args));eq(called,0);eq(await count(),2);
 const uncertain=wire(6),maybe=verifier(uncertain,async x=>{await reserve(x);throw Error('ambiguous commit')});
 await deny(maybe.review.verify(uncertain.args));eq(maybe.counts(),[1,1]);eq(await count(),3);await deny(verifier(uncertain,reserve).review.verify(uncertain.args));
 const fake=wire(7);await deny(verifier(fake,async x=>({...x,authorityDigest:H('0')})).review.verify(fake.args));eq(await count(),3);
 const missing=makeDurableLinkedV3ReplyReview({enabled:true,secret,now:Date.now,readCustomerAuthority:async()=>first.auth,readCoreLink:async()=>first.link});eq(missing.available,false);await deny(missing.verify(first.args));
 const disabled=makeDisposableConsumerReservation({queryCommitted:async()=>{throw Error('not called')}});eq(await disabled({}),null);
 for(const sql of ['select * from '+table,'delete from '+table,'update '+table+' set authority_digest=authority_digest','insert into '+table+'(request_key) values(\'no\')'])await sqlDenied(writer(sql));
 const rawArgs=['1','2','3','4','5','6'].map(H).concat([Date.now(),Date.now()+60000]);
 for(const role of ['anon','authenticated','customer_worker_runtime','customer_jarvis_runtime'])await sqlDenied(roleQuery(role,reserveSql,rawArgs));
 for(const invalid of [[...rawArgs.slice(0,6),Date.now()-40000,Date.now()+60000],[...rawArgs.slice(0,6),Date.now()+60000,Date.now()+120000],[...rawArgs.slice(0,6),Date.now()-1000,Date.now()-1],[...rawArgs.slice(0,6),Date.now(),Date.now()+900000],['not-hash',...rawArgs.slice(1)]]){
  eq((await writer(reserveSql,invalid)).rows.length,0);
 }
 eq(await count(),3);
 if(!capacity)return assertions;
 // Seed disposable table to 1023 as CI admin; no fixture runtime access.
 // All values are hashes, never any raw identity or wire data.
 await query(`insert into ${table}(request_key,link_key,request_hash,response_hash,authority_digest,link_digest,issued_ms,source_expires_ms) select 'sha256:'||encode(sha256(convert_to('r'||i,'UTF8')),'hex'),'sha256:'||encode(sha256(convert_to('l'||i,'UTF8')),'hex'),'sha256:'||encode(sha256(convert_to('q'||i,'UTF8')),'hex'),'sha256:'||encode(sha256(convert_to('s'||i,'UTF8')),'hex'),'sha256:'||repeat('7',64),'sha256:'||repeat('8',64),1,2 from generate_series(1,1020)i`);
 eq(await count(),1023);
 const last=wire(8);eq(await verifier(last,reserve).review.verify(last.args),last.result);eq(await count(),1024);
 const over=wire(9);await deny(verifier(over,reserve).review.verify(over.args));eq(await count(),1024);await deny(verifier(first,reserve).review.verify(first.args));
 return assertions;
}
