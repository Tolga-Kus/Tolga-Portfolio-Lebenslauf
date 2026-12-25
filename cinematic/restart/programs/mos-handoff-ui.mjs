// Shared "An Maschine OS übergeben" panel. Builds + verifies the draft-only
// envelope locally and offers it as a JSON artifact. No fetch, no send.
import {buildHandoffRequest,verifyHandoffRequest,canonicalJson,handoffStatus,newRequestId,PROGRAM_CAPABILITIES} from './mos-handoff.mjs';
const make=(tag,props={},parent=null)=>{const e=Object.assign(document.createElement(tag),props);if(parent)parent.append(e);return e;};
function download(name,text){const u=URL.createObjectURL(new Blob([text],{type:'application/json'}));const a=make('a',{href:u,download:name});a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}

/** Existing validated envelope must still match the program's current draft data, not just its hash. */
export function handoffMatchesCurrent(request,collect){
 if(!request||typeof collect!=='function')return false;
 try{
  const fresh=collect();
  return typeof fresh?.goal==='string'&&fresh.goal.trim()===request.goal&&canonicalJson(fresh.input)===canonicalJson(request.input);
 }catch{return false;}
}

// collect() must return {goal, input} from the program's current validated state,
// or throw with a user-facing message (e.g. "Noch keine Daten").
export function mountHandoff({program,collect,container=document.querySelector('main')||document.body}){
 if(!Object.hasOwn(PROGRAM_CAPABILITIES,program)||typeof collect!=='function')throw Error('Übergabe nicht konfiguriert.');
 const section=make('section',{className:'mos-handoff',id:'mos-handoff'},container);
 section.setAttribute('aria-labelledby','mos-handoff-title');
 make('h2',{id:'mos-handoff-title',textContent:'An Maschine OS übergeben'},section);
 make('p',{className:'note',textContent:'Erstellt aus den aktuellen Programmdaten eine geprüfte Entwurfsanfrage ('+PROGRAM_CAPABILITIES[program]+'). Nur Entwurf, keine externe Wirkung: nichts wird gesendet, veröffentlicht oder ausgeführt.'},section);
 const send=make('button',{type:'button',id:'mos-handoff-build',textContent:'An Maschine OS übergeben'},section);
 const save=make('button',{type:'button',id:'mos-handoff-download',textContent:'Anfrage als JSON sichern',disabled:true},section);
 const out=make('output',{id:'mos-handoff-status'},section);
 out.setAttribute('role','status');out.setAttribute('aria-live','polite');
 let last=null;
 const stale=()=>{
  last=null;save.disabled=true;section.dataset.state='stale';
  out.textContent='Programmdaten geändert oder nicht mehr gültig. Bitte die Entwurfsanfrage neu vorbereiten.';
 };
 // Program listeners run first; compare the actual validated state, not unrelated field changes.
 const checkChange=event=>{
  if(section.contains(event.target))return;
  queueMicrotask(()=>{if(last&&!handoffMatchesCurrent(last,collect))stale();});
 };
 for(const event of ['input','change','click','submit','reset'])container.addEventListener(event,checkChange);

 send.addEventListener('click',async()=>{
  send.disabled=true;save.disabled=true;last=null;out.textContent='Anfrage wird lokal geprüft …';
  try{
   const {goal,input}=collect();
   const request=await buildHandoffRequest({program,goal,input,now:Date.now(),requestId:newRequestId()});
   await verifyHandoffRequest(JSON.parse(JSON.stringify(request)));
   if(!handoffMatchesCurrent(request,collect)){stale();return;}
   const s=handoffStatus();
   last=request;save.disabled=false;
   out.textContent=s.label+'\n'+s.detail+'\nAnfrage '+request.requestId.slice(0,8)+' · '+request.integrity.slice(0,19)+'…';
   section.dataset.state=s.state;
  }catch(e){out.textContent='Nicht übergeben: '+(e instanceof Error?e.message:'unbekannter Fehler');section.dataset.state='error';}
  finally{send.disabled=false;}
 });
 save.addEventListener('click',()=>{
  if(!last)return;
  if(!handoffMatchesCurrent(last,collect)){stale();return;}
  download('maschine-os-'+program+'-'+last.requestId.slice(0,8)+'.json',JSON.stringify(last,null,2));
 });
 return section;
}
