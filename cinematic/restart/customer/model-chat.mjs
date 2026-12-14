// V74.3: explicit question-only model transfer. No local context is attached.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function askModel({token,tenant,question,approved,agent='general',transport=fetch}){
 if(approved!==true||typeof token!=='string'||!token||!uuid.test(tenant||'')||typeof question!=='string'||!question.trim()||question.length>2000||question.includes('\x00'))throw Error('Bitte Anfrage und Übertragung bestätigen.');
 if(!['general','logistics','office','sales','commerce','coding','automation','marketing','quality'].includes(agent))throw Error('Unbekanntes Agentenprofil.');
 const r=await transport('https://maschine-os-jarvis-api.onrender.com/account/ask',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({tenantId:tenant,question:question.trim(),approved:true,...(agent==='general'?{}:{agent})}),cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(35000)});
 if(!r.ok)throw Error(r.status===429?'Testkontingent erreicht.':r.status===403?'Modellzugang für dieses Unternehmen nicht freigeschaltet.':'Modell derzeit nicht verfügbar.');
 const body=await r.json();if(body.mode!=='advice_only'||typeof body.text!=='string'||!body.text.trim()||body.text.length>6000)throw Error('Keine gültige Modellantwort.');
 return body.text;
}
export function attachModelChat({getSession,getTenant,isEnabled,lock}){
 const $=id=>document.getElementById(id);
 let epoch=0;
 const clear=()=>{epoch++;$('ai-form').reset();$('ai-output').textContent='';$('ai-status').textContent='';$('ai-panel').hidden=true};
 const show=()=>{clear();$('ai-panel').hidden=!getSession()||!isEnabled()};
 $('ai-form').addEventListener('submit',e=>{e.preventDefault();lock(async()=>{
  const session=getSession(),tenant=getTenant(),ticket=++epoch;
  if(!session||!isEnabled())return clear();
  const question=$('ai-question').value,approved=$('ai-consent').checked,agent=$('ai-agent').value;
  const current=()=>epoch===ticket&&getSession()===session&&getTenant()===tenant;
  $('ai-output').textContent='';$('ai-status').textContent='Modellantwort wird angefragt …';$('ai-submit').disabled=true;$('ai-consent').checked=false;
  try{const answer=await askModel({token:session.token,tenant,question,approved,agent});if(!current())return;$('ai-output').textContent=answer;$('ai-status').textContent='KI-Entwurf. Keine Aktion ausgeführt.'}
  catch(e){if(current())$('ai-status').textContent=e.message||'Anfrage fehlgeschlagen.'}
  finally{$('ai-submit').disabled=false}
 })});
 return {clear,show};
}
