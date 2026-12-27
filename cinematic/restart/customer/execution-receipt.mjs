// V93: strict customer-safe projection of existing durable local execution snapshots.
import {createHash} from 'node:crypto';
const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const PATTERNS={
  "queued": [
    "queued"
  ],
  "claimed": [
    "queued|claimed"
  ],
  "running": [
    "queued|claimed|started"
  ],
  "review_pending": [
    "queued|claimed|started|result_ready"
  ],
  "failed": [
    "queued|claimed|failed:authorization_revoked",
    "queued|claimed|failed:local_error",
    "queued|claimed|started|failed:authorization_revoked",
    "queued|claimed|started|failed:local_error"
  ],
  "cancelled": [
    "queued|approval_expired",
    "queued|cancelled",
    "queued|claimed|cancelled",
    "queued|claimed|lease_expired"
  ],
  "uncertain": [
    "queued|claimed|started|lease_expired"
  ]
};
function projectExecutionReceipt(s,{tenantId,orderId,now,digest}){
 const valid=v=>typeof v==="string"&&UUID.test(v);
 const time=v=>Number.isSafeInteger(v)&&v>=0;
 const deny=()=>{throw Error("Ausführungsnachweis ungültig.")};
 if(!s||!valid(tenantId)||!valid(orderId)||s.tenantId!==tenantId||s.orderId!==orderId||!valid(s.id)||s.mode!=="local_plan"||!Object.hasOwn(PATTERNS,s.status)||!Number.isInteger(s.version)||s.version<0||s.version>3||!Array.isArray(s.events)||s.events.length!==s.version+1||!time(now)||!time(s.approvalExpires))deny();
 let previous=-1;
 const events=s.events.map(e=>{if(!e||typeof e.event!=="string"||!time(e.at)||e.at<previous||e.at>now)deny();previous=e.at;return {event:e.event,at:e.at}});
 if(!PATTERNS[s.status].includes(events.map(e=>e.event).join("|"))||s.approvalExpires<=events[0].at||s.approvalExpires-events[0].at>600000)deny();
 if(s.status==="claimed"||s.status==="running"){if(!s.lease||!valid(s.lease.token)||!time(s.lease.until)||s.lease.until>s.approvalExpires||s.lease.until<=events[1].at||s.lease.until-events[1].at>60000||events.at(-1).at>=s.lease.until)deny()}
 else if(s.lease!==null)deny();
 const result=s.status==="review_pending"?s.result:null;
 if(s.status==="review_pending"&&(typeof result!=="string"||!result.trim()||result.length>8000||result.includes("\x00")||events.at(-1).at>=s.approvalExpires))deny();
 if(s.status!=="review_pending"&&s.result!==null)deny();
 const sha256=result===null?null:digest(result);
 if(result!==null&&(typeof sha256!=="string"||!/^[a-f0-9]{64}$/.test(sha256)))deny();
 const recoveryRequired=s.status==="queued"?now>=s.approvalExpires:["claimed","running"].includes(s.status)?now>=s.lease.until:false;
 return {id:s.id,status:s.status,result,receipt:{version:s.version,mode:"local_plan",externalExecution:false,modelInvocation:false,createdAt:events[0].at,updatedAt:events.at(-1).at,events,resultSha256:sha256,recoveryRequired}};
}
export function executionReceipt(snapshot,{tenantId,orderId,now=Date.now()}){return projectExecutionReceipt(snapshot,{tenantId,orderId,now,digest:text=>createHash('sha256').update(text,'utf8').digest('hex')})}
