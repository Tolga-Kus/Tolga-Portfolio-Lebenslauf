// Isolated review-only consumer for Core #944; default disabled, never imported
// into the gateway. No network/DB, job, renderer, approval, effect or release proof.
// Trusted reader ports do not exist in hosted runtime; never derive them from JSON.
import {createHash,createHmac,timingSafeEqual} from 'node:crypto';

const CORE_PROJECT='auhccyenplvtcxxjicjg';
const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const HEX=/^[a-f0-9]{64}$/;
const HASH=/^sha256:[a-f0-9]{64}$/;
const COMMIT=/^[a-f0-9]{40}$/;
const MISSION=/^m-[0-9a-z]+-[0-9a-z]+$/;
const LIMIT=16384, WINDOW=30000, DAY=86400000, CAPACITY=1024;
const SCOPE=['requestId','tenantId','orderId','approvalId','linkId'];
const REQUEST=['version','issuedAt','input',...SCOPE];
const SHARED=['approvedInputHash','principalLinkHash','grantEvidenceHash','qualifiedCommit','expiresAt',...SCOPE];
const AUTH=['scopeKind','originalOwner','sessionCurrent','userId','sessionId','sessionExpiresAt','grantCheckedAt','grantExpiresAt',...SHARED];
const LINK=['tenantKind','missionCurrent','stepCurrent','missionId','conversationId','planTurnId','planSeq','stepIndex','planHash','plannedAt','releaseProof',...SHARED];
const PROOF=['linkId','coreProjectRef','missionId','conversationId','planTurnId','planSeq','stepIndex','planHash','protocolInputHash','grantEvidenceHash','grantQualifiedCommit','sourceExpiresAt','releaseProof'];
const denial='LINKED_V3_REVIEW_UNCONFIRMED_NO_RETRY';
const deny=()=>{throw Error(denial)};
const record=x=>!!x&&Object.getPrototypeOf(x)===Object.prototype;
const exact=(x,keys)=>record(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{
 const d=Object.getOwnPropertyDescriptor(x,k);return !!d&&d.enumerable&&Object.hasOwn(d,'value');
});
const snapshot=(x,keys)=>exact(x,keys)?Object.freeze(Object.fromEntries(keys.map(k=>[k,Object.getOwnPropertyDescriptor(x,k).value]))):deny();
const match=(v,pattern)=>typeof v==='string'&&pattern.test(v);
const pos=v=>Number.isSafeInteger(v)&&v>0;
const canonical=x=>{
 if(x===null||typeof x==='string'||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x))return JSON.stringify(x);
 if(Array.isArray(x))return '['+x.map(canonical).join(',')+']';
 if(record(x))return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
 return deny();
};
const hash=x=>'sha256:'+createHash('sha256').update(x,'utf8').digest('hex');
const validSig=(secret,direction,raw,sig)=>match(sig,HEX)&&timingSafeEqual(Buffer.from(sig,'hex'),
 createHmac('sha256',Buffer.from(secret,'hex')).update('mos-customer-linked-draft-v3:'+direction+'\n'+raw,'utf8').digest());
