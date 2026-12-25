import {STAGES,validateRecord,validateList,upsert,metrics,quote,offer,exportBackup,importBackup,demo,euro,pipelineCsv,handoffPayload,KICKOFF_GATES,kickoffSource,kickoffDraft,kickoffReportHtml,kickoffTasks,kickoffTasksHtml,kickoffTaskAction,TASK_PRIORITIES,TASK_STATUSES,TASK_ROLES,offerSource,reviewOfferDraft,printOfferHtml} from './crm.mjs';
import {makeStore} from './local-store.mjs';
import {takePilotCrmReceipt,pilotCrmPreview,pilotCrmDraft} from '../business/pilot-crm-transfer.mjs';
import {mountHandoff} from './mos-handoff-ui.mjs';
const store=makeStore('crm',validateList);
const $=id=>document.getElementById(id),form=$('crm-form');
let rows=[],editing=null,revision=0,formRevision=0,saved=true,storageWarning='';
let kickoff=null,kickoffTicket=0,offerReview=null,offerTicket=0;
const taskItems=() => [...$('crm-task-items').querySelectorAll('[data-task-id]')];
const selectedTasks=()=>taskItems().filter(box=>box.querySelector('input').checked).map(box=>({id:box.dataset.taskId,priority:box.querySelector('[data-priority]').value,status:box.querySelector('[data-status]').value}));
const disableKickoffExports=value=>{$('crm-kickoff-export').disabled=value;$('crm-kickoff-print').disabled=value;$('crm-task-download').disabled=value||!selectedTasks().length;};
function taskSummary(){
 const all=taskItems(),selected=selectedTasks();
 $('crm-task-summary').textContent=all.length?selected.length+' ausgewählt von '+all.length+' offenen Punkten. Auswahl ist keine Erledigung.':'Keine unmarkierten Vorbereitungspunkte. Markierungen sind keine Freigabe.';
 $('crm-task-download').disabled=!selected.length;
}
function renderTasks(){
 const previous=new Map(taskItems().map(box=>[box.dataset.taskId,{selected:box.querySelector('input').checked,priority:box.querySelector('[data-priority]').value,status:box.querySelector('[data-status]').value}]));
 const marked=new Set([...$('crm-kickoff-gates').querySelectorAll('input:checked')].map(e=>e.value));
 const list=$('crm-task-items');list.replaceChildren();
 for(const [id,title] of Object.entries(KICKOFF_GATES)){
  if(marked.has(id))continue;
  const old=previous.get(id),box=add('fieldset','',list);box.dataset.taskId=id;add('legend',title,box);
  const checkLabel=add('label','',box),check=add('input','',checkLabel);check.type='checkbox';check.checked=old?.selected??true;checkLabel.append(document.createTextNode(' In Arbeitsliste aufnehmen'));
  add('p',kickoffTaskAction(id),box);add('p','Vorgeschlagener Abstimmungsbereich: '+TASK_ROLES[id]+' (Person noch offen).',box);
  for(const [attr,title,values,current] of [['priority','Priorität',TASK_PRIORITIES,old?.priority??'normal'],['status','Arbeitsstatus',TASK_STATUSES,old?.status??'open']]){
   const label=add('label',title,box),select=add('select','',label);select.dataset[attr]='';
   for(const [value,name] of Object.entries(values)){const option=add('option',name,select);option.value=value;}
   select.value=current;select.disabled=!check.checked;
  }
  box.addEventListener('change',()=>{kickoffTicket++;for(const select of box.querySelectorAll('select'))select.disabled=!check.checked;taskSummary();disableKickoffExports(false);$('crm-task-status').textContent='';});
 }
 taskSummary();
}
function kickoffSummary(){const n=$('crm-kickoff-gates').querySelectorAll('input:checked').length;$('crm-kickoff-summary').textContent=n+' von 4 lokal markiert. '+(n===4?'Kein Auftrags- oder Freigabenachweis.':'Offene Punkte vor Projektbeginn separat klären.');}
function closeKickoff(){kickoffTicket++;kickoff=null;$('crm-kickoff').hidden=true;$('crm-kickoff-gates').replaceChildren();$('crm-kickoff-status').textContent='';$('crm-kickoff-summary').textContent='';$('crm-task-items').replaceChildren();$('crm-task-summary').textContent='';$('crm-task-status').textContent='';disableKickoffExports(false);}
function showKickoff(row){
 if(editing!==null){status('Bitte aktuelle Bearbeitung speichern oder abbrechen, bevor eine Projektübergabe vorbereitet wird.');return;}
 closeOffer();closeKickoff();kickoff={id:row.id,source:kickoffSource(row),revision};
 $('crm-kickoff-source').textContent=row.id+' · '+row.company+' · '+row.service+' · kalkulierter Nettopreis '+euro(row.netCents);
 for(const [id,title] of Object.entries(KICKOFF_GATES)){
  const label=add('label','',$('crm-kickoff-gates')),input=add('input','',label);
  input.type='checkbox';input.value=id;label.append(document.createTextNode(' '+title));input.addEventListener('change',()=>{kickoffTicket++;disableKickoffExports(false);kickoffSummary();renderTasks();$('crm-kickoff-status').textContent='';$('crm-task-status').textContent='';});
 }
 kickoffSummary();renderTasks();$('crm-kickoff').hidden=false;$('crm-kickoff-title').tabIndex=-1;$('crm-kickoff-title').focus();
}
$('crm-kickoff-close').addEventListener('click',closeKickoff);
async function exportKickoff(format){
 const snapshot=kickoff,ticket=++kickoffTicket;
 if(!snapshot||editing!==null)return;
 const row=rows.find(r=>r.id===snapshot.id),reviewed=[...$('crm-kickoff-gates').querySelectorAll('input:checked')].map(e=>e.value);
 disableKickoffExports(true);
 try{
  if(!row||revision!==snapshot.revision||kickoffSource(row)!==snapshot.source)throw Error('stale');
  const draft=await kickoffDraft(row,reviewed);
  if(ticket!==kickoffTicket||kickoff!==snapshot)return;
  const body=format==='html'?await kickoffReportHtml(draft):JSON.stringify(draft,null,2);
  if(ticket!==kickoffTicket||kickoff!==snapshot)return;
  const current=rows.find(r=>r.id===snapshot.id);
  if(editing!==null||!current||revision!==snapshot.revision||kickoffSource(current)!==draft.sourceRecordJson)throw Error('stale');
  download(row.id+'-projektuebergabe.'+format,body,format==='html'?'text/html':'application/json');
  $('crm-kickoff-status').textContent=(format==='html'?'Druckbarer interner Bericht':'Prüfentwurf')+' für die aktuelle CRM-Version gesichert. Kein Projekt gestartet.';
 }catch{if(ticket===kickoffTicket)$('crm-kickoff-status').textContent='Prüfentwurf nicht erstellt. Vorgangsstand oder lokale Prüfumgebung prüfen.';}
 finally{if(ticket===kickoffTicket)disableKickoffExports(false);}
}
$('crm-kickoff-export').addEventListener('click',()=>exportKickoff('json'));
$('crm-kickoff-print').addEventListener('click',()=>exportKickoff('html'));
$('crm-task-download').addEventListener('click',async()=>{
 const snapshot=kickoff,ticket=++kickoffTicket,selections=selectedTasks();
 if(!snapshot||editing!==null||!selections.length)return;
 const reviewed=[...$('crm-kickoff-gates').querySelectorAll('input:checked')].map(e=>e.value);
 disableKickoffExports(true);
 try{
  const row=rows.find(r=>r.id===snapshot.id);
  if(!row||revision!==snapshot.revision||kickoffSource(row)!==snapshot.source)throw Error('stale');
  const packet=await kickoffTasks(row,reviewed,selections);
  if(ticket!==kickoffTicket||kickoff!==snapshot)return;
  const body=await kickoffTasksHtml(row,reviewed,packet);
  if(ticket!==kickoffTicket||kickoff!==snapshot)return;
  const current=rows.find(r=>r.id===snapshot.id);
  if(editing!==null||!current||revision!==snapshot.revision||kickoffSource(current)!==snapshot.source||JSON.stringify(selections)!==JSON.stringify(selectedTasks())||JSON.stringify(reviewed)!==JSON.stringify([...$('crm-kickoff-gates').querySelectorAll('input:checked')].map(e=>e.value)))throw Error('stale');
  download(current.id+'-arbeitsliste.html',body,'text/html');
  $('crm-task-status').textContent='Arbeitsliste für die aktuelle CRM-Version gesichert. Keine Aufgabe zugewiesen oder ein Projekt gestartet.';
 }catch{if(ticket===kickoffTicket)$('crm-task-status').textContent='Arbeitsliste nicht erstellt. Aktuellen Stand und Auswahl erneut prüfen.';}
 finally{if(ticket===kickoffTicket)disableKickoffExports(false);}
});
function closeOffer(){offerTicket++;offerReview=null;$('crm-offer-print').hidden=true;$('crm-offer-scope').value='';$('crm-offer-reviewed').checked=false;$('crm-offer-download').disabled=true;$('crm-offer-status').textContent='';}
function showOffer(row){
 if(editing!==null){status('Bitte aktuelle Bearbeitung speichern oder abbrechen, bevor ein Druckangebot vorbereitet wird.');return;}
 closeKickoff();closeOffer();offerReview={id:row.id,source:offerSource(row),revision};
 $('crm-offer-source').textContent=row.id+' · '+row.company+' · '+row.service+' · kalkulierter Nettopreis '+euro(row.netCents)+' (noch nicht bestätigt)';
 $('crm-offer-print').hidden=false;$('crm-offer-title').tabIndex=-1;$('crm-offer-title').focus();
}
$('crm-offer-close').addEventListener('click',closeOffer);
$('crm-offer-scope').addEventListener('input',()=>{offerTicket++;$('crm-offer-reviewed').checked=false;$('crm-offer-download').disabled=true;$('crm-offer-status').textContent='Beschreibung geändert. Bitte erneut prüfen.';});
$('crm-offer-reviewed').addEventListener('change',()=>{offerTicket++;$('crm-offer-download').disabled=!$('crm-offer-reviewed').checked;$('crm-offer-status').textContent='';});
$('crm-offer-download').addEventListener('click',async()=>{
 const snapshot=offerReview,ticket=++offerTicket,scope=$('crm-offer-scope').value;
 if(!snapshot||editing!==null||!$('crm-offer-reviewed').checked)return;
 $('crm-offer-download').disabled=true;
 try{
  const row=rows.find(r=>r.id===snapshot.id);
  if(!row||revision!==snapshot.revision||offerSource(row)!==snapshot.source)throw Error('stale');
  const packet=await reviewOfferDraft(row,scope,true,snapshot.source);
  if(ticket!==offerTicket||offerReview!==snapshot)return;
  const html=await printOfferHtml(row,packet,snapshot.source);
  if(ticket!==offerTicket||offerReview!==snapshot)return;
  const current=rows.find(r=>r.id===snapshot.id);
  if(editing!==null||revision!==snapshot.revision||!current||offerSource(current)!==snapshot.source||$('crm-offer-scope').value!==scope||!$('crm-offer-reviewed').checked)throw Error('stale');
  download(row.id+'-angebotsentwurf.html',html,'text/html');
  $('crm-offer-status').textContent='Druckbarer Angebotsentwurf für die aktuelle CRM-Version gesichert. Nichts gesendet oder freigegeben.';
 }catch{if(ticket===offerTicket)$('crm-offer-status').textContent='Druckangebot nicht erstellt. Beschreibung, aktuelle Daten und lokale Prüfumgebung prüfen (maximal drei kurze Zeilen).';}
 finally{if(ticket===offerTicket)$('crm-offer-download').disabled=!$('crm-offer-reviewed').checked;}
});
form.addEventListener('input',()=>formRevision++);form.addEventListener('change',()=>formRevision++);form.addEventListener('reset',()=>formRevision++);
const localToday=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const status=t=>{$('crm-status').textContent=[t,storageWarning].filter(Boolean).join(' ');};
function reset(){editing=null;form.reset();$('crm-submit').textContent='Vorgang hinzufügen';$('crm-cancel').hidden=true;}
const add=(tag,text,parent)=>{const e=document.createElement(tag);e.textContent=text;parent.append(e);return e;};
function download(name,text,type='text/plain'){const u=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
function render(){
 if(kickoff&&kickoff.revision!==revision)closeKickoff();
 if(offerReview&&offerReview.revision!==revision)closeOffer();
 const m=metrics(rows,$('crm-date').value);
 $('crm-kpis').textContent='Vorgänge: '+m.count+' · Offen: '+m.openCount+' · Angebote: '+m.proposalCount+' · Gewonnen (manuell): '+m.wonCount+'\nOffenes Nettovolumen: '+euro(m.openNetCents)+' · Kalkulierter Deckungsbeitrag: '+euro(m.openContributionCents)+'\nManuell gewonnene Vorgänge: '+euro(m.wonNetCents)+' · Fällige Wiedervorlagen: '+m.dueCount;
 const body=$('crm-rows');body.replaceChildren();
 const filter=$('crm-filter').value,search=$('crm-search').value.toLocaleLowerCase('de');
 for(const r of rows.filter(r=>(filter==='all'||filter===r.stage||filter==='due'&&!['won','lost'].includes(r.stage)&&r.followUp&&r.followUp<=$('crm-date').value)&&[r.company,r.service,r.id].some(x=>x.toLocaleLowerCase('de').includes(search)))){
  const tr=add('tr','',body);
  for(const v of [r.id,r.company,r.service,STAGES[r.stage],euro(r.netCents),euro(quote(r).contributionCents),r.followUp||'–',r.note])add('td',v,tr);
  const td=add('td','',tr);
  for(const [label,action] of [['Bearbeiten',()=>{closeKickoff();closeOffer();editing=r.id;for(const [k,v] of Object.entries(r))form.elements.namedItem(k).value=k.endsWith('Cents')?(v/100).toFixed(2):v;$('crm-submit').textContent='Änderung speichern';$('crm-cancel').hidden=false;form.elements.namedItem('id').focus();}],['Angebotsentwurf',()=>download(r.id+'-angebot.txt',offer(r))],...(['qualified','proposal'].includes(r.stage)?[['Druckangebot',()=>showOffer(r)]]:[]),...(r.stage==='won'?[['Projektübergabe',()=>showKickoff(r)]]:[]),['Entfernen',()=>{if(!confirm('Vorgang lokal entfernen?'))return;rows=rows.filter(x=>x.id!==r.id);revision++;if(editing===r.id)reset();render();status('Vorgang entfernt.');}]]){
   const b=add('button',label,td);b.type='button';b.setAttribute('aria-label',label+' '+r.id);b.addEventListener('click',action);
  }
 }
 $('crm-export').disabled=$('crm-csv').disabled=$('crm-clear').disabled=!rows.length;
 if(revision>0){const r=store.save(rows);const wasUnsaved=!saved;saved=r.ok;storageWarning=r.ok?'':r.error+' Aktuelle Änderungen sind nur in diesem Tab. Beim Neuladen können frühere Daten erscheinen; bitte vorhandene Einträge exportieren.';if(!r.ok)status('');else if(wasUnsaved)status('Änderungen jetzt im Browserspeicher gesichert.');}
}
function cents(s){if(typeof s!=='string'||!/^\d{1,7}(?:\.\d{1,2})?$/.test(s))throw Error();const [a,b='']=s.split('.');return Number(a)*100+Number(b.padEnd(2,'0'));}
form.addEventListener('submit',e=>{e.preventDefault();try{const v=Object.fromEntries(new FormData(form));v.netCents=cents(v.netCents);v.costCents=cents(v.costCents);rows=upsert(rows,validateRecord(v),editing);revision++;reset();render();status('Vorgang in der aktuellen Liste übernommen.');}catch{status('Eingaben oder doppelte ID prüfen.');}});
$('crm-cancel').addEventListener('click',reset);
$('crm-filter').addEventListener('change',render);$('crm-search').addEventListener('input',render);
$('crm-date').addEventListener('change',()=>{if(!$('crm-date').value)$('crm-date').value=localToday();render();});
$('crm-demo').addEventListener('click',()=>{if(rows.length&&!confirm('Bestehende Daten durch synthetische Beispiele ersetzen?'))return;rows=demo();revision++;reset();render();status('Synthetische Beispiele geladen.');});
$('crm-export').addEventListener('click',()=>download('crm-sicherung.json',exportBackup(rows),'application/json'));
$('crm-csv').addEventListener('click',()=>download('crm-pipeline.csv',pipelineCsv(rows),'text/csv'));
$('crm-clear').addEventListener('click',()=>{if(!confirm('Alle lokal gespeicherten Vorgänge löschen?'))return;rows=[];revision++;reset();render();status(saved?'Lokale Daten gelöscht.':'Aktuelle Liste geleert.');});
$('crm-import').addEventListener('change',async e=>{const f=e.target.files[0],ticket=revision;if(!f)return;try{if(f.size>500000)throw Error();const next=importBackup(await f.text());if(ticket!==revision)throw Error();if(rows.length&&!confirm('Lokale Vorgänge durch Sicherung ersetzen?'))return;rows=next;revision++;reset();render();status('Sicherung geprüft und übernommen.');}catch{status('Import ungültig oder Daten geändert. Bestehende Daten unverändert.');}finally{e.target.value='';}});
window.addEventListener('beforeunload',e=>{if(!saved){e.preventDefault();e.returnValue='';}});
{$('crm-date').value=localToday();const l=store.load();if(l.value)rows=l.value;render();status(l.ok?(l.value?'Lokal gespeicherte Vorgänge geladen ('+l.value.length+').':''):l.error);}
mountHandoff({program:'crm',collect:()=>handoffPayload(rows,$('crm-date').value)});

// Same-tab, one-use reviewed pilot projection. Never mutate the CRM list here.
let pilotPending=null,pilotGeneration=0;
function discardPilot(message){
 pilotGeneration++;pilotPending=null;$('crm-pilot-apply').disabled=true;$('crm-pilot-preview').textContent='';$('crm-pilot-status').textContent=message;
}
$('crm-pilot-discard').addEventListener('click',()=>{$('crm-pilot-review').hidden=true;discardPilot('Pilotentwurf verworfen. Keine CRM-Daten geändert.');});
$('crm-pilot-apply').addEventListener('click',async()=>{
 const pending=pilotPending,ticket=++pilotGeneration;if(!pending)return;$('crm-pilot-apply').disabled=true;
 try{
  if(editing!==null||kickoff||offerReview||pending.revision!==revision||pending.formRevision!==formRevision)throw Error('changed');
  const next=await pilotCrmDraft(pending.receipt);
  if(ticket!==pilotGeneration||pending!==pilotPending)return;
  if(editing!==null||kickoff||offerReview||pending.revision!==revision||pending.formRevision!==formRevision||Date.now()-pending.receipt.createdAt>120000||rows.some(r=>r.id===next.id))throw Error('changed');
  for(const [key,value] of Object.entries(next))form.elements.namedItem(key).value=value;
  formRevision++;discardPilot('Neuer Interessent vorbefüllt; noch nicht gespeichert. Unternehmen, Preis und Kosten selbst ergänzen und dann bewusst speichern.');$('crm-pilot-review').hidden=true;
  status('Pilot als neuer, ungespeicherter Interessent vorbereitet. Unternehmen und Preis/Kosten selbst festlegen; kein bestehender CRM-Vorgang geändert.');
  form.elements.namedItem('company').focus();
 }catch{if(ticket===pilotGeneration)discardPilot('Übernahme nicht möglich: CRM/Formular geändert, Prüfansicht offen oder Übergabe abgelaufen. Einen neuen Pilotbrief vorbereiten. Bestehende Daten unverändert.');}
});
{
 const ids=new URLSearchParams(location.search).getAll('pilot');
 if(ids.length){
  $('crm-pilot-review').hidden=false;$('crm-pilot-status').textContent='Pilot-Übergabe wird lokal verifiziert …';
  const originalRevision=revision,originalFormRevision=formRevision,ticket=++pilotGeneration;
  // Remove opaque token from address immediately; no user or commercial data in URL.
  try{const clean=new URL(location.href);clean.searchParams.delete('pilot');history.replaceState(null,'',clean.href);}catch{}
  void (async()=>{
   try{
    if(ids.length!==1)throw Error('ambiguous');
    const receipt=await takePilotCrmReceipt(sessionStorage,ids[0]);
    if(!receipt)throw Error('invalid');
    const preview=await pilotCrmPreview(receipt);
    if(ticket!==pilotGeneration)return;
    if(originalRevision!==revision||originalFormRevision!==formRevision||editing!==null||Date.now()-receipt.createdAt>120000)throw Error('changed');
    pilotPending={receipt,revision:originalRevision,formRevision:originalFormRevision};$('crm-pilot-preview').textContent=preview;
    $('crm-pilot-apply').disabled=false;$('crm-pilot-status').textContent='Strukturierte Teilversion geprüft. Erst ausdrücklich übernehmen; es wird nichts automatisch gespeichert.';
    $('crm-pilot-title').tabIndex=-1;$('crm-pilot-title').focus();
   }catch{if(ticket===pilotGeneration)discardPilot('Keine gültige aktuelle Pilot-Übergabe. Bestehende CRM-Daten unverändert; bitte Pilotbrief erneut vorbereiten.');}
  })();
 }
}
