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
export function attachCoordinator({getSession,getTenant,isEnabled,lock}){
 const $=id=>document.getElementById(id);
 let plan=null,epoch=0;
 const clear=()=>{epoch++;plan=null;$('co-form').reset();$('co-steps').replaceChildren();$('co-output').textContent='';$('co-status').textContent='';$('co-panel').hidden=true};
 const show=()=>{clear();$('co-panel').hidden=!getSession()||!isEnabled()};
 const render=()=>{
  $('co-steps').replaceChildren();
  if(!plan)return;
  for(const [index,step] of plan.steps.entries()){
   const li=document.createElement('li'),title=document.createElement('strong'),preview=document.createElement('pre'),button=document.createElement('button');
   title.textContent=step.id+'. '+step.label+' · '+({pending:'Ausstehend',running:'In Arbeit',done:'Entwurf vorhanden'})[step.state];
   preview.textContent=step.instruction;
   button.type='button';button.textContent='Teilauftrag freigeben';button.disabled=step.state!=='pending'||plan.steps.slice(0,index).some(s=>s.state!=='done');
   button.addEventListener('click',()=>lock(async()=>{
    const active=plan,session=getSession(),tenant=getTenant(),ticket=epoch;
    if(!active||!session||!isEnabled()||step!==active.steps[index])return;
    if(!$('co-consent').checked){$('co-status').textContent='Bitte Übertragung für diesen Teilauftrag bestätigen.';return}
    $('co-consent').checked=false;
    const current=()=>epoch===ticket&&plan===active&&getSession()===session&&getTenant()===tenant;
    $('co-status').textContent='Teilauftrag wird angefragt …';
    try{const pending=executeStep({plan:active,index,token:session.token,tenant,approved:true,isCurrent:current});render();await pending;if(current())$('co-status').textContent='Entwurf erhalten. Nächsten Schritt gesondert freigeben.'}
    catch(e){if(current())$('co-status').textContent=e.message||'Teilauftrag fehlgeschlagen.'}
    finally{if(current())render()}
   }));
   li.append(title,preview,button);$('co-steps').append(li);
  }
  $('co-output').textContent=summarizePlan(plan);
 };
 $('co-form').addEventListener('submit',e=>{e.preventDefault();if(!getSession()||!isEnabled())return;try{const next=createPlan($('co-goal').value,$('co-domain').value);epoch++;plan=next;$('co-consent').checked=false;render();$('co-status').textContent='Plan erstellt. Noch kein Modellaufruf.'}catch(e){$('co-status').textContent=e.message}});
 return {clear,show};
}
