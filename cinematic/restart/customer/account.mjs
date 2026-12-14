import {makeWorkspaceClient,attachWorkspace} from './workspace.mjs';
import {makeFilesClient,attachFiles} from './files.mjs';
import {attachOffice} from './office.mjs';
import {makeCommsClient,attachComms} from './comms.mjs';
import {attachJarvis} from './jarvis.mjs';
import {attachModelChat} from './model-chat.mjs';
import {attachCoordinator} from './coordinator.mjs';
import {makeAgentQueueClient,makeWorkerClient,attachAgentQueue} from './agent-queue.mjs';
import {makeNativeUiClient} from './native-jarvis-ui.mjs';
const GATEWAY='https://maschine-os-jarvis-api.onrender.com';
const customerProject='https://nflwfylmyhyxsdozkkwy.supabase.co';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export function validateConfig(c){
 return c?.available===true && c.url===customerProject &&
  typeof c.key==='string' && /^sb_publishable_[A-Za-z0-9_-]{10,200}$/.test(c.key);
}

// Never navigate to an email URL. Only exchange its proof at the pinned Auth endpoint.
export function verificationBody(email,input){
 const value=typeof input==='string'?input.trim():'';
 if(/^\d{6,10}$/.test(value))return {email,token:value,type:'email'};
 const invalid=()=>new Error('Bitte den Code oder den vollständigen Anmeldelink aus der E-Mail einfügen.');
 if(value.length>2400 || !value.startsWith(customerProject+'/auth/v1/verify?') || /[\s#\\]/.test(value))throw invalid();
 const params=new URL(value).searchParams;
 if(params.getAll('type').length!==1 || params.getAll('token').length!==1 ||
    !['magiclink','email','signup'].includes(params.get('type')) ||
    !/^[A-Za-z0-9_-]{32,160}$/.test(params.get('token')||'') ||
    [...params.keys()].some(k=>!['type','token','redirect_to'].includes(k)))throw invalid();
 return {token_hash:params.get('token'),type:'email'};
}
export function makeClient(config,transport=fetch){
 if(!validateConfig(config))throw Error('Kundenanmeldung noch nicht verfügbar.');
 const request=async(url,options={})=>{
  const r=await transport(url,{...options,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
  if(r.status===429)throw Error(url.endsWith('/otp')?'Versandlimit erreicht. Bitte nutzen Sie Ihre letzte E-Mail oder versuchen Sie es später erneut.':'Zu viele Versuche. Bitte warten Sie vor der nächsten Anmeldung.');
  if(!r.ok)throw Error('Anfrage fehlgeschlagen. Bitte prüfen Sie Ihre Angaben und versuchen Sie es später erneut.');
  return r;
 };
 const provider=(path,data,token)=>request(customerProject+'/auth/v1/'+path,{
  method:'POST',keepalive:path==='logout?scope=local',headers:{apikey:config.key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
  body:JSON.stringify(data)
 });
 const logout=token=>provider('logout?scope=local',{},token);
 return {
  send:email=>provider('otp',{email,create_user:false}),
  async verify(email,input){
   const result=await (await provider('verify',verificationBody(email,input))).json();
   const token=result?.access_token, user=result?.user;
   if(typeof token!=='string'||!token)throw Error('Ungültige Sitzung.');
   if(!uuid.test(user?.id||'') || user.is_anonymous!==false || !user.email_confirmed_at ||
      typeof user.email!=='string' || user.email.toLowerCase()!==email.trim().toLowerCase() ||
      !Number.isFinite(result.expires_in) || result.expires_in<=0){
    await logout(token).catch(()=>{});
    throw Error('Die Anmeldung konnte diesem Konto nicht zugeordnet werden.');
   }
   return {token,userId:user.id,expires:Math.min(result.expires_in,3600)};
  },
  async me(token,expectedId){
   const result=await(await request(GATEWAY+'/account/me',{headers:{Authorization:'Bearer '+token}})).json();
   const rows=result?.memberships;
   if(!uuid.test(expectedId||'')||result?.userId!==expectedId||!Array.isArray(rows)||!rows.length||rows.length>100||
      rows.some(m=>!uuid.test(m?.tenantId||'')||!['owner','member'].includes(m.role))||
      new Set(rows.map(m=>m.tenantId)).size!==rows.length)throw Error('Kein Unternehmenszugang.');
   return rows;
  },
  logout
 };
}
if(typeof document!=='undefined'){
 const $=id=>document.getElementById(id);
 let modelEnabled=false,nativeJarvisClient=null,workerClient=null,agentQueueClient=null,commsClient=null,filesClient=null,workspaceClient=null,client=null,session=null,email='',timer=null,busy=false,generation=0;
 const status=message=>{$('status').textContent=message};
 const update=()=>{for(const id of ['send','confirm','reset','check','existing'])$(id).disabled=busy||!client;$('logout').disabled=!client||!session;$('tenant').disabled=busy;};
 const clear=()=>{generation++;agentQueue.clear();coordinator.clear();modelChat.clear();jarvis.clear();comms.clear();files.clear();workspace.clear();session=null;office.clear();document.querySelector('main').classList.remove('customer-active');email='';clearTimeout(timer);$('email').value='';$('code').value='';$('tenant').replaceChildren();$('login').hidden=false;$('dashboard').hidden=true;$('verify').hidden=true;$('request').hidden=false;update()};
 const lock=async(fn)=>{if(busy||!client)return;busy=true;update();try{await fn()}catch(e){status(e.message||'Anmeldung derzeit nicht möglich.')}finally{busy=false;update()}};
 const load=async()=>{nativeJarvisClient=null;workerClient=null;agentQueueClient=null;$('retry').hidden=true;status('Verfügbarkeit wird geprüft …');try{const r=await fetch(GATEWAY+'/account/config',{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(55000)});if(!r.ok)throw Error();const config=await r.json();client=makeClient(config);modelEnabled=config.model===true;if(config.workspace===true)workspaceClient=makeWorkspaceClient(config);if(config.files===true)filesClient=makeFilesClient(config);if(config.comms===true)commsClient=makeCommsClient(config);if(config.agentQueue===true)agentQueueClient=makeAgentQueueClient(config);if(config.agentQueue===true&&config.localWorker===true)workerClient=makeWorkerClient(config);if(config.agentQueue===true&&config.nativeJarvis===true)nativeJarvisClient=makeNativeUiClient(config);status('Bereit für bereits eingeladene Unternehmen.')}catch{$('retry').hidden=false;status('Kundenanmeldung noch nicht freigeschaltet. Die öffentliche Demo bleibt verfügbar.')}update()};
 const workspace=attachWorkspace({getSession:()=>session,getTenant:()=>$('tenant').value,getClient:()=>workspaceClient,lock});
 const files=attachFiles({getSession:()=>session,getTenant:()=>$('tenant').value,getClient:()=>filesClient,lock});
 const comms=attachComms({getSession:()=>session,getTenant:()=>$('tenant').value,getClient:()=>commsClient,lock});
 const jarvis=attachJarvis({getSession:()=>session,getTenant:()=>$('tenant').value,getClients:()=>({workspace:workspaceClient,files:filesClient,comms:commsClient}),lock});
 const modelChat=attachModelChat({getSession:()=>session,getTenant:()=>$('tenant').value,isEnabled:()=>modelEnabled,lock});
 const coordinator=attachCoordinator({getSession:()=>session,getTenant:()=>$('tenant').value,isEnabled:()=>modelEnabled,getFilesClient:()=>filesClient,lock});
 const agentQueue=attachAgentQueue({getSession:()=>session,getTenant:()=>$('tenant').value,getClient:()=>agentQueueClient,getWorkerClient:()=>workerClient,getNativeClient:()=>nativeJarvisClient,isModelEnabled:()=>modelEnabled,lock});
 const office=attachOffice({getSession:()=>session,getCapabilities:()=>({workspace:!!workspaceClient,files:!!filesClient,comms:!!commsClient,jarvis:true})});
 $('tenant').addEventListener('change',()=>{agentQueue.show();coordinator.show();modelChat.show();jarvis.clear();workspace.show();files.show();comms.show()});
 const show=memberships=>{
  jarvis.clear();
  $('tenant').replaceChildren();
  for(const [index,m] of memberships.entries()){const o=document.createElement('option');o.value=m.tenantId;o.textContent='Unternehmenszugang '+(index+1)+' · '+(m.role==='owner'?'Inhaber':'Mitglied');$('tenant').append(o)}
  $('login').hidden=true;$('dashboard').hidden=false;status('Unternehmensmitgliedschaft erfolgreich geprüft.');workspace.show();files.show();comms.show();document.querySelector('main').classList.add('customer-active');office.show();modelChat.show();coordinator.show();agentQueue.show();
 };
 const openVerification=()=>{
  $('request').hidden=true;$('verify').hidden=false;$('code').value='';$('code').focus();
  status('Verwenden Sie nur die E-Mail, die Sie selbst angefordert haben.');
 };
 $('retry').addEventListener('click',load);
 $('existing').addEventListener('click',()=>{
  if(!client||busy||!$('request').reportValidity())return;
  email=$('email').value.trim();openVerification();
 });
 $('request').addEventListener('submit',e=>{
  e.preventDefault();
  lock(async()=>{
   const ticket=generation;
   email=$('email').value.trim();
   status('Anmeldung wird angefordert …');
   await client.send(email);
   if(ticket===generation)openVerification();
  });
 });
 $('verify').addEventListener('submit',e=>{
  e.preventDefault();
  lock(async()=>{
   const ticket=generation;
   const input=$('code').value.trim();
   $('code').value='';
   verificationBody(email,input);
   let candidate=null;
   try{
    status('Zugang wird geprüft …');
    candidate=await client.verify(email,input);
    const deadline=Date.now()+candidate.expires*1000;
    if(ticket!==generation)throw Error();
    const rows=await client.me(candidate.token,candidate.userId);
    if(ticket!==generation||Date.now()>=deadline)throw Error();
    session=candidate;
    timer=setTimeout(()=>{clear();status('Sitzung abgelaufen. Bitte erneut anmelden.')},Math.max(0,deadline-Date.now()));
    show(rows);
   }catch{
    if(candidate)await client.logout(candidate.token).catch(()=>{});
    if(ticket!==generation)return;
    if(candidate)clear();
    status(candidate?'Unternehmenszugang nicht bestätigt. Bitte wenden Sie sich an die Administration.':'Anmeldung fehlgeschlagen. Prüfen Sie Ihre E-Mail und die Gültigkeit des Codes oder Links.');
   }
  });
 });
 $('reset').addEventListener('click',()=>{clear();status('Geben Sie Ihre freigeschaltete E-Mail ein.')});
 $('check').addEventListener('click',()=>lock(async()=>{
  const active=session;
  if(!active)return;
  try{
   const rows=await client.me(active.token,active.userId);
   if(session===active)show(rows);
  }catch{
   if(session!==active)return;
   clear();status('Unternehmenszugang nicht mehr bestätigt. Bitte erneut anmelden.');
   await client.logout(active.token).catch(()=>{});
  }
 }));
 $('logout').addEventListener('click',async()=>{const token=session?.token;if(!token)return;clear();const ticket=generation;try{await client.logout(token);if(ticket===generation)status('Abgemeldet.')}catch{if(ticket===generation)status('Lokale Sitzung beendet. Serverabmeldung nicht bestätigt.')}});
 window.addEventListener('pagehide',()=>{
  const token=session?.token;
  clear();
  if(token)void client.logout(token).catch(()=>{});
 });
 window.addEventListener('pageshow',event=>{
  if(event.persisted&&!session)status('Bitte melden Sie sich erneut an.');
 });
 load();
}
