import {safePath} from './knowledge.mjs';
import {normalizeTurns,contextTurns} from './memory.mjs';
// Explicit consent and bounded ephemeral history. No API credentials in browser.
const endpoint='https://maschine-os-jarvis-api.onrender.com';
export function mountCloud(root,base){
 const $=s=>root.querySelector(s),box=$('#cloud'),log=$('#cloud-log'),status=$('#cloud-status'),send=$('#cloud-send'),question=$('#cloud-question'),consent=$('#cloud-consent'),check=$('#cloud-check'),code=$('#cloud-beta');
 let available=false,busy=false,history=[],transcript=[],controller=null,revision=0;
 const controls=()=>{send.disabled=!available||!consent.checked||busy||code.value.length<32;check.disabled=busy||code.value.length<32};
 function msg(role,text){const d=document.createElement('div');d.className='bubble '+role;const b=document.createElement('b');b.textContent=role==='user'?'SIE':'JARVIS · ONLINE';const p=document.createElement('div');p.textContent=text;d.append(b,p);log.append(d);d.scrollIntoView({block:'nearest'});return d}
 check.onclick=async()=>{if(check.disabled)return;busy=true;available=false;controls();const id=++revision;status.textContent='Verfügbarkeit wird geprüft …';
 try{const res=await fetch(endpoint+'/beta-check',{method:'POST',headers:{'X-Jarvis-Beta':code.value},signal:AbortSignal.timeout(15000),cache:'no-store'});const v=await res.json();if(!res.ok)throw Error(v.error||'Beta nicht verfügbar');if(id!==revision)return;available=v.available===true;status.textContent=available?'Online-KI verfügbar. Bitte Datenübermittlung bestätigen.':'Online-KI noch nicht aktiviert oder Kontingent erschöpft. Lokale KI und Beratung bleiben verfügbar.'}catch{if(id===revision)status.textContent='Online-Beta nicht erreichbar oder Zugang nicht gültig. Nutzen Sie die lokale KI.'}finally{if(id===revision){busy=false;controls()}}};
 consent.onchange=controls;code.oninput=()=>{available=false;controls();status.textContent='Beta-Zugang erneut prüfen.'};
 $('#cloud-form').onsubmit=async e=>{e.preventDefault();const text=question.value.trim();if(!text||!available||!consent.checked||busy)return;
 question.value='';msg('user',text);const result=msg('assistant','Antwort wird erstellt …');const body=result.lastChild;busy=true;controls();controller=new AbortController();const timeout=setTimeout(()=>controller?.abort(),30000),id=++revision;
 const messages=[...history,{role:'user',content:text}].slice(-5);
 try{const res=await fetch(endpoint+'/chat',{method:'POST',headers:{'Content-Type':'application/json','X-Jarvis-Beta':code.value},signal:controller.signal,body:JSON.stringify({messages})});const v=await res.json();if(id!==revision)return;
 if(!res.ok||typeof v.text!=='string'){if([401,429,503].includes(res.status))available=false;throw Error(typeof v.error==='string'?v.error:'Keine Antwort erhalten.')}
 body.textContent=v.text;transcript=normalizeTurns([...transcript,{role:'user',content:text},{role:'assistant',content:v.text}]);history=[...messages,{role:'assistant',content:v.text.slice(0,1000)}].slice(-4);
 for(const source of Array.isArray(v.sources)?v.sources:[]){if(typeof source.title!=='string'||!safePath(source.path))continue;const a=document.createElement('a');a.textContent=source.title+' ↗';a.href=new URL(source.path.slice(1),base).href;const p=document.createElement('p');p.append(a);result.append(p)}
 root.dispatchEvent(new CustomEvent('mos-answer',{detail:{mode:'cloud',text:v.text}}));status.textContent='Online-Antwort erhalten.';
 }catch(err){if(id===revision){body.textContent='Keine KI-Antwort.';status.textContent=err.name==='AbortError'?'Anfrage abgebrochen.':String(err.message).slice(0,160)}}finally{clearTimeout(timeout);if(id===revision){controller=null;busy=false;controls()}}};
 function clear(){root.dispatchEvent(new CustomEvent('mos-chat-reset',{detail:{mode:'cloud'}}));revision++;controller?.abort();controller=null;busy=false;history=[];transcript=[];consent.checked=false;code.value='';available=false;log.replaceChildren();question.value='';status.textContent=available?'Neuer Chat.':'Verfügbarkeit prüfen.';controls()}
 $('#cloud-reset').onclick=clear;
 controls();box.dataset.ready='true';return {snapshot:()=>transcript.slice(),clear,restore(turns){clear();transcript=normalizeTurns(turns);history=contextTurns(transcript);for(const t of transcript)msg(t.role,t.content);status.textContent='Verlauf geöffnet. Zustimmung vor erneutem Online-Senden erforderlich.'}};
}
