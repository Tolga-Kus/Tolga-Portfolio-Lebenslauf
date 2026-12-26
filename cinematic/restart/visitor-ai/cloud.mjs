import {safePath} from './knowledge.mjs';
import {normalizeTurns,contextTurns} from './memory.mjs';
// Explicit consent and bounded ephemeral history. No API credentials in browser.
const endpoint='https://maschine-os-jarvis-api.onrender.com';
export function mountCloud(root,base){
 const $=s=>root.querySelector(s),box=$('#cloud'),log=$('#cloud-log'),status=$('#cloud-status'),send=$('#cloud-send'),question=$('#cloud-question'),consent=$('#cloud-consent'),check=$('#cloud-check'),code=$('#cloud-beta');
 let available=false,verifiedBeta=null,busy=false,history=[],transcript=[],controller=null,revision=0;
 const controls=()=>{send.disabled=!available||code.value!==verifiedBeta||!consent.checked||busy||code.value.length<32;check.disabled=busy||code.value.length<32};
 function msg(role,text){const d=document.createElement('div');d.className='bubble '+role;const b=document.createElement('b');b.textContent=role==='user'?'SIE':'JARVIS · ONLINE';const p=document.createElement('div');p.textContent=text;d.append(b,p);log.append(d);d.scrollIntoView({block:'nearest'});return d}
 check.onclick=async()=>{if(check.disabled)return;busy=true;available=false;verifiedBeta=null;controls();const id=++revision,request=new AbortController();controller=request;const timeout=setTimeout(()=>request.abort(),15000);const beta=code.value;status.textContent='Verfügbarkeit wird geprüft …';
 try{const res=await fetch(endpoint+'/beta-check',{method:'POST',headers:{'X-Jarvis-Beta':beta},signal:request.signal,cache:'no-store'});const v=await res.json();if(!res.ok)throw Error(v.error||'Beta nicht verfügbar');if(id!==revision||code.value!==beta)return;available=v.available===true;verifiedBeta=available?beta:null;status.textContent=available?'Online-KI verfügbar. Bitte Datenübermittlung bestätigen.':'Online-KI noch nicht aktiviert oder Kontingent erschöpft. Lokale KI und Beratung bleiben verfügbar.'}catch{if(id===revision)status.textContent='Online-Beta nicht erreichbar oder Zugang nicht gültig. Nutzen Sie die lokale KI.'}finally{clearTimeout(timeout);if(id===revision){controller=null;busy=false;controls()}}};
 consent.onchange=controls;
 code.oninput=()=>{resetSession(false);status.textContent='Beta-Zugang geändert. Verlauf und Zustimmung zurückgesetzt; erneut prüfen.'};
 $('#cloud-form').onsubmit=async e=>{e.preventDefault();const text=question.value.trim();if(!text||send.disabled||code.value!==verifiedBeta)return;
 question.value='';msg('user',text);const result=msg('assistant','Antwort wird erstellt …');const body=result.lastChild;busy=true;controls();const request=new AbortController(),beta=code.value;controller=request;const timeout=setTimeout(()=>request.abort(),30000),id=++revision;
 const messages=[...history,{role:'user',content:text}].slice(-5);
 try{const res=await fetch(endpoint+'/chat',{method:'POST',headers:{'Content-Type':'application/json','X-Jarvis-Beta':beta},signal:request.signal,body:JSON.stringify({messages})});const v=await res.json();if(id!==revision||code.value!==beta)return;
 if(!res.ok||typeof v.text!=='string'){if([401,429,503].includes(res.status))available=false;throw Error(typeof v.error==='string'?v.error:'Keine Antwort erhalten.')}
 body.textContent=v.text;transcript=normalizeTurns([...transcript,{role:'user',content:text},{role:'assistant',content:v.text}]);history=[...messages,{role:'assistant',content:v.text.slice(0,1000)}].slice(-4);
 for(const source of Array.isArray(v.sources)?v.sources:[]){if(typeof source.title!=='string'||!safePath(source.path))continue;const a=document.createElement('a');a.textContent=source.title+' ↗';a.href=new URL(source.path.slice(1),base).href;const p=document.createElement('p');p.append(a);result.append(p)}
 root.dispatchEvent(new CustomEvent('mos-answer',{detail:{mode:'cloud',text:v.text}}));status.textContent='Online-Antwort erhalten.';
 }catch(err){if(id===revision){body.textContent='Keine KI-Antwort.';status.textContent=err.name==='AbortError'?'Anfrage abgebrochen.':String(err.message).slice(0,160)}}finally{clearTimeout(timeout);if(id===revision){controller=null;busy=false;controls()}}};
 function resetSession(clearCode=true){root.dispatchEvent(new CustomEvent('mos-chat-reset',{detail:{mode:'cloud'}}));revision++;controller?.abort();controller=null;busy=false;history=[];transcript=[];consent.checked=false;if(clearCode)code.value='';available=false;verifiedBeta=null;log.replaceChildren();question.value='';status.textContent=available?'Neuer Chat.':'Verfügbarkeit prüfen.';controls()}
 function clear(){resetSession(true)}
 $('#cloud-reset').onclick=clear;
 controls();box.dataset.ready='true';return {snapshot:()=>transcript.slice(),clear,restore(turns){clear();transcript=normalizeTurns(turns);history=contextTurns(transcript);for(const t of transcript)msg(t.role,t.content);status.textContent='Verlauf lokal geöffnet. Ein neuer Beta-Zugang startet einen getrennten Online-Chat.'}};
}
