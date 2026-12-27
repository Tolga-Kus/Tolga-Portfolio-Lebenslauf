// V74.5: bounded, session-local advisory workflow. Each model call requires separate approval.
import {askModel} from './model-chat.mjs';
const definitions=Object.freeze({
 logistics:['Logistik','Analysiere den Materialfluss und die operativen Risiken.'],
 office:['Verwaltung','Entwirf den Verwaltungsprozess und die Kommunikationsschritte.'],
 sales:['Vertrieb','Analysiere Bedarf, Nutzen und Angebotsstruktur.'],
 commerce:['E-Commerce','Analysiere Shop-, Bestell- und Retourenprozesse.'],
 coding:['Softwareentwicklung','Skizziere Architektur, Implementierung und Testfälle.'],
 automation:['Automatisierung','Entwirf Prozesskette, Fehlerbehandlung und Freigaben.'],
 marketing:['Marketing','Entwirf Zielgruppen, Inhalte und Messgrößen.'],
 quality:['Qualitätssicherung','Erstelle unabhängige Prüfkriterien und Abnahmetests. Keine Behauptung einer geprüften Vorleistung.']
});
const routes=Object.freeze({logistics:['logistics','automation'],office:['office','automation'],sales:['sales','marketing'],commerce:['commerce','automation'],coding:['coding','automation'],automation:['automation','coding'],marketing:['marketing','sales'],quality:['quality']});
export function createPlan(goal,domain){
 if(typeof goal!=='string'||!goal.trim()||goal.trim().length>1500||goal.includes('\x00')||!Object.hasOwn(routes,domain))throw Error('Auftrag und Fachbereich prüfen.');
 const agents=[...new Set([...routes[domain],'quality'])];
 return {goal:goal.trim(),steps:agents.map((agent,index)=>({id:index+1,agent,label:definitions[agent][0],instruction:definitions[agent][1],state:'pending',output:''}))};
}
export function stepQuestion(plan,index){
 const step=plan.steps[index];
 if(!step||step.state!=='pending'||plan.steps.slice(0,index).some(s=>s.state!=='done'))throw Error('Vorherige Schritte zuerst abschließen.');
 return 'Beratungsauftrag (keine Ausführung): '+plan.goal+'\nTeilaufgabe: '+step.instruction;
}
export async function executeStep({plan,index,token,tenant,approved,isCurrent=()=>true,ask=askModel}){
 if(approved!==true||!isCurrent())throw Error('Einzelfreigabe erforderlich.');
 const question=stepQuestion(plan,index),step=plan.steps[index];
 step.state='running';
 try{
  const output=await ask({token,tenant,question,agent:step.agent,approved:true});
  if(!isCurrent()){step.state='pending';return false}
  if(typeof output!=='string'||!output.trim()||output.length>6000)throw Error('Ungültiger Entwurf.');
  step.output=output;step.state='done';return true;
 }catch(e){step.state='pending';throw e}
}
export function summarizePlan(plan){
 const done=plan.steps.filter(s=>s.state==='done').length;
 return ['Beratungsmappe: '+plan.goal,done+' von '+plan.steps.length+' Teilentwürfen abgeschlossen.',...plan.steps.map(s=>'\n'+s.id+'. '+s.label+' — '+(s.state==='done'?'Entwurf vorhanden':'Ausstehend')+(s.output?'\n'+s.output:'')),'\nZusammenstellung, keine fachübergreifende KI-Synthese. Qualitätsschritt erstellt unabhängige Kriterien, er prüft nicht automatisch frühere Antworten. Keine Geschäftsaktion ausgeführt.'].join('\n');
}