const readRaw=raw=>{
 if(typeof raw!=='string'||Buffer.byteLength(raw,'utf8')>LIMIT)return deny();
 let value;try{value=JSON.parse(raw)}catch{return deny()}
 if(canonical(value)!==raw)return deny();return value;
};
function boundedInput(x){
 if(!record(x))return false;
 const bounds={topic:90,audience:120,problem:700,solution:900,offer:600};
 const good=(v,max)=>typeof v==='string'&&v.length<=max&&![...v].some(c=>{
  const code=c.charCodeAt(0);return c==='<'||c==='>'||code<32||(c.length===1&&code>=0xd800&&code<=0xdfff);
 });
 for(const [k,v] of Object.entries(x)){
  if(Object.hasOwn(bounds,k)){if(!good(v,bounds[k])||(v!==''&&!v.trim()))return false}
  else if(k==='benefits'||k==='steps'){if(!Array.isArray(v)||v.length>5||(v.length!==0&&v.length<(k==='benefits'?3:2))||!v.every(w=>good(w,180)&&w.trim()))return false}
  else if(k==='pageGoal'){if(typeof v!=='string'||!['lead','booking','waitlist'].includes(v))return false}
  else if(k==='businessType'){if(typeof v!=='string'||!['b2b','b2c'].includes(v))return false}
  else return false;
 }
 return Buffer.byteLength(canonical(x),'utf8')<=12000;
}
function requestAt(raw,at){
 const q=readRaw(raw);
 if(!exact(q,REQUEST)||q.version!==3||!SCOPE.every(k=>match(q[k],UUID))||q.requestId!==q.approvalId||
  [q.requestId,q.tenantId,q.orderId].includes(q.linkId)||!pos(q.issuedAt)||q.issuedAt>at||at-q.issuedAt>WINDOW||!boundedInput(q.input))return deny();
 return q;
}
function replyFor(raw,q,requestRaw){
 const r=readRaw(raw);
 if(!exact(r,['version','requestId','issuedAt','requestHash','result'])||r.version!==3||r.requestId!==q.requestId||
  r.issuedAt!==q.issuedAt||r.requestHash!==hash(requestRaw)||!exact(r.result,['kind','provenance','productionReady','externalActions','jobCreated'])||
  r.result.kind!=='linked_scope_review'||r.result.productionReady!==false||r.result.externalActions!==false||r.result.jobCreated!==false)return deny();
 const p=r.result.provenance;
 if(!exact(p,PROOF)||p.linkId!==q.linkId||p.coreProjectRef!==CORE_PROJECT||
  !match(p.missionId,MISSION)||p.missionId.length<8||p.missionId.length>40||
  !match(p.conversationId,UUID)||!match(p.planTurnId,UUID)||p.conversationId===p.planTurnId||!pos(p.planSeq)||
  !Number.isSafeInteger(p.stepIndex)||p.stepIndex<0||p.stepIndex>11||!match(p.planHash,HASH)||
  p.protocolInputHash!==hash(canonical(q.input))||!match(p.grantEvidenceHash,HASH)||!match(p.grantQualifiedCommit,COMMIT)||
  !pos(p.sourceExpiresAt)||p.releaseProof!==null)return deny();
 return Object.freeze({...p});
}
// The readers receive only authenticated server-selected lookup keys, NOT
// the signed reply, input, or expected proof. They must independently establish
// the current Customer principal/session/grant and pre-existing Core linkage.
// AUTH includes private user/session IDs + expiry to detect silent changes;
// no such identity data may enter the public result.
function trustedProof(q,a,l,at){
 const inputHash=hash(canonical(q.input));
 if(!SCOPE.every(k=>a[k]===q[k]&&l[k]===q[k])||
  a.scopeKind!=='customer'||a.originalOwner!==true||a.sessionCurrent!==true||
  !match(a.userId,UUID)||!match(a.sessionId,UUID)||!pos(a.sessionExpiresAt)||a.sessionExpiresAt<=at||
  l.tenantKind!=='customer'||l.missionCurrent!==true||l.stepCurrent!==true||
  a.approvedInputHash!==inputHash||l.approvedInputHash!==inputHash||
  !match(a.principalLinkHash,HASH)||l.principalLinkHash!==a.principalLinkHash||
  !match(a.grantEvidenceHash,HASH)||l.grantEvidenceHash!==a.grantEvidenceHash||
  !match(a.qualifiedCommit,COMMIT)||l.qualifiedCommit!==a.qualifiedCommit||
  !pos(a.expiresAt)||a.expiresAt>a.sessionExpiresAt||!pos(l.expiresAt)||
  !pos(a.grantCheckedAt)||!pos(a.grantExpiresAt)||!pos(l.plannedAt)||
  l.plannedAt>=q.issuedAt||q.issuedAt-l.plannedAt>2*DAY||
  a.expiresAt-at>600000||l.expiresAt-at>600000||a.grantCheckedAt>at||a.grantCheckedAt<=at-DAY||
  a.grantExpiresAt>a.grantCheckedAt+DAY||l.releaseProof!==null||
  !match(l.missionId,MISSION)||l.missionId.length<8||l.missionId.length>40||
  !match(l.conversationId,UUID)||!match(l.planTurnId,UUID)||l.conversationId===l.planTurnId||!pos(l.planSeq)||
  !Number.isSafeInteger(l.stepIndex)||l.stepIndex<0||l.stepIndex>11||!match(l.planHash,HASH))return deny();
 const expiration=Math.min(a.expiresAt,a.grantExpiresAt,a.grantCheckedAt+DAY,l.expiresAt);
 if(expiration<=at)return deny();
 return Object.freeze({linkId:q.linkId,coreProjectRef:CORE_PROJECT,missionId:l.missionId,conversationId:l.conversationId,planTurnId:l.planTurnId,planSeq:l.planSeq,stepIndex:l.stepIndex,planHash:l.planHash,
  protocolInputHash:inputHash,grantEvidenceHash:a.grantEvidenceHash,grantQualifiedCommit:a.qualifiedCommit,sourceExpiresAt:expiration,releaseProof:null});
}
// One-use local registry is bounded and fail-closed, NOT durable replay across
// hosts/restarts. A valid signed exchange consumes the local reservation before
// any async reader. No retry after uncertain trusted reads or stale state.
export function makeLinkedV3ReplyReview(options={}){
 return makeReview(options,false);
}
// Independent durable consumer path: no in-memory fallback or V2 receipt.
// reserveCommitted is a trusted server-only autocommit port; it must return
// the exact hash-only reservation after its durable commit. Never use a
// transaction-bound query callback whose success can later be rolled back.
export function makeDurableLinkedV3ReplyReview(options={}){
 return makeReview(options,true);
}
const RESERVATION=['requestKey','linkKey','requestHash','responseHash','authorityDigest','linkDigest','issuedAt','sourceExpiresAt'];
function makeReview({enabled=false,secret='',now,readCustomerAuthority,readCoreLink,reserveCommitted}={},durable){
 const available=enabled===true&&match(secret,HEX)&&[now,readCustomerAuthority,readCoreLink].every(f=>typeof f==='function')&&(!durable||typeof reserveCommitted==='function');
 const local=durable?null:{requests:new Set(),links:new Set()};
 return Object.freeze({available,async verify(args){
  try{
   if(!available||!exact(args,['requestRaw','requestSignature','responseRaw','signature']))return deny();
   const {requestRaw,requestSignature,responseRaw,signature}=args;
   let at=now();if(!pos(at))return deny();
   const q=requestAt(requestRaw,at);
   const p=replyFor(responseRaw,q,requestRaw);
   if(!validSig(secret,'request',requestRaw,requestSignature)||!validSig(secret,'response',responseRaw,signature)||p.sourceExpiresAt<=at)return deny();
   const tick=()=>{const t=now();if(!pos(t)||t<at||t-q.issuedAt>WINDOW||t>=p.sourceExpiresAt)return deny();at=t;return t};
   tick();
   if(local){
    if(local.requests.has(q.requestId)||local.links.has(q.linkId)||local.requests.size>=CAPACITY)return deny();
    local.requests.add(q.requestId);local.links.add(q.linkId);
   }
   const scope=Object.freeze(Object.fromEntries(SCOPE.map(k=>[k,q[k]])));
   const read=async()=>{
    const a=snapshot(await readCustomerAuthority(scope),AUTH);tick();
    const l=snapshot(await readCoreLink(scope),LINK);tick();
    const proof=trustedProof(q,a,l,at);
    return {authorityDigest:hash(canonical(a)),linkDigest:hash(canonical(l)),proof};
   };
   const first=await read();
   if(durable){
    if(canonical(first.proof)!==canonical(p))return deny();
    tick();
    const reservation=Object.freeze({requestKey:hash('mos-v3-consumer-request\n'+q.requestId),linkKey:hash('mos-v3-consumer-link\n'+q.linkId),
     requestHash:hash(requestRaw),responseHash:hash(responseRaw),authorityDigest:first.authorityDigest,linkDigest:first.linkDigest,
     issuedAt:q.issuedAt,sourceExpiresAt:p.sourceExpiresAt});
    // Reserve BEFORE the second independent read; after an uncertain commit,
    // a duplicate or any later error no success or local fallback is allowed.
    const committed=snapshot(await reserveCommitted(reservation),RESERVATION);
    if(!RESERVATION.every(k=>committed[k]===reservation[k]))return deny();
    tick();
   }
   const second=await read();
   if(first.authorityDigest!==second.authorityDigest||first.linkDigest!==second.linkDigest||
    canonical(first.proof)!==canonical(second.proof)||canonical(second.proof)!==canonical(p))return deny();
   tick();
   return Object.freeze({kind:'linked_scope_review',provenance:p,productionReady:false,externalActions:false,jobCreated:false});
  }catch{return deny()}
 }});
}
