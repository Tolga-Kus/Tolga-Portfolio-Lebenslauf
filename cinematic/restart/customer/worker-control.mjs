// V87 server-only reference worker. Do not copy to public/ or expose as an HTTP action.
// Receipts and repository adapter must be supplied by a trusted, authenticated backend.
// Only local deterministic planning is enabled; no provider, private gateway or external action.
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const profiles=Object.freeze({
 logistics:'Materialfluss, Mengenabweichungen, Bestandsprüfung',
 office:'Eingang, Zuordnung, Antwortentwurf',
 sales:'Bedarf, Leistung, Kalkulation',
 commerce:'Sortiment, Deckungsbeitrag, Retouren',
 coding:'Anforderungen, Architektur, Tests',
 automation:'Auslöser, Übergaben, Fehlerfälle',
 marketing:'Zielgruppe, Kanal, Messgrößen',
 quality:'Prüfkriterien, Nachweise, Abnahme'
});
const validId=v=>typeof v==='string'&&uuid.test(v);
const time=v=>Number.isSafeInteger(v)&&v>=0;
const textOk=(s,n)=>typeof s==='string'&&s.trim().length>0&&s.length<=n&&!s.includes('\x00');
const deny=()=>{throw Error('Auftragsübergang nicht zulässig.')};
const append=(row,patch,event,now)=>({...row,...patch,version:row.version+1,events:[...row.events,{event,at:now}]});
export function createExecution(order,receipt,now){
 if(!time(now)||!order||!receipt||![order.id,order.tenant_id,order.created_by,receipt.id,receipt.userId,receipt.sessionId].every(validId))deny();
 if(order.status!=='draft'||!Object.hasOwn(profiles,order.domain)||!textOk(order.goal,1500))deny();
 if(receipt.approved!==true||receipt.tenantId!==order.tenant_id||receipt.orderId!==order.id||receipt.domain!==order.domain||receipt.goal!==order.goal||receipt.mode!=='local_plan'||!['owner','member'].includes(receipt.role)||receipt.role!=='owner'&&receipt.userId!==order.created_by||!time(receipt.expiresAt)||receipt.expiresAt<=now||receipt.expiresAt-now>600000)deny();
 return {id:receipt.id,tenantId:order.tenant_id,orderId:order.id,requester:receipt.userId,sessionId:receipt.sessionId,domain:order.domain,goal:order.goal,mode:'local_plan',approvalExpires:receipt.expiresAt,status:'queued',version:0,lease:null,result:null,events:[{event:'queued',at:now}]};
}
export function transition(row,command,now){
 if(!row||!command||!time(now)||command.expectedVersion!==row.version||command.tenantId!==row.tenantId||!time(row.events.at(-1)?.at)||now<row.events.at(-1).at)deny();
 const live=()=>now<row.approvalExpires;
 const owns=()=>row.lease&&row.lease.token===command.token&&now<row.lease.until&&live();
 switch(command.type){
  case 'claim':
   if(row.status!=='queued'||!live()||!validId(command.token))deny();
   return append(row,{status:'claimed',lease:{token:command.token,until:Math.min(now+60000,row.approvalExpires)}},'claimed',now);
  case 'start':
   if(row.status!=='claimed'||!owns())deny();
   return append(row,{status:'running'},'started',now);
  case 'complete':
   if(row.status!=='running'||!owns()||!textOk(command.result,8000))deny();
   return append(row,{status:'review_pending',result:command.result,lease:null},'result_ready',now);
  case 'fail':
   if(!['claimed','running'].includes(row.status)||!owns()||!['authorization_revoked','local_error'].includes(command.reason))deny();
   return append(row,{status:'failed',lease:null,failure:command.reason},'failed:'+command.reason,now);
  case 'expire':
   if(row.status==='queued'&&!live())return append(row,{status:'cancelled',lease:null},'approval_expired',now);
   if(!['claimed','running'].includes(row.status)||!row.lease||now<row.lease.until)deny();
   // An interrupted running execution is never automatically repeated.
   return append(row,{status:row.status==='running'?'uncertain':'cancelled',lease:null},'lease_expired',now);
  case 'cancel':
   if(!['queued','claimed'].includes(row.status))deny();
   return append(row,{status:'cancelled',lease:null},'cancelled',now);
  default:deny();
 }
}
export function localBrief(row){
 if(row.mode!=='local_plan'||!Object.hasOwn(profiles,row.domain)||!textOk(row.goal,1500))deny();
 return ['MASCHINE OS – regelbasierter Beratungsentwurf','Ziel: '+row.goal,'Fachbereich: '+profiles[row.domain],
  '1. Ausgangsprozess und anonymisierte Beispiele dokumentieren.',
  '2. Datenqualität, Verantwortlichkeiten und Schnittstellen prüfen.',
  '3. Abgegrenzten Testablauf, Fehlerfälle und messbare Abnahmekriterien festlegen.',
  '4. Ergebnisse fachlich prüfen und Freigabe dokumentieren.',
  'Keine externe Ausführung, kein Modellaufruf, keine bestätigte Einsparung.'].join('\n');
}
// Required repository contract: get(id), compareAndSwap(id,expectedVersion,next).
// CAS must be atomic, tenant-bound and persist row plus journal in the same transaction.
// authorize(row) must check current identity/session, membership, order, scope and receipt revocation.
// No credential is stored in this row. No automatic retry of any failed/uncertain execution.
export async function runLocalExecution({id,tenantId,token,repository,authorize,now}){
 let row=await repository.get(id);
 if(!row||row.tenantId!==tenantId||row.status!=='queued')return {status:'not_claimed'};
 const apply=async(type,extra={})=>{
  const next=transition(row,{type,tenantId,expectedVersion:row.version,token,...extra},now());
  if(await repository.compareAndSwap(row.id,row.version,next)!==true)return false;
  row=next;return true;
 };
 if(await authorize(row)!==true)return {status:'not_authorized'};
 if(!await apply('claim'))return {status:'not_claimed'};
 if(await authorize(row)!==true){if(!await apply('fail',{reason:'authorization_revoked'}))return {status:'unconfirmed'};return {status:row.status}}
 if(!await apply('start'))return {status:'unconfirmed'};
 let result;
 try{result=localBrief(row)}catch{if(!await apply('fail',{reason:'local_error'}))return {status:'unconfirmed'};return {status:row.status}}
 if(await authorize(row)!==true){if(!await apply('fail',{reason:'authorization_revoked'}))return {status:'unconfirmed'};return {status:row.status}}
 if(!await apply('complete',{result}))return {status:'unconfirmed'};
 return {status:row.status,id:row.id};
}
