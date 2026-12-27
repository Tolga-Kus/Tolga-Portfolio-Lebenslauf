// Disposable SQL-port adapter. queryCommitted must be a dedicated pg operation
// returning only after COMMIT (autocommit or explicit awaited commit); never
// an uncommitted transaction callback or retry wrapper. No network setup.
const FIELDS=['requestKey','linkKey','requestHash','responseHash','authorityDigest','linkDigest','issuedAt','sourceExpiresAt'];
const columns=['request_key','link_key','request_hash','response_hash','authority_digest','link_digest','issued_ms','source_expires_ms'];
const SQL='select * from customer_private.ci_v3_consumer_reserve($1::text,$2::text,$3::text,$4::text,$5::text,$6::text,$7::bigint,$8::bigint)';
const exact=(x,keys)=>!!x&&Object.getPrototypeOf(x)===Object.prototype&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return !!d&&d.enumerable&&Object.hasOwn(d,'value')});
const hash=v=>typeof v==='string'&&/^sha256:[a-f0-9]{64}$/.test(v);
const pos=v=>Number.isSafeInteger(v)&&v>0;
const time=v=>typeof v==='string'&&/^[1-9][0-9]*$/.test(v)?Number(v):v;
export function makeDisposableConsumerReservation({enabled=false,queryCommitted}={}){
 return async function reserveCommitted(scope){
  if(enabled!==true||typeof queryCommitted!=='function'||!exact(scope,FIELDS)||!FIELDS.slice(0,6).every(k=>hash(scope[k]))||
   !pos(scope.issuedAt)||!pos(scope.sourceExpiresAt)||scope.sourceExpiresAt<=scope.issuedAt)return null;
  try{
   const expected=Object.freeze({...scope});
   const result=await queryCommitted(SQL,FIELDS.map(k=>expected[k]));
   if(result?.rows?.length!==1||!exact(result.rows[0],columns))return null;
   const row=result.rows[0],proof=Object.fromEntries(FIELDS.map((k,i)=>[k,i<6?row[columns[i]]:time(row[columns[i]])]));
   return FIELDS.every(k=>proof[k]===expected[k])?Object.freeze(proof):null;
  }catch{return null}
 };
}
