import {makeWorkspaceClient,attachWorkspace} from './workspace.mjs';
import {makeFilesClient,attachFiles} from './files.mjs';
import {attachOffice} from './office.mjs';
import {makeCommsClient,attachComms} from './comms.mjs';
import {attachJarvis} from './jarvis.mjs';
import {attachModelChat} from './model-chat.mjs';
import {attachCoordinator} from './coordinator.mjs';
const GATEWAY='https://maschine-os-jarvis-api.onrender.com';
export function validateConfig(c){
 return c?.available===true&&typeof c.url==='string'&&/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(c.url)&&c.url!=='https://auhccyenplvtcxxjicjg.supabase.co'&&typeof c.key==='string'&&/^sb_publishable_[A-Za-z0-9_-]{10,200}$/.test(c.key);
}
export function makeClient(config,transport=fetch){
 if(!validateConfig(config))throw Error('Kundenanmeldung noch nicht verfügbar.');
 const request=async(url,options={})=>{
  const r=await transport(url,{...options,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('Anfrage fehlgeschlagen. Bitte prüfen Sie Ihre Angaben und versuchen Sie es später erneut.');
  return r;
 };
 const provider=(path,data,token)=>request(config.url+'/auth/v1/'+path,{method:'POST',headers:{apikey:config.key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(data?{body:JSON.stringify(data)}:{})});
 return {
  send:email=>provider('otp',{email,create_user:false}),
  async verify(email,token){const result=await (await provider('verify',{email,token,type:'email'})).json();if(typeof result.access_token!=='string'||!Number.isFinite(result.expires_in)||result.expires_in<=0)throw Error('Ungültige Sitzung.');return {token:result.access_token,expires:Math.min(result.expires_in,3600)}},
  async me(token){const result=await(await request(GATEWAY+'/account/me',{headers:{Authorization:'Bearer '+token}})).json();if(!Array.isArray(result.memberships)||!result.memberships.length)throw Error('Kein Unternehmenszugang.');return result.memberships},
  logout:token=>provider('logout?scope=local',null,token)
 };
}
if(typeof document!=='undefined'){
 const $=id=>document.getElementById(id);
 let modelEnabled=false,commsClient=null,filesClient=null,workspaceClient=null,client=null,session=null,email='',timer=null,busy=false,generation=0;
 const status=message=>{$('status').textContent=message};
 const update=()=>{for(const id of ['send','confirm','reset','check'])$(id).disabled=busy||!client;$('logout').disabled=!client||!session;$('tenant').disabled=busy;};
 const clear=()=>{generation++;coordinator.clear();modelChat.clear();jarvis.clear();comms.clear();files.clear();workspace.clear();session=null;office.clear();document.querySelector('main').classList.remove('customer-active');email='';clearTimeout(timer);$('email').value='';$('code').value='';$('tenant').replaceChildren();$('login').hidden=false;$('dashboard').hidden=true;$('verify').hidden=true;$('request').hidden=false;update()};
 const lock=async(fn)=>{if(busy||!client)return;busy=true;update();try{await fn()}catch(e){status(e.message||'Anmeldung derzeit nicht möglich.')}finally{busy=false;update()}};
 const load=async()=>{try{const r=await fetch(GATEWAY+'/account/config',{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error();const config=await r.json();client=makeClient(config);modelEnabled=config.model===true;if(config.workspace===true)workspaceClient=makeWorkspaceClient(config);if(config.files===true)filesClient=makeFilesClient(config);if(config.comms===true)commsClient=makeCommsClient(config);status('Bereit für bereits eingeladene Unternehmen.')}catch{status('Kundenanmeldung noch nicht freigeschaltet. Die öffentliche Demo bleibt verfügbar.')}update()};
 const workspace=attachWorkspace({getSession:()=>session,getTenant:()=>$('tenant').value,getClient:()=>workspaceClient,lock});
 const files=attachFiles({getSession:()=>session,getTenant:()=>$('tenant').value,getClient:()=>filesClient,lock});
 const comms=attachComms({getSession:()=>session,getTenant:()=>$('tenant').value,getClient:()=>commsClient,lock});
 const jarvis=attachJarvis({getSession:()=>session,getTenant:()=>$('tenant').value,getClients:()=>({workspace:workspaceClient,files:filesClient,comms:commsClient}),lock});
 const modelChat=attachModelChat({getSession:()=>session,getTenant:()=>$('tenant').value,isEnabled:()=>modelEnabled,lock});
 const coordinator=attachCoordinator({getSession:()=>session,getTenant:()=>$('tenant').value,isEnabled:()=>modelEnabled,lock});
 const office=attachOffice({getSession:()=>session,getCapabilities:()=>({workspace:!!workspaceClient,files:!!filesClient,comms:!!commsClient,jarvis:true})});
 $('tenant').addEventListener('change',()=>{coordinator.show();modelChat.show();jarvis.clear();workspace.show();files.show();comms.show()});
 const show=memberships=>{
  jarvis.clear();
  $('tenant').replaceChildren();
  for(const [index,m] of memberships.entries()){const o=document.createElement('option');o.value=m.tenantId;o.textContent='Unternehmenszugang '+(index+1)+' · '+(m.role==='owner'?'Inhaber':'Mitglied');$('tenant').append(o)}
  $('login').hidden=true;$('dashboard').hidden=false;status('Unternehmensmitgliedschaft erfolgreich geprüft.');workspace.show();files.show();comms.show();document.querySelector('main').classList.add('customer-active');office.show();modelChat.show();coordinator.show();
 };
 $('request').addEventListener('submit',e=>{e.preventDefault();lock(async()=>{const ticket=generation;email=$('email').value.trim();await client.send(email);if(ticket!==generation)return;$('request').hidden=true;$('verify').hidden=false;$('code').focus();status('Falls Ihre E-Mail freigeschaltet ist, erhalten Sie einen Anmeldecode.')})});
 $('verify').addEventListener('submit',e=>{e.preventDefault();lock(async()=>{const ticket=generation;let candidate=null;try{candidate=await client.verify(email,$('code').value.trim());const deadline=Date.now()+candidate.expires*1000;if(ticket!==generation)throw Error();$('code').value='';const rows=await client.me(candidate.token);if(ticket!==generation||Date.now()>=deadline)throw Error();session=candidate;timer=setTimeout(()=>{clear();status('Sitzung abgelaufen. Bitte erneut anmelden.')},Math.max(0,deadline-Date.now()));show(rows)}catch{if(candidate)try{await client.logout(candidate.token)}catch{}if(ticket!==generation)return;clear();status('Anmeldung nicht möglich. Bitte erneut versuchen oder Zugang anfragen.')}})});
 $('reset').addEventListener('click',()=>{clear();status('Geben Sie Ihre freigeschaltete E-Mail ein.')});
 $('check').addEventListener('click',()=>lock(async()=>{try{if(!session)throw Error();const token=session.token;const rows=await client.me(token);if(session?.token!==token)return;show(rows)}catch{clear();status('Unternehmenszugang nicht mehr bestätigt. Bitte erneut anmelden.')}}));
 $('logout').addEventListener('click',async()=>{const token=session?.token;if(!token)return;clear();const ticket=generation;try{await client.logout(token);if(ticket===generation)status('Abgemeldet.')}catch{if(ticket===generation)status('Lokale Sitzung beendet. Serverabmeldung nicht bestätigt.')}});
 window.addEventListener('pagehide',clear);
 load();
}
