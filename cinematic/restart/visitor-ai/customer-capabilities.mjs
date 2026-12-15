// V91: server-only; no operator credentials, no external side effects. Snapshot is not a live execution claim.
import {buildProductKit} from './customer-product-factory.mjs';
import {buildShopHandoff} from './customer-product-handoff.mjs';
const NATIVE=[
  {
    "id": "tiktok.post_draft.generate",
    "risk": "draft_only",
    "customerExecution": "not_connected"
  },
  {
    "id": "jarvis.landing_page_draft.request",
    "risk": "draft_only",
    "customerExecution": "not_connected"
  },
  {
    "id": "instagram.post_draft.generate",
    "risk": "draft_only",
    "customerExecution": "not_connected"
  },
  {
    "id": "youtube.post_draft.generate",
    "risk": "draft_only",
    "customerExecution": "not_connected"
  },
  {
    "id": "product.offer_draft.generate",
    "risk": "draft_only",
    "customerExecution": "not_connected"
  },
  {
    "id": "budget.plan.save",
    "risk": "draft_only",
    "customerExecution": "not_connected"
  },
  {
    "id": "outreach.draft.generate",
    "risk": "draft_only",
    "customerExecution": "not_connected"
  },
  {
    "id": "voice.job_draft.generate",
    "risk": "draft_only",
    "customerExecution": "not_connected"
  },
  {
    "id": "video.job_draft.generate",
    "risk": "draft_only",
    "customerExecution": "not_connected"
  },
  {
    "id": "image.job_draft.generate",
    "risk": "draft_only",
    "customerExecution": "not_connected"
  },
  {
    "id": "funnel.draft.generate",
    "risk": "draft_only",
    "customerExecution": "not_connected"
  },
  {
    "id": "landing_page.draft.generate",
    "risk": "draft_only",
    "customerExecution": "not_connected"
  },
  {
    "id": "automation.workflow_draft.generate",
    "risk": "draft_only",
    "customerExecution": "not_connected"
  },
  {
    "id": "jarvis.web_research",
    "risk": "safe_readonly",
    "customerExecution": "not_connected"
  },
  {
    "id": "calendar.upcoming.read",
    "risk": "safe_readonly",
    "customerExecution": "not_connected"
  },
  {
    "id": "email.inbox.read",
    "risk": "safe_readonly",
    "customerExecution": "not_connected"
  },
  {
    "id": "drive.files.read",
    "risk": "safe_readonly",
    "customerExecution": "not_connected"
  },
  {
    "id": "shop.counts.read",
    "risk": "safe_readonly",
    "customerExecution": "not_connected"
  },
  {
    "id": "tiktok.stats.read",
    "risk": "safe_readonly",
    "customerExecution": "not_connected"
  },
  {
    "id": "slack.channels.read",
    "risk": "safe_readonly",
    "customerExecution": "not_connected"
  },
  {
    "id": "automation.registry.read",
    "risk": "safe_readonly",
    "customerExecution": "not_connected"
  },
  {
    "id": "automation.make.read",
    "risk": "safe_readonly",
    "customerExecution": "not_connected"
  },
  {
    "id": "github.repo.read",
    "risk": "safe_readonly",
    "customerExecution": "not_connected"
  },
  {
    "id": "email.inbox.important",
    "risk": "safe_readonly",
    "customerExecution": "not_connected"
  },
  {
    "id": "email.message.read",
    "risk": "safe_readonly",
    "customerExecution": "not_connected"
  },
  {
    "id": "email.reply.draft",
    "risk": "draft_only",
    "customerExecution": "not_connected"
  }
];
export function calculate(id,input){
 const bad=()=>{throw new Error("Ungültige Eingaben")};
 if(!input||typeof input!=="object"||Array.isArray(input))bad();
 const schema={"logistics.ramp.analysis":["planned","arrival","start","end"],"commerce.margin.analysis":["netRevenueCents","variableCostCents","fixedCostCents","units"],"automation.roi.analysis":["minutesSaved","runsPerMonth","hourlyCents","monthlyCostCents","setupCents"]};
 const keys=Object.hasOwn(schema,id)?schema[id]:null;
 if(!keys||Object.keys(input).length!==keys.length||keys.some(k=>!Object.hasOwn(input,k)||!Number.isSafeInteger(input[k])||input[k]<0||input[k]>1000000000))bad();
 const x=input;
 if(id==="logistics.ramp.analysis"){
  if([x.planned,x.arrival,x.start,x.end].some(n=>n>10080)||x.arrival>x.start||x.start>x.end)bad();
  return {delayMinutes:x.arrival-x.planned,waitMinutes:x.start-x.arrival,handlingMinutes:x.end-x.start};
 }
 if(id==="commerce.margin.analysis"){
  if(x.units>100000||x.netRevenueCents>100000000||x.variableCostCents>100000000)bad();
  const revenue=x.netRevenueCents*x.units,variable=x.variableCostCents*x.units,contribution=revenue-variable;
  return {revenueCents:revenue,variableCostCents:variable,contributionCents:contribution,resultBeforeTaxCents:contribution-x.fixedCostCents};
 }
 if(id==="automation.roi.analysis"){
  if(x.minutesSaved>1440||x.runsPerMonth>100000||x.hourlyCents>1000000)bad();
  const value=Math.round(x.minutesSaved*x.runsPerMonth*x.hourlyCents/60);
  const net=value-x.monthlyCostCents;
  return {minutesSavedPerMonth:x.minutesSaved*x.runsPerMonth,estimatedTimeValueCents:value,estimatedNetValueCents:net,paybackMonths:net>0?Math.round(x.setupCents/net*100)/100:null};
 }
 bad();
}
export async function handleCapabilityRequest({readAccount,header,body,mode,shopRead=null,nativeDraftAvailable=false,resolveNativeCapability=null}){
 const result=(status,body)=>({status,body});
 const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
 if(!body||typeof body!=="object"||Array.isArray(body)||!uuid.test(body.tenantId||""))return result(400,{error:"Ungültige Anfrage"});
 const permitted=mode==="catalog"?["tenantId"]:mode==="run"?["tenantId","id","input"]:null;
 if(!permitted||Object.keys(body).some(k=>!permitted.includes(k)))return result(400,{error:"Ungültige Anfrage"});
 let account;try{account=await readAccount(header)}catch{return result(503,{error:"Identität nicht bestätigt"})}
 if(account?.status!==200)return result(account?.status===401?401:403,{error:"Identität nicht bestätigt"});
 if(!Array.isArray(account.body?.memberships)||!account.body.memberships.some(m=>m.tenantId===body.tenantId&&["owner","member"].includes(m.role)))return result(403,{error:"Unternehmenszugang nicht bestätigt"});
 const roles=account.body.memberships.filter(m=>m.tenantId===body.tenantId&&["owner","member"].includes(m.role));
 const role=roles.length===1?roles[0].role:null;
 const shopStatus=shopRead?.status(body.tenantId,role)||"not_connected";
 if(mode==="catalog"){
  let nativeDraftStatus="not_connected";
  if(role&&nativeDraftAvailable===true&&typeof resolveNativeCapability==="function"){
   nativeDraftStatus="native_grant_required";
   try{const c=await resolveNativeCapability(body.tenantId,"landing_page.draft.generate");if(c?.tenantId===body.tenantId&&c.capabilityId==="landing_page.draft.generate"&&c.tenantScoped===true&&c.evidenceFresh===true&&c.availability==="verfügbar"&&c.riskClass==="draft_only")nativeDraftStatus="native_order_pilot";}catch{/* no grant confirmed */}
  }
  return result(200,{tenantId:body.tenantId,source:"operator_registry_snapshot",checkedOn:"2026-12-15",nativeCapabilities:NATIVE.map(c=>c.id==="shop.counts.read"?{...c,customerExecution:shopStatus}:c.id==="landing_page.draft.generate"?{...c,customerExecution:nativeDraftStatus}:c),localTools:["logistics.ramp.analysis","commerce.margin.analysis","automation.roi.analysis"],customerShopRead:shopStatus,nativeDraftChannel:{capabilityId:"landing_page.draft.generate",status:nativeDraftStatus,orderRequired:true,externalExecution:false},localProductTemplates:[{id:"rampencontrol-de-tr",version:"1.0",publicationVerified:false,shopHandoff:true}],externalExecution:false});
 }
 if(body.id==="product.handoff.generate"){
  if(!role)return result(403,{error:"Unternehmenszugang nicht bestätigt"});
  try{return result(200,{tenantId:body.tenantId,id:body.id,mode:"deterministic_local",externalExecution:false,output:buildShopHandoff(body.input)})}catch{return result(400,{error:"Lieferpaket oder Qualitätsprüfung nicht bestätigt"})}
 }
 if(body.id==="product.kit.generate"){
  if(!role)return result(403,{error:"Unternehmenszugang nicht bestätigt"});
  try{return result(200,{tenantId:body.tenantId,id:body.id,mode:"deterministic_local",externalExecution:false,output:buildProductKit(body.input)})}catch{return result(400,{error:"Produktvorlage oder Qualitätsprüfung nicht bestätigt"})}
 }
 if(body.id==="shop.counts.read"||body.id==="shop.catalog.read"){
  if(shopStatus!=="configured_unverified")return result(403,{error:"Shop-Lesezugriff nicht freigeschaltet."});
  return shopRead.run({tenantId:body.tenantId,role,input:body.input,mode:body.id==="shop.catalog.read"?"catalog":"counts"});
 }
 try{return result(200,{tenantId:body.tenantId,id:body.id,mode:"deterministic_local",externalExecution:false,output:calculate(body.id,body.input)})}catch{return result(400,{error:"Unbekanntes Werkzeug oder ungültige Eingaben"})}
}
