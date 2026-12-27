// V108 server-only immutable product registry; no Shopify action.
import {createHash} from 'node:crypto';
import {buildShopHandoff} from '../visitor-ai/customer-product-handoff.mjs';
import {makeWorkerAuthenticator} from './worker-auth.mjs';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const valid=v=>typeof v==='string'&&uuid.test(v);
const sha=x=>createHash('sha256').update(x).digest('hex');
const reply=(status,body)=>({status,body});
const denied=()=>reply(403,{error:'Produktregister-Zugang nicht bestätigt.'});
const authJoin=" from public.customer_memberships m join lateral customer_private.runtime_session_identity(m.user_id,$3::uuid) s on true where m.tenant_id=$1 and m.user_id=$2 and s.id=$3 and m.active and m.role='owner' and (s.not_after is null or s.not_after>statement_timestamp()) and s.email_confirmed_at is not null and s.is_anonymous=false and s.deleted_at is null and (s.banned_until is null or s.banned_until<=statement_timestamp()) and to_timestamp($4::double precision/1000)>statement_timestamp()";
const eligible="exists(select 1"+authJoin+")";
const identityFilter="p.tenant_id=$1 and p.product_id=$5 and p.version=$6 and p.channel=$7";
export function makeProductRegistry({env={},query,upstream=fetch,now=Date.now,authenticate=makeWorkerAuthenticator({env:{...env,CUSTOMER_WORKER_LOCAL_ENABLED:env.CUSTOMER_PRODUCT_REGISTRY_ENABLED},upstream,now})}={}){
 const available=env.CUSTOMER_PRODUCT_REGISTRY_ENABLED==='true'&&env.CUSTOMER_PRODUCT_REGISTRY_STORAGE_VERIFIED==='true'&&typeof query==='function';
 async function handle(header,request,mode){
  if(!available)return reply(503,{error:'Produktregister nicht freigeschaltet.'});
  if(!request||typeof request!=='object'||Array.isArray(request)||Object.keys(request).length!==2||!valid(request.tenantId)||request.template!=='rampencontrol-de-tr'||!['reserve','status'].includes(mode))return reply(400,{error:'Ungültige Produktanfrage.'});
  try{
   const i=await authenticate(header);
   if(!i||!valid(i.userId)||!valid(i.sessionId)||!Number.isSafeInteger(i.expiresAt)||i.expiresAt<=now())return denied();
   const kit=buildShopHandoff({template:request.template}),h=kit.handoff,archive=Buffer.from(kit.archiveBase64,'base64');
   if(archive.length!==h.bytes||sha(archive)!==h.archiveSha256)throw Error('archive');
   const p=[request.tenantId,i.userId,i.sessionId,i.expiresAt,h.productId,h.version,h.channel];
   const auth=await query('select 1'+authJoin,p.slice(0,4));if(auth.rows.length!==1)return denied();
   let created=false;
   if(mode==='reserve'){
    const w=await query("insert into customer_private.product_packages(tenant_id,product_id,version,channel,idempotency_key,archive_sha256,manifest_sha256,archive,created_by) select $1,$5,$6,$7,$8,$9,$10,$11,$2 where "+eligible+" on conflict do nothing returning tenant_id",[...p,h.idempotencyKey,h.archiveSha256,h.manifestSha256,archive]);
    if(w.rows.length>1||w.rows.length===1&&w.rows[0].tenant_id!==request.tenantId)throw Error('write');
    created=w.rows.length===1;
   }
   const rows=await query('select p.tenant_id,p.product_id,p.version,p.channel,p.idempotency_key,p.archive_sha256,p.manifest_sha256,p.archive,p.created_at from customer_private.product_packages p where '+identityFilter+' and '+eligible,p);
   // Distinguish an empty register from lost permission. No automatic retry.
   if(rows.rows.length===0){
    const confirm=await query('select 1'+authJoin,p.slice(0,4));if(confirm.rows.length!==1)return denied();
    return mode==='status'?reply(200,{tenantId:request.tenantId,package:null}):reply(409,{error:'Speicherung nicht bestätigt. Status abrufen.'});
   }
   if(rows.rows.length!==1)throw Error('duplicate');
   const r=rows.rows[0];
   if(r.tenant_id!==request.tenantId||r.product_id!==h.productId||r.version!==h.version||r.channel!==h.channel||r.idempotency_key!==h.idempotencyKey||r.archive_sha256!==h.archiveSha256||r.manifest_sha256!==h.manifestSha256||!Buffer.isBuffer(r.archive)||r.archive.length!==h.bytes||sha(r.archive)!==h.archiveSha256||!r.archive.equals(archive))return reply(409,{error:'Versionskonflikt. Bestehende Datei wird nicht überschrieben.'});
   const stamp=new Date(r.created_at);if(!Number.isFinite(stamp.getTime())||stamp.getTime()>now()+5000)throw Error('timestamp');
   return reply(200,{tenantId:request.tenantId,package:{...h,registryStatus:'stored_verified',storedAt:stamp.toISOString(),created,archiveBase64:r.archive.toString('base64')}});
  }catch{return reply(503,{error:'Produktregister nicht bestätigt. Status abrufen; keine automatische Wiederholung.'})}
 }
 return {available,reserve:(h,r)=>handle(h,r,'reserve'),status:(h,r)=>handle(h,r,'status')};
}
