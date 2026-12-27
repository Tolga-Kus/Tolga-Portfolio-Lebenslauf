// V134: existing deterministic workflow engine, no scheduler or external effect.
const loadEngine=()=>import('../programs/automation-studio.mjs');
export async function makeDirectAutomation(load=loadEngine){
 const engine=await load();let workflow=engine.validateWorkflow(engine.demoWorkflow()),approvals=[],result=null;
 const reset=()=>{approvals=[];result=null};
 return {
  draft:()=>JSON.stringify(workflow,null,2),
  labels:engine.LABELS,
  replace(text){const next=engine.readWorkflow(text);workflow=next;reset();},
  sample(){workflow=engine.validateWorkflow(engine.demoWorkflow());reset();},
  invalidate:reset,
  run(){reset();result=engine.runWorkflow(workflow,approvals);return structuredClone(result);},
  approve(id){const pending=result?.results.at(-1);if(result?.status!=='awaiting_review'||pending?.id!==id||pending.status!=='awaiting_review')throw Error('Keine passende offene Freigabe.');approvals.push(id);result=engine.runWorkflow(workflow,approvals);return structuredClone(result);},
  report(){if(result?.status!=='completed')throw Error('Kein abgeschlossener Workflow.');return JSON.stringify(result,null,2);}
 };
}
export function mountDirectAutomation(parent){
 const mk=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el};
 const panel=mk('section');panel.hidden=true;panel.setAttribute('aria-label','Jarvis Automatisierungssteuerung');parent.append(panel);
 let revision=0;
 const download=(text,name)=>{const u=URL.createObjectURL(new Blob([text],{type:'application/json'})),a=mk('a');a.href=u;a.download=name;panel.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)};
 return {async select(id){
  const current=++revision;panel.replaceChildren();panel.hidden=true;if(id!=='automation')return;
  panel.hidden=false;panel.append(mk('h3','Arbeitsabläufe direkt in Jarvis ausführen'),mk('p','Lokale Berechnungen, Bedingungen, Freigaben und Berichte. Kein Zeitplan, keine externen Aktionen. Workflow aus dem Automatisierungsstudio importieren oder Beispiel bearbeiten.'));
  const status=mk('p','Workflow wird geladen …');status.setAttribute('role','status');panel.append(status);
  let model;try{model=await makeDirectAutomation()}catch{if(current===revision)status.textContent='Workflow-Engine nicht verfügbar.';return}if(current!==revision)return;
  const label=mk('label','Workflow (JSON)'),editor=mk('textarea');editor.value=model.draft();editor.rows=10;editor.maxLength=250000;editor.setAttribute('aria-label','Jarvis Workflow JSON');label.append(editor);
  const button=text=>{const b=mk('button',text);b.type='button';return b};
  const sample=button('Beispielworkflow laden'),run=button('Workflow prüfen und starten'),approve=button('Offenen Schritt freigeben'),save=button('Workflow herunterladen'),report=button('Ergebnisbericht herunterladen');
  const fileLabel=mk('label','Workflow importieren'),file=mk('input');file.type='file';file.accept='.json,application/json';file.setAttribute('aria-label','Jarvis Workflow importieren');fileLabel.append(file);
  const results=mk('div');let pending=null,version=0;
  const clear=()=>{version++;model.invalidate();pending=null;approve.hidden=true;report.disabled=true;results.replaceChildren()};
  const states={completed:'Abgeschlossen',awaiting_review:'Freigabe erforderlich',condition_stopped:'Bedingung nicht erfüllt – gestoppt',failed:'Fehler – gestoppt'};
  function show(r){results.replaceChildren();for(const step of r.results){const a=mk('article');a.append(mk('strong',step.id+' · '+model.labels[step.type]+' · '+states[step.status]),mk('p',JSON.stringify(step.output)));results.append(a)}pending=r.status==='awaiting_review'?r.results.at(-1).id:null;approve.hidden=!pending;report.disabled=r.status!=='completed';status.textContent=states[r.status]+'. Nur lokale Ausführung.'}
  editor.oninput=()=>{clear();status.textContent='Workflow geändert. Freigaben zurückgesetzt.'};
  sample.onclick=()=>{if(!confirm('Workflow durch synthetisches Beispiel ersetzen?'))return;clear();model.sample();editor.value=model.draft();status.textContent='Beispiel geladen.'};
  run.onclick=()=>{clear();try{model.replace(editor.value);show(model.run())}catch{status.textContent='Workflow ungültig. Eingaben und Reihenfolge prüfen.'}};
  approve.onclick=()=>{if(!pending||!confirm('Offenen lokalen Schritt fachlich prüfen und freigeben? Keine externe Aktion.'))return;try{show(model.approve(pending))}catch{clear();status.textContent='Freigabe nicht bestätigt. Bitte neu starten.'}};
  save.onclick=()=>{clear();try{model.replace(editor.value);download(model.draft(),'jarvis-workflow.json');status.textContent='Workflow geprüft und exportiert. Keine Freigaben gespeichert.'}catch{status.textContent='Workflow ungültig. Kein Export.'}};
  report.onclick=()=>{try{download(model.report(),'jarvis-workflow-ergebnis.json')}catch{status.textContent='Kein abgeschlossener Bericht.'}};
  file.onchange=async()=>{const f=file.files[0],ticket=version;if(!f)return;try{if(f.size>250000)throw Error();const raw=await f.text();if(current!==revision||ticket!==version)return;if(!confirm('Aktuellen Workflow ersetzen?'))return;model.replace(raw);clear();editor.value=model.draft();status.textContent='Workflow importiert. Keine Freigaben übernommen.'}catch{if(current===revision)status.textContent='Import ungültig. Bestehender Workflow unverändert.'}finally{file.value=''}};
  panel.append(label,sample,fileLabel,run,approve,save,report,results);clear();status.textContent='Workflow bereit.';
 }};
}