// V84: session-only customer queue, individually approved advisory calls, bounded attempts.
export const QUEUE_LIMIT=5,ATTEMPT_LIMIT=12;
export function enqueuePlan(queue,goal,domain,id){
 if(!Array.isArray(queue)||queue.length>=QUEUE_LIMIT)throw Error('Maximal fünf Sitzungsaufträge.');
 if(typeof id!=='string'||! /^[a-zA-Z0-9_-]{1,80}$/.test(id)||queue.some(x=>x.id===id))throw Error('Ungültige Auftrags-ID.');
 return [...queue,{id,domain,plan:createPlan(goal,domain),attempts:0,saved:false,saveUncertain:false}];
}
export function queueState(entry){
 const steps=entry.plan.steps;
 return steps.every(s=>s.state==='done')?'Entwürfe fertig':steps.some(s=>s.state==='running')?'In Bearbeitung':steps.some(s=>s.state==='done')?'Teilweise bearbeitet':'Wartet auf Freigabe';
}
export function reportFile(entry){
 if(entry.saved||entry.saveUncertain||!entry.plan.steps.every(s=>s.state==='done'))throw Error('Nur vollständige, noch nicht gespeicherte Beratungsentwürfe ablegen.');
 const body=summarizePlan(entry.plan);
 if(body.includes('\x00')||new TextEncoder().encode(body).length>32768)throw Error('Bericht überschreitet die Dateigrenze von 32 KiB.');
 return {name:'Jarvis-Beratung-'+entry.id+'.txt',body};
}
export function attachCoordinator({getSession,getTenant,isEnabled,lock,getFilesClient=()=>null}){
 const $=id=>document.getElementById(id),mk=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el};
 let queue=[],activeId=null,epoch=0,totalAttempts=0,pending=false;
 const box=mk('section');box.id='co-queue';const list=mk('ul'),usage=mk('p'),selection=mk('p'),save=mk('button','Beratungsmappe in Unternehmensdateien speichern'),discard=mk('button','Aktiven Sitzungsauftrag entfernen');
 save.type=discard.type='button';save.id='co-save-report';discard.id='co-discard';discard.className='secondary';
 box.append(mk('h4','Sitzungswarteschlange · bis zu fünf Aufträge'),mk('p','Keine Hintergrundausführung. Jeder Modellversuch benötigt eine Einzelfreigabe. Nicht gespeicherte Aufträge werden bei Abmeldung, Mandantenwechsel oder Neuladen verworfen.'),usage,list,selection,save,discard);$('co-form').after(box);
 const active=()=>queue.find(x=>x.id===activeId);
 function clear(){epoch++;queue=[];activeId=null;totalAttempts=0;pending=false;$('co-form').reset();$('co-consent').checked=false;$('co-steps').replaceChildren();$('co-output').textContent='';$('co-status').textContent='';list.replaceChildren();usage.textContent='';selection.textContent='';save.disabled=discard.disabled=true;$('co-panel').hidden=true}
 function show(){clear();$('co-panel').hidden=!getSession()||!isEnabled();if(!$('co-panel').hidden)render()}
 function render(){
  const entry=active(),plan=entry?.plan;list.replaceChildren();$('co-steps').replaceChildren();
  usage.textContent=totalAttempts+' / '+ATTEMPT_LIMIT+' Modellversuche im aktuellen Sitzungsbereich (einschließlich Fehlern). Kein Euro-Kostenwert; serverseitiges Kontingent gilt zusätzlich.';
  for(const item of queue){const li=mk('li'),b=mk('button',item.plan.goal.slice(0,100)+' · '+queueState(item));b.type='button';b.className='secondary';b.setAttribute('aria-pressed',String(item.id===activeId));b.disabled=pending;b.onclick=()=>{if(pending)return;activeId=item.id;$('co-consent').checked=false;render()};li.append(b);list.append(li)}
  selection.textContent=entry?'Aktiv: '+entry.plan.goal+' · '+entry.attempts+' Versuche'+(entry.saved?' · Datei gespeichert':entry.saveUncertain?' · Dateistatus unklar, Dateimanager prüfen':''):'Kein Auftrag ausgewählt.';
  save.disabled=pending||!entry||!getFilesClient()||entry.saved||entry.saveUncertain||!plan.steps.every(s=>s.state==='done');discard.disabled=pending||!entry;
  for(const el of $('co-form').elements)el.disabled=pending||queue.length>=QUEUE_LIMIT;
  $('co-consent').disabled=pending||!plan||totalAttempts>=ATTEMPT_LIMIT;
  if(!plan){$('co-output').textContent='';return}
  for(const [index,step] of plan.steps.entries()){
   const li=mk('li'),title=mk('strong',step.id+'. '+step.label+' · '+({pending:'Ausstehend',running:'In Arbeit',done:'Entwurf vorhanden'})[step.state]),preview=mk('pre',step.instruction),button=mk('button','Teilauftrag freigeben');button.type='button';
   button.disabled=pending||totalAttempts>=ATTEMPT_LIMIT||step.state!=='pending'||plan.steps.slice(0,index).some(s=>s.state!=='done');
   button.onclick=()=>lock(async()=>{
    const session=getSession(),tenant=getTenant(),ticket=epoch;
    if(pending||!session||!isEnabled()||entry!==active()||step.state!=='pending'||totalAttempts>=ATTEMPT_LIMIT)return;
    if(!$('co-consent').checked){$('co-status').textContent='Bitte Übertragung für diesen Teilauftrag bestätigen.';return}
    $('co-consent').checked=false;totalAttempts++;entry.attempts++;pending=true;
    const current=()=>epoch===ticket&&entry===active()&&getSession()===session&&getTenant()===tenant;
    $('co-status').textContent='Teilauftrag wird angefragt …';
    try{const task=executeStep({plan,index,token:session.token,tenant,approved:true,isCurrent:current});render();await task;if(current())$('co-status').textContent='Entwurf erhalten. Nächsten Schritt gesondert freigeben.'}
    catch(e){if(current())$('co-status').textContent=(e.message||'Teilauftrag fehlgeschlagen.')+' Keine automatische Wiederholung; erneuter Versuch erfordert Freigabe und kann das Kontingent belasten.'}
    finally{if(current()){pending=false;render()}}
   });li.append(title,preview,button);$('co-steps').append(li)
  }
  $('co-output').textContent=summarizePlan(plan);
 }
 $('co-form').addEventListener('submit',e=>{e.preventDefault();if(pending||!getSession()||!isEnabled())return;try{const id=crypto.randomUUID();queue=enqueuePlan(queue,$('co-goal').value,$('co-domain').value,id);activeId=id;$('co-consent').checked=false;$('co-form').reset();render();$('co-status').textContent='Auftrag in Warteschlange. Noch kein Modellaufruf.'}catch(e){$('co-status').textContent=e.message}});
 discard.onclick=()=>{if(pending||!active()||!window.confirm('Diesen Sitzungsauftrag und nicht gespeicherte Entwürfe entfernen?'))return;queue=queue.filter(x=>x.id!==activeId);activeId=queue[0]?.id??null;$('co-consent').checked=false;render();$('co-status').textContent='Sitzungsauftrag entfernt. Bereits gespeicherte Unternehmensdateien bleiben erhalten.'};
 save.onclick=()=>lock(async()=>{
  const entry=active(),session=getSession(),tenant=getTenant(),client=getFilesClient(),ticket=epoch;
  if(pending||!entry||!session||!client)return;
  let file;try{file=reportFile(entry)}catch(e){$('co-status').textContent=e.message;return}
  if(!window.confirm('Beratungsentwurf als Textdatei im Hauptordner des ausgewählten Unternehmens speichern? Berechtigte Mitglieder können ihn lesen.'))return;
  pending=true;render();const current=()=>epoch===ticket&&entry===active()&&getSession()===session&&getTenant()===tenant;
  try{await client.document(session.token,tenant,null,file.name,file.body);if(current()){entry.saved=true;$('co-status').textContent='Beratungsmappe gespeichert. Im Dateimanager aktualisieren.'}}
  catch{if(current()){entry.saveUncertain=true;$('co-status').textContent='Speicherung nicht bestätigt. Bitte Dateimanager prüfen; keine automatische Wiederholung.'}}
  finally{if(current()){pending=false;render()}}
 });
 return {clear,show};
}
