// V74.3: separately gated customer model pilot. No owner access, tools or automatic document transfer.
import {agentProfile} from './customer-agents.mjs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function modelConfig(env){
 const tenants=String(env.CUSTOMER_MODEL_TENANTS||'').split(',').map(s=>s.trim()).filter(Boolean);
 const cap=Number(env.CUSTOMER_MODEL_REQUEST_CAP||10);
 if(env.CUSTOMER_MODEL_ENABLED!=='true'||env.CUSTOMER_MODEL_BUDGET_CONFIRMED!=='true'||env.CUSTOMER_MODEL_DATA_TERMS_CONFIRMED!=='true'||typeof env.CUSTOMER_MODEL_KEY!=='string'||!env.CUSTOMER_MODEL_KEY||env.CUSTOMER_MODEL_KEY===env.JARVIS_PROVIDER_KEY||!/^gpt-[A-Za-z0-9._-]{1,80}$/.test(env.CUSTOMER_MODEL_NAME||'')||!tenants.length||tenants.length>100||tenants.some(t=>!uuid.test(t))||!Number.isInteger(cap)||cap<1||cap>30)return null;
 return {tenants:new Set(tenants),cap,key:env.CUSTOMER_MODEL_KEY,model:env.CUSTOMER_MODEL_NAME};
}
export function normalizeModelRequest(body){
 if(!body||Object.keys(body).some(k=>!['tenantId','question','approved','agent'].includes(k))||body.approved!==true||!uuid.test(body.tenantId||'')||typeof body.question!=='string'||!body.question.trim()||body.question.length>2000||body.question.includes('\x00'))throw Error('Ungültige Modellanfrage.');
 const agent=body.agent===undefined?'general':body.agent;
 agentProfile(agent);
 return {tenantId:body.tenantId,question:body.question.trim(),agent};
}
export function makeCustomerModel({env=process.env,upstream=fetch,readAccount,now=()=>Date.now()}){
 const cfg=modelConfig(env);
 let used=0,active=false,last=null;
 const result=(status,error)=>({status,body:{error}});
 return {
  available:!!cfg,
  async ask(header,body){
   if(!cfg)return result(503,'Kunden-KI noch nicht freigeschaltet.');
   let request;try{request=normalizeModelRequest(body)}catch{return result(400,'Ungültige Anfrage oder fehlende Bestätigung.')}
   if(!cfg.tenants.has(request.tenantId))return result(403,'Kunden-KI nicht für dieses Unternehmen freigeschaltet.');
   const identity=await readAccount(header);
   if(identity.status!==200)return result(identity.status,'Unternehmenszugang nicht bestätigt.');
   if(!identity.body.memberships.some(m=>m.tenantId===request.tenantId))return result(403,'Unternehmenszugang nicht bestätigt.');
   const at=now();
   if(used>=cfg.cap||active||last!==null&&at-last<3000)return result(429,'Testkontingent oder Wartezeit erreicht.');
   used++;active=true;last=at;
   try{
    const response=await upstream('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+cfg.key,'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(25000),body:JSON.stringify({model:cfg.model,store:false,instructions:'Du bist Jarvis, ein beratender Assistent für Unternehmen. Du hast keinen Zugriff auf Unternehmensdaten, Dateien, private Betreiberkonten, Web oder Werkzeuge. Beantworte nur anhand der expliziten Benutzereingabe und allgemeinem Wissen. Erfinde keine Unternehmensfakten, Quellen oder ausgeführten Aktionen. Kennzeichne Annahmen und Entwürfe. Antworte in der Sprache der Anfrage. Fachprofil: '+agentProfile(request.agent),input:request.question,max_output_tokens:600})});
    if(!response.ok)return result(response.status===429?429:502,'Modellanbieter derzeit nicht verfügbar.');
    const data=await response.json();
    const text=(Array.isArray(data.output)?data.output:[]).filter(o=>o.type==='message').flatMap(o=>Array.isArray(o.content)?o.content:[]).filter(c=>c.type==='output_text'&&typeof c.text==='string').map(c=>c.text).join('\n').trim().slice(0,6000);
    if(!text)return result(502,'Keine Modellantwort erhalten.');
    return {status:200,body:{text,mode:'advice_only'}};
   }catch{return result(502,'Modellanbieter derzeit nicht verfügbar.')}finally{active=false}
  }
 };
}
