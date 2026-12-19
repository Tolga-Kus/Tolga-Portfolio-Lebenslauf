// V92: server-only contract for a future tenant-scoped MASCHINE OS gateway.
// The existing owner/operator MCP is NOT the transport for this module.
// This module cannot call a provider, send, publish, spend, or impersonate an owner.
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const validId=v=>typeof v==='string'&&uuid.test(v);
const textOk=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!v.includes('\x00');
const allowedDrafts=new Set(['landing_page.draft.generate','funnel.draft.generate','automation.workflow_draft.generate','product.offer_draft.generate','outreach.draft.generate','instagram.post_draft.generate','tiktok.post_draft.generate','youtube.post_draft.generate','image.job_draft.generate','video.job_draft.generate','voice.job_draft.generate']);
const deny=()=>{throw Error('Jarvis-Übergabe nicht bestätigt.')};
export function buildJarvisHandoff({order,approval,capability,now}){
 // Only trusted, verified backend objects. Never accept these from browser JSON.
 if(!order||!approval||!capability||!Number.isSafeInteger(now)||![order.id,order.tenantId,approval.id,approval.userId].every(validId))deny();
 if(order.tenantId!==approval.tenantId||order.id!==approval.orderId||order.goal!==approval.goal||order.capabilityId!==approval.capabilityId||order.capabilityId!==capability.capabilityId||approval.approved!==true||!Number.isSafeInteger(approval.expiresAt)||approval.expiresAt<=now||approval.expiresAt-now>600000||!textOk(order.goal,1500))deny();
 if(capability.tenantId!==order.tenantId||capability.tenantScoped!==true||capability.availability!=='verfügbar'||capability.evidenceFresh!==true||capability.riskClass!=='draft_only'||!allowedDrafts.has(capability.capabilityId)||order.mode!=='draft_only'||approval.mode!=='draft_only')deny();
 // No effect capability is supported in this release. No raw tools/URLs/tokens.
 return {version:1,tenantId:order.tenantId,orderId:order.id,approvalId:approval.id,idempotencyKey:approval.id,capabilityId:order.capabilityId,mode:'draft_only',goal:order.goal,expiresAt:approval.expiresAt};
}
export function newBridgeState(handoff){
 if(!handoff||handoff.version!==1||!validId(handoff.tenantId)||!validId(handoff.orderId)||!validId(handoff.approvalId)||!allowedDrafts.has(handoff.capabilityId)||handoff.mode!=='draft_only')deny();
 return {tenantId:handoff.tenantId,orderId:handoff.orderId,approvalId:handoff.approvalId,capabilityId:handoff.capabilityId,remoteId:null,status:'awaiting_ack',seq:0,messages:[],artifacts:[]};
}
// Caller must authenticate remote origin and persist with atomic CAS before showing events.
export function applyJarvisEvent(state,event){
 if(!state||!event||Object.keys(event).some(k=>!['version','tenantId','orderId','approvalId','remoteId','seq','kind','text','artifactId','questionId'].includes(k))||event.version!==1||event.tenantId!==state.tenantId||event.orderId!==state.orderId||event.approvalId!==state.approvalId||!validId(event.remoteId)||state.remoteId&&state.remoteId!==event.remoteId||event.seq!==state.seq+1||!Number.isInteger(event.seq)||event.seq>100||!textOk(event.text,8000)||['draft_ready','failed'].includes(state.status))deny();
 const next={...state,remoteId:event.remoteId,seq:event.seq,messages:[...state.messages,{kind:event.kind,text:event.text}],artifacts:[...state.artifacts]};
 if(event.kind!=='artifact'&&event.artifactId!==undefined||event.kind!=='question'&&event.questionId!==undefined)deny();
 switch(event.kind){
  case 'ack':if(state.status!=='awaiting_ack')deny();next.status='accepted';break;
  case 'progress':if(!['accepted','working'].includes(state.status))deny();next.status='working';break;
  case 'question':if(!['accepted','working'].includes(state.status)||!validId(event.questionId))deny();next.status='needs_input';next.questionId=event.questionId;break;
  case 'artifact':if(!['accepted','working'].includes(state.status)||!validId(event.artifactId)||next.artifacts.some(x=>x.id===event.artifactId))deny();next.status='working';next.artifacts.push({id:event.artifactId,description:event.text});break;
  case 'draft_ready':if(state.status!=='working'||!state.artifacts.length)deny();next.status='draft_ready';break;
  case 'failed':if(!['accepted','working','needs_input','awaiting_ack'].includes(state.status))deny();next.status='failed';break;
  default:deny();
 }
 return next;
}
export function buildJarvisReply(state,answer){
 if(state?.status!=='needs_input'||!validId(state.remoteId)||!validId(state.questionId)||!textOk(answer,2000))deny();
 return {version:1,tenantId:state.tenantId,orderId:state.orderId,approvalId:state.approvalId,remoteId:state.remoteId,questionId:state.questionId,answer:answer.trim()};
}
// Only after a trusted gateway acknowledges this exact reply may the backend
// commit the transition, using CAS on the current seq and questionId.
export function acknowledgeJarvisReply(state,reply,ack){
 if(state?.status!=='needs_input'||!ack||!reply||!textOk(reply.answer,2000))deny();
 for(const key of ['tenantId','orderId','approvalId','remoteId','questionId'])if(reply[key]!==state[key]||ack[key]!==state[key])deny();
 if(reply.version!==1||ack.version!==1||ack.accepted!==true||ack.seq!==state.seq+1||ack.seq>100)deny();
 const next={...state,status:'working',seq:ack.seq,messages:[...state.messages,{kind:'customer_reply',text:reply.answer}]};delete next.questionId;return next;
}
