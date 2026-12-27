import {LABELS,validateWorkflow,runWorkflow,readWorkflow,demoWorkflow,handoffPayload,GUIDED_GOALS,guidedWorkflow,printWorkflowReport} from './automation-studio.mjs';
import {makeStore} from './local-store.mjs';
import {QR_REVIEW_SCHEMA,readTouchpointReview} from './touchpoint-review.mjs';
import {mountHandoff} from './mos-handoff-ui.mjs';
const store=makeStore('automation-studio',validateWorkflow);
import {demoRows} from './ramp-register.mjs';
import {demo} from './logistics-workbench.mjs';
const $=id=>document.getElementById(id);
let draft=demoWorkflow(),approved=[],result=null,revision=0,importGeneration=0,dirty=null,saved=true,storageWarning="",actionStatus="",guide=null,expert=false,resultSource=null,printGeneration=0,printImportPending=false;
// Only valid workflows are persisted; an invalid intermediate state keeps the last valid copy.
const persist=()=>{
 try{validateWorkflow(draft);const r=store.save(draft);saved=r.ok;storageWarning=r.ok?"":r.error+" Aktuelle Änderungen sind nur in diesem Tab. Bitte gültigen Workflow als Datei sichern.";}
 catch{saved=false;storageWarning="Workflow ungültig – zuletzt gültige Sicherung bleibt erhalten. Bitte Eingaben prüfen.";}
 showStatus();
};
const showStatus=()=>{$('flow-status').textContent=[actionStatus,storageWarning].filter(Boolean).join(" ");};
const status=t=>{actionStatus=t;showStatus();};
const states={completed:'Abgeschlossen',awaiting_review:'Freigabe erforderlich',condition_stopped:'Bedingung nicht erfüllt – gestoppt',failed:'Fehler – gestoppt'};
function invalidatePrint(){printGeneration++;resultSource=null;$('flow-print').disabled=true;}
function clearResult(){revision++;approved=[];result=null;invalidatePrint();$('flow-results').replaceChildren();$('flow-approve').hidden=true;$('flow-report').disabled=true;}
function apply(next){draft=next;dirty=null;closeGuide();clearResult();render();}
function defaults(type){
 if(type==='ramp')return {rows:demoRows(),day:'',waitLimit:30};
 if(type==='margin')return {netRevenueCents:5900,variableCostCents:1600,fixedCostCents:80000,units:20};
 if(type==='roi')return {minutesSaved:5,runsPerMonth:300,hourlyCents:4000,monthlyCostCents:0,setupCents:79000};
 if(type==='handover')return demo();
 if(type==='review')return {note:'Ergebnisse fachlich prüfen.'};
 if(type==='condition'){
  const source=draft.steps.find(s=>['ramp','margin','roi','handover'].includes(s.type));
  const field={ramp:'averageWait',margin:'resultBeforeTaxCents',roi:'estimatedNetValueCents',handover:'shiftOpen'}[source?.type];
  return {source:source?.id??'',field:field??'',operator:'gte',value:0};
 }
 return {};
}
const el=(tag,text,parent)=>{const e=document.createElement(tag);e.textContent=text;parent.append(e);return e;};
const setExpert=value=>{expert=value;$('flow-expert').hidden=!value;$('flow-expert-toggle').setAttribute('aria-expanded',String(value));$('flow-expert-toggle').textContent=value?'Experteneditor schließen':'Experteneditor öffnen (JSON)';for(const pre of $('flow-results').querySelectorAll('pre'))pre.hidden=!value;};
function closeGuide(){guide=null;$('flow-guide').hidden=true;$('flow-guide-fields').replaceChildren();$('flow-guide-status').textContent='';}
function beginGuide(g){
 if((guide||dirty!==null)&&!confirm('Noch nicht übernommene Eingaben verwerfen und neue Vorlage öffnen?'))return;
 if(dirty!==null){dirty=null;render();}
 setExpert(false);closeGuide();guide=g;clearResult();
 $('flow-run').disabled=true;$('flow-save').disabled=true;$('flow-add').disabled=true;
 $('flow-guide').hidden=false;$('flow-guide-title').textContent=g.label;
 for(const f of g.fields){
  const label=el('label',f.label,$('flow-guide-fields'));const input=el(f.type==='select'?'select':'input','',label);
  input.name=f.key;input.required=true;
  if(f.type==='select'){for(const [v,title] of f.options){const option=el('option',title,input);option.value=v;}}
  else {input.type=f.type;for(const k of ['min','max','step','maxLength'])if(f[k]!==undefined)input[k]=f[k];if(f.key==='units')input.min='1';}
  input.value=f.value;
  input.addEventListener('input',()=>{revision++;$('flow-guide-status').textContent='Werte noch nicht übernommen.';});
 }
 $('flow-guide-title').focus();status('Vorlage ausgewählt. Erst Werte übernehmen; aktueller Ablauf bleibt bis dahin unverändert.');
}
for(const g of GUIDED_GOALS){
 const card=el('button','',$('flow-goals'));card.type='button';card.dataset.goal=g.id;
 el('strong',g.label,card);el('br','',card);el('span',g.description,card);card.addEventListener('click',()=>beginGuide(g));
}
{
 const card=el('button','',$('flow-goals'));card.type='button';card.dataset.goal='qr';
 el('strong','QR-Druckentwurf prüfen',card);el('br','',card);el('span','Geprüfte Datei aus dem Touchpoint Studio laden; Zielseite wird nicht geöffnet.',card);
 card.addEventListener('click',()=>{$('flow-import').focus();status('QR-Prüfdatei auswählen. Bestehender Ablauf bleibt bis zur ausdrücklichen Übernahme unverändert.');});
}
$('flow-guide-form').addEventListener('submit',e=>{
 e.preventDefault();if(!guide)return;
 try{const next=guidedWorkflow(guide.id,Object.fromEntries(new FormData(e.target)));
  if(!confirm('Aktuellen lokalen Ablauf durch diese Vorlage und Werte ersetzen?'))return;
  apply(next);status('Werte übernommen. Sie können den Ablauf auswerten.');$('flow-run').focus();
 }catch{$('flow-guide-status').textContent='Werte prüfen: Datum, Reihenfolge, Mengen und Zahlen müssen gültig sein.';}
});
$('flow-guide-cancel').addEventListener('click',()=>{closeGuide();clearResult();render();status('Neue Vorlage verworfen. Aktueller Ablauf unverändert.');$('flow-expert-toggle').focus();});
$('flow-expert-toggle').addEventListener('click',()=>{
 if(guide){if(!confirm('Noch nicht übernommene Vorlagenwerte verwerfen?'))return;closeGuide();clearResult();render();}
 if(expert&&dirty!==null){if(!confirm('Geänderte, noch nicht übernommene Experteneingaben verwerfen?'))return;dirty=null;clearResult();render();status('Nicht übernommene Experteneingaben verworfen.');}
 setExpert(!expert);if(expert)$('flow-name').focus();
});
const plainStageLabels={ramp:'Wartezeit und Lieferung auswerten',margin:'Ertrag und Kosten berechnen',roi:'Zeitersparnis und Nutzen berechnen',handover:'Schicht und Mengen prüfen',condition:'Bedingung prüfen',review:'Ergebnis fachlich prüfen',report:'Bericht zusammenstellen'};
function renderPlan(){
 $('flow-plan-name').textContent=draft.name||'Unbenannter Ablauf';
 const list=$('flow-plan');list.replaceChildren();
 for(const s of draft.steps){
  const row=el('li','',list);el('strong',plainStageLabels[s.type],row);
  if(s.type==='review')el('p',s.input.note,row);
  else if(s.type==='condition')el('p','Wenn die festgelegte Grenze nicht erfüllt ist, endet der Ablauf.',row);
  else if(s.type==='report')el('p','Lokale Ergebnisse zusammentragen, ohne externe Aktion.',row);
 }
}
const metricLabels={count:'Lieferungen',late:'Verspätet',waiting:'Wartezeit-Grenze erreicht',averageWait:'Durchschnittliche Wartezeit (Min.)',averageHandling:'Durchschnittliche Entladung (Min.)',totalWait:'Gesamte Wartezeit (Min.)',revenueCents:'Nettoerlös',variableCostCents:'Variable Kosten',contributionCents:'Deckungsbeitrag',resultBeforeTaxCents:'Ergebnis vor Steuern',minutesSavedPerMonth:'Minutenersparnis pro Monat',estimatedTimeValueCents:'Kalkulatorischer Zeitwert',estimatedNetValueCents:'Zeitwert abzüglich Monatskosten',paybackMonths:'Rechnerische Amortisation (Monate)',shiftTotal:'Übergabeaufgaben',shiftOpen:'Offene Aufgaben',urgentOpen:'Dringende offene Aufgaben',returnsTotal:'Retourenvorgänge',returnsOpen:'Offene Retouren',received:'Erhaltene Menge',damaged:'Beschädigte Menge',shortage:'Fehlmenge',excess:'Mehrmenge'};
const formatMetric=(k,v)=>v===null?'Nicht erreichbar':typeof v==='number'?(k.endsWith('Cents')?(v/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'}):v.toLocaleString('de-DE',{maximumFractionDigits:2})):String(v);
function readableResult(r,item){
 const o=r.output;if(!o){el('p','Prüfen Sie die Eingaben und versuchen Sie es erneut.',item);return;}
 if(r.type==='review'){el('p',o.note,item);el('p',o.approved?'Eigene lokale Prüfung bestätigt. Keine externe Freigabe.':'Bitte Ergebnisse fachlich prüfen und anschließend bestätigen.',item);return;}
 if(r.type==='condition'){el('p',o.passed?'Bedingung erfüllt – Ablauf läuft weiter.':'Bedingung nicht erfüllt – Ablauf gestoppt.',item);return;}
 if(r.type==='report'){el('p',o.completedSteps+' vorherige Schritte abgeschlossen. Bericht steht lokal zum Download bereit; nichts extern ausgeführt.',item);return;}
 for(const [k,v] of Object.entries(o)){if(Object.hasOwn(metricLabels,k))el('p',metricLabels[k]+': '+formatMetric(k,v),item);}
}
function render(){
 $('flow-name').value=draft.name;
 renderPlan();
 const list=$('flow-steps');list.replaceChildren();
 for(const [i,s] of draft.steps.entries()){
  const item=el('section','',list);item.className='flow-step';
  el('h3',(i+1)+'. '+LABELS[s.type]+' · '+s.id,item);
  const label=el('label','Eingaben (JSON)',item),input=el('textarea','',label);
  input.value=JSON.stringify(s.input,null,2);input.rows=5;input.setAttribute('aria-label','Eingaben '+s.id);
  const controls=el('div','',item);
  const b=(name,action,disabled=false)=>{const button=el('button',name,controls);button.type='button';button.disabled=disabled;button.addEventListener('click',action);return button;};
  input.addEventListener('input',()=>{
   dirty=s.id;clearResult();status('Eingaben geändert. Bitte Eingaben übernehmen.');
   $('flow-run').disabled=true;$('flow-save').disabled=true;$('flow-add').disabled=true;
   for(const other of list.querySelectorAll('textarea'))other.disabled=other!==input;
   for(const other of list.querySelectorAll('button'))other.disabled=true;
   accept.disabled=false;revert.disabled=false;
  });
  const accept=b('Eingaben übernehmen',()=>{try{const v=JSON.parse(input.value);if(!v||typeof v!=='object'||Array.isArray(v))throw Error();draft.steps[i].input=v;dirty=null;clearResult();render();status('Eingaben übernommen. Workflow vor Ausführung prüfen.');}catch{status('JSON ungültig. Bitte korrigieren.');}});
  const revert=b('Änderung verwerfen',()=>{dirty=null;clearResult();render();status('Änderung verworfen.');},true);
  b('Nach oben',()=>{const next=structuredClone(draft);[next.steps[i-1],next.steps[i]]=[next.steps[i],next.steps[i-1]];apply(next);},i===0||s.type==='report');
  b('Nach unten',()=>{const next=structuredClone(draft);[next.steps[i+1],next.steps[i]]=[next.steps[i],next.steps[i+1]];apply(next);},i>=draft.steps.length-2||s.type==='report');
  b('Entfernen',()=>{const next=structuredClone(draft);next.steps.splice(i,1);apply(next);},s.type==='report');
 }
 $('flow-run').disabled=!!guide;$('flow-save').disabled=!!guide;$('flow-add').disabled=!!guide;
 persist();
}
function showResult(){
 const list=$('flow-results');list.replaceChildren();
 for(const r of result.results){const item=el('section','',list);el('h3',(expert?LABELS[r.type]:plainStageLabels[r.type])+' · '+states[r.status],item);readableResult(r,item);const pre=el('pre',JSON.stringify(r.output,null,2),item);pre.hidden=!expert;}
 $('flow-approve').hidden=result.status!=='awaiting_review';
 $('flow-report').disabled=result.status!=='completed';
 printGeneration++;$('flow-print').disabled=result.status!=='completed'||resultSource===null||printImportPending;
 status(states[result.status]+'. Nur lokale Berechnung, keine externe Ausführung.');
}
function run(){if(dirty!==null||guide)return;try{const source=JSON.stringify(validateWorkflow(draft),null,2);result=runWorkflow(draft,approved);resultSource=source;showResult();}catch{clearResult();status('Workflow ungültig. Reihenfolge, Eingaben oder Referenzen prüfen.');}}
$('flow-name').addEventListener('input',e=>{draft={...draft,name:e.target.value};clearResult();persist();status('Name geändert.');});
$('flow-add').addEventListener('click',()=>{
 if(draft.steps.length>=12){status('Maximal 12 Schritte.');return;}
 const type=$('flow-type').value;if(!Object.hasOwn(LABELS,type)||type==='report')return;
 let n=1;while(draft.steps.some(s=>s.id===type+'-'+n))n++;
 draft.steps.splice(draft.steps.length-1,0,{id:type+'-'+n,type,input:defaults(type)});clearResult();render();status('Schritt hinzugefügt.');
});
$('flow-run').addEventListener('click',()=>{approved=[];run();});
$('flow-approve').addEventListener('click',()=>{
 const pending=result?.results.at(-1),ticket=revision;
 if(!pending||pending.status!=='awaiting_review'||!confirm('Lokale Ergebnisse prüfen und Workflow fortsetzen? Keine externe Aktion.'))return;
 if(ticket!==revision)return;approved.push(pending.id);run();
});
function downloadFile(name,text,type){const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function download(name,data){downloadFile(name,JSON.stringify(data,null,2),'application/json');}
$('flow-save').addEventListener('click',()=>{if(guide||dirty!==null)return;try{download('workflow.json',validateWorkflow(draft));}catch{status('Workflow ungültig. Kein Export.');}});
$('flow-report').addEventListener('click',()=>{if(result?.status==='completed')download('workflow-ergebnis.json',result);});
$('flow-print').addEventListener('click',async()=>{
 if(!resultSource||result?.status!=='completed'||dirty!==null||guide||printImportPending)return;
 const generation=++printGeneration,ticket=revision,snapshot=result,source=resultSource,marks=[...approved];
 $('flow-print').disabled=true;
 try{
  const html=await printWorkflowReport(draft,marks,snapshot,source);
  if(generation!==printGeneration||ticket!==revision||snapshot!==result||source!==resultSource||dirty!==null||guide||printImportPending||JSON.stringify(marks)!==JSON.stringify(approved))return;
  downloadFile('workflow-ergebnis.html',html,'text/html');
  status('Druckbarer interner Ergebnisbericht gesichert. Nur lokale Berechnung, keine externe Ausführung.');
 }catch{if(generation===printGeneration){invalidatePrint();status('Bericht nicht erstellt. Bitte aktuellen Ablauf erneut auswerten und prüfen.');}}
 finally{if(generation===printGeneration)$('flow-print').disabled=false;}
});
$('flow-demo').addEventListener('click',()=>{if(confirm('Workflow durch synthetisches Beispiel ersetzen?')){apply(demoWorkflow());status('Beispiel geladen.');}});
$('flow-import').addEventListener('change',async e=>{const f=e.target.files[0],ticket=revision;if(!f)return;printImportPending=true;invalidatePrint();const generation=++importGeneration;try{if(f.size>250000)throw Error();const raw=await f.text();if(generation!==importGeneration)return;if(ticket!==revision){status('Daten geändert – Datei nicht übernommen. Bestehender Workflow unverändert.');return;}const header=JSON.parse(raw.replace(/^\ufeff/,''));const qr=header?.schema===QR_REVIEW_SCHEMA?await readTouchpointReview(raw):null;if(generation!==importGeneration)return;if(ticket!==revision){status('Daten geändert – Datei nicht übernommen. Bestehender Workflow unverändert.');return;}const next=qr?qr.workflow:readWorkflow(raw);const question=qr?'QR-Prüfworkflow mit dieser exakten Quelle übernehmen?\nIdee '+qr.project.idea_id+' · '+qr.project.brand+' · '+qr.project.headline+'\nZieladresse: '+qr.project.target_url+'\n'+qr.sourceSha256+'\nNur lokale Prüfung. Bestehenden Workflow und noch nicht übernommene Eingaben ersetzen? Keine Zielseite geöffnet.':'Workflow und noch nicht übernommene Eingaben ersetzen?';if(confirm(question)){apply(next);status(qr?'QR-Prüfworkflow importiert. '+qr.sourceSha256+' · Keine Freigaben übernommen, keine Zielseite geöffnet.':'Workflow importiert. Keine Freigaben übernommen.');}}catch{if(generation===importGeneration)status('Import ungültig. Bestehender Workflow unverändert.');}finally{if(generation===importGeneration){printImportPending=false;invalidatePrint();e.target.value='';}}});
{const l=store.load();if(l.value)draft=l.value;render();status(l.ok?(l.value?'Lokal gespeicherten Workflow geladen.':''):l.error);}
window.addEventListener('beforeunload',e=>{if(!saved||dirty!==null||guide){e.preventDefault();e.returnValue='';}});
mountHandoff({program:'automation-studio',collect:()=>{if(dirty!==null||guide)throw Error('Bitte zuerst die geänderten Eingaben übernehmen.');return handoffPayload(draft,result);}});

// A catalog link only opens matching local input fields. Never compute or apply automatically.
{const goal=new URLSearchParams(window.location.search).getAll('goal');const selected=goal.length===1?GUIDED_GOALS.find(g=>g.id===goal[0]):null;if(selected)beginGuide(selected);}
