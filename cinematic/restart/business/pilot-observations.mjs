import {pilotClientSource} from './pilot-client-report.mjs';
import {pilotScopeTests} from './pilot-scope.mjs';
import {PILOT_CRM_PROJECTS} from './pilot-crm-transfer.mjs';

// Manual observations only. A source hash binds them to the proposed test plan,
// not to independent execution evidence, a customer acceptance or a signature.
const statuses=['unchecked','pass','fail'];
const noContact=/[^\s@]+@[^\s@]+\.[^\s@]+|https?:\/\/|www\.|(?:\+?\d[\s().\/-]*){7,}/i;
function cleanNote(note){
 if(typeof note!=='string'||note!==note.trim()||note.length>400||/[\x00-\x1f\x7f]/.test(note)||noContact.test(note))throw Error('Bitte bis zu 400 Zeichen ohne Kontakt- oder vertrauliche Daten eingeben.');
 return note;
}
export function localPilotObservations(source,observations){
 const canonical=pilotClientSource(source),tests=pilotScopeTests(canonical.scope);
 if(!tests.length||!Array.isArray(observations)||observations.length!==tests.length)throw Error('Zuerst passende Pilotprüfungen auswählen.');
 const rows=tests.map((test,i)=>{
  const row=observations[i];
  if(!row||Object.keys(row).length!==3||!['id','status','note'].every(k=>Object.hasOwn(row,k))||row.id!==test.id||!statuses.includes(row.status))throw Error('Prüfstatus passt nicht zum Pilotplan.');
  const note=cleanNote(row.note);
  if(row.status!=='unchecked'&&!note)throw Error('Für bestanden/nicht bestanden bitte eine konkrete Beobachtung eintragen.');
  if(row.status==='unchecked'&&note)throw Error('Eine nicht geprüfte Position darf noch kein beobachtetes Ergebnis enthalten.');
  return {...test,status:row.status,note};
 });
 return {canonical,rows};
}
export async function makePilotObservationReceipt(source,observations){
 const {canonical,rows}=localPilotObservations(source,observations);
 const hash=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(canonical)));
 return {protocol:'mos.pilot.manual_observation.v1',source_sha256:Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join(''),project:canonical.project,rows,
  evidence_kind:'manual_self_report',independent_execution_verified:false,customer_acceptance:false,external_effect:false,publish_authorized:false,execution_authorized:false};
}
const labels=Object.freeze({unchecked:'Noch nicht geprüft',pass:'Bestanden · eigene Beobachtung',fail:'Nicht bestanden · eigene Beobachtung'});
const escape=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function observationHtml(receipt){
 const counts=Object.fromEntries(statuses.map(status=>[status,receipt.rows.filter(row=>row.status===status).length]));
 // Only a suggested next-work order: never create or complete tasks from manual statuses.
 const nextAction=Object.freeze({
  fail:'Beobachtete Abweichung nachstellen, Korrekturbedarf klären und erneut prüfen.',
  unchecked:'Testdaten und Freigabe klären; Prüfung und Nachweis anschließend dokumentieren.',
  pass:'Vorgesehenen Nachweis gegenprüfen; Ergebnis zur gemeinsamen Entscheidung vorlegen.'
 });
 const followup=['fail','unchecked','pass'].flatMap(status=>receipt.rows.filter(row=>row.status===status).map(row=>'<li data-status="'+status+'"><strong>'+escape(row.title)+'</strong> – '+escape(nextAction[status])+'</li>')).join('');
 const cards=receipt.rows.map(row=>'<article><div class="card-top"><h2>'+escape(row.title)+'</h2><span class="badge '+row.status+'">'+escape(labels[row.status])+'</span></div><p class="label">Ausgewählter Testvorschlag</p><p>'+escape(row.action)+'</p><p class="label">Vorgesehener Nachweis</p><p>'+escape(row.evidence)+'</p><p class="label">Eigene Beobachtung</p><p class="note">'+escape(row.note||'Noch keine Beobachtung erfasst.')+'</p></article>').join('');
 return '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; script-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;; img-src &#39;none&#39;; frame-src &#39;none&#39;; connect-src &#39;none&#39;; object-src &#39;none&#39;; base-uri &#39;none&#39;; form-action &#39;none&#39;"><title>MASCHINE OS | Eigene Pilotbeobachtungen</title><style>'+
 ':root{font:16px/1.45 system-ui,sans-serif;color:#142d34;background:#edf3f1;--teal:#165d5d;--line:#c0d0cf}*{box-sizing:border-box}body{margin:0}main{max-width:900px;margin:auto;padding:clamp(12px,4vw,36px)}header{background:#102d32;color:#fff;padding:22px;border-radius:12px}h1{font-size:clamp(25px,4vw,38px);line-height:1.15;margin:6px 0}.kicker{color:#9fe2d7;font-weight:650;font-size:.8rem;letter-spacing:.08em;text-transform:uppercase}.summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0}.summary div{border:1px solid var(--line);background:white;border-radius:8px;padding:8px;overflow-wrap:anywhere}.summary strong{font-size:1.3rem;display:block}.caution{border-left:4px solid #c19152;background:#fff3df;padding:10px}.followup{border:1px solid var(--line);border-radius:8px;background:white;padding:10px;margin:10px 0}.followup ol{margin:5px 0 0;padding-left:22px}.followup li{padding:2px 0;overflow-wrap:anywhere}article{border:1px solid var(--line);border-radius:8px;background:white;padding:12px;margin:10px 0;overflow-wrap:anywhere}.card-top{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;flex-wrap:wrap}h2{font-size:1.15em;margin:0}.label{font-weight:700;font-size:.8em;color:#466167;margin:8px 0 2px}p{margin:4px 0}.badge{font-size:.84em;border:1px solid #8a9b9b;border-radius:5px;padding:4px 7px}.pass{background:#dcefe9}.fail{background:#ffe5de}.unchecked{background:#edf1f1}.note{border-left:3px solid #65a69a;padding-left:9px;white-space:pre-wrap}footer{margin-top:12px;color:#466167}.hash{overflow-wrap:anywhere;font-size:.8em}summary{cursor:pointer;color:var(--teal)}@media(max-width:500px){.summary{grid-template-columns:1fr}}@media print{:root{background:white;color:#142d34;font-size:10pt;line-height:1.25}main{padding:0;max-width:none}header{background:white;color:#142d34;border-top:3px solid #165d5d;padding:4px 0;border-radius:0}header .kicker{color:#165d5d;font-size:8pt}h1{font-size:21pt}h2{font-size:12pt}.summary{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin:6px 0}.summary div{padding:5px}.summary strong{font-size:12pt}.caution{background:white;padding:5px}.badge{font-size:8.5pt;padding:2px 4px}.followup{padding:6px;margin:6px 0;break-inside:avoid}.followup ol{margin:3px 0 0;padding-left:16px}.followup li{padding:1px 0}article{padding:6px;margin:6px 0;break-inside:avoid}p{margin:2px 0}.label{margin-top:4px}.provenance{display:none!important}@page{size:A4;margin:12mm}}'+
 '</style></head><body><main><header><p class="kicker">MASCHINE OS / lokale Prüfbeobachtungen</p><h1>Eigene Pilotbeobachtungen</h1><p>'+escape(PILOT_CRM_PROJECTS[receipt.project])+'</p></header>'+
 '<p class="caution"><strong>Manuelle Selbstauskunft.</strong> Status und Notizen wurden selbst eingetragen, nicht unabhängig geprüft. Kein Ausführungsnachweis, keine Kundenabnahme und keine Freigabe zur Produktion.</p>'+
 '<section class="summary" aria-label="Manuell erfasster Prüfstand"><div><strong>'+counts.pass+'</strong>Bestanden (selbst erfasst)</div><div><strong>'+counts.fail+'</strong>Nicht bestanden (selbst erfasst)</div><div><strong>'+counts.unchecked+'</strong>Noch nicht geprüft</div></section>'+'<section class="followup" aria-label="Vorgeschlagene nächste Schritte"><h2>Vorgeschlagene nächste Schritte</h2><p>Nach selbst erfasstem Status priorisiert; keine Aufgaben erstellt oder abgeschlossen.</p><ol>'+followup+'</ol></section>'+cards+
 '<footer><p>Zuständigkeiten, Prüftermine und Freigaben gemeinsam klären. Dieses Dokument wurde lokal erstellt; nichts versendet.</p><details class="provenance"><summary>Technische Zuordnung zum Pilotplan (nicht Teil der Druckfassung)</summary><p class="hash">SHA-256: '+receipt.source_sha256+'</p><p>Hash des Plans, keine Signatur oder Ausführungsbestätigung. Technischen JSON-Nachweis getrennt aufbewahren.</p></details></footer></main></body></html>';
}
export async function makePilotObservationReport(source,observations){
 const receipt=await makePilotObservationReceipt(source,observations);
 return {receipt,html:observationHtml(receipt)};
}
export function wirePilotObservations(root,result,getCurrent,guard){
 const panel=root.createElement('section'),status=root.createElement('p'),rows=root.createElement('div'),button=root.createElement('button'),report=root.createElement('button'),title=root.createElement('h3'),help=root.createElement('p');
 panel.id='pilot-observations';panel.hidden=true;title.textContent='Eigene Pilotbeobachtungen dokumentieren (optional)';
 help.textContent='Nur tatsächlich beobachtete Testdaten eintragen. Angaben sind manuell, nicht unabhängig geprüft und keine Abnahme. Keine vertraulichen oder personenbezogenen Daten; es wird nichts versendet.';
 status.id='pilot-observation-status';status.setAttribute('role','status');button.type='button';button.disabled=true;button.id='pilot-observation-download';button.className='action secondary';button.textContent='Technischen Nachweis als JSON herunterladen';
 report.id='pilot-observation-report';report.type='button';report.className='action';report.disabled=true;report.textContent='Prüfbeobachtungen herunterladen (HTML / Druck)';
 rows.id='pilot-observation-rows';panel.append(title,help,rows,report,button,status);result.append(panel);
 let source=null,controls=[],revision=0;
 function clear(){revision++;source=null;controls=[];rows.replaceChildren();panel.hidden=true;button.disabled=report.disabled=true;status.textContent='';}
 function read(){return controls.map(({id,state,note})=>({id,status:state.value,note:note.value.trim()}));}
 function fresh(){const current=getCurrent();return source!==null&&current!==null&&guard()&&JSON.stringify(current)===JSON.stringify(source);}
 function update(){revision++;status.textContent='';try{localPilotObservations(source,read());button.disabled=report.disabled=false;}catch{button.disabled=report.disabled=true;}}
 function load(value){
  clear();if(!value||!value.scope)return;
  source=pilotClientSource(value);const tests=pilotScopeTests(source.scope);if(!tests.length)return;panel.hidden=false;
  for(const test of tests){
   const f=root.createElement('fieldset'),l=root.createElement('legend'),label=root.createElement('label'),state=root.createElement('select'),noteLabel=root.createElement('label'),note=root.createElement('textarea');
   l.textContent=test.title;label.textContent='Beobachteter Status';noteLabel.textContent='Konkrete Beobachtung (max. 400 Zeichen)';note.maxLength=400;note.dataset.pilotObservationNote=test.id;state.dataset.pilotObservationStatus=test.id;
   for(const [value,text] of [['unchecked','Noch nicht geprüft'],['pass','Bestanden (eigene Beobachtung)'],['fail','Nicht bestanden (eigene Beobachtung)']]){const opt=root.createElement('option');opt.value=value;opt.textContent=text;state.append(opt);}
   label.append(state);noteLabel.append(note);f.append(l,label,noteLabel);rows.append(f);controls.push({id:test.id,state,note});state.addEventListener('change',update);note.addEventListener('input',update);
  }
  update();
 }
 async function save(format){
  if(!fresh())return;const version=revision, snapshot=read(),original=source;button.disabled=report.disabled=true;
  const stillCurrent=()=>version===revision&&fresh()&&JSON.stringify(read())===JSON.stringify(snapshot);
  try{
   const output=await makePilotObservationReport(original,snapshot);if(!stillCurrent())return;
   const html=format==='html',a=root.createElement('a'),u=URL.createObjectURL(new Blob([html?output.html:JSON.stringify(output.receipt,null,2)],{type:html?'text/html;charset=utf-8':'application/json;charset=utf-8'}));a.href=u;a.download='MASCHINE-OS-Pilotbeobachtungen.'+(html?'html':'json');a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);status.textContent='Eigene Beobachtungen lokal gesichert. Keine Abnahme oder Ausführung bestätigt.';
  }catch(e){if(stillCurrent())status.textContent=e instanceof Error?e.message:'Datei nicht erstellt.';}
  finally{if(stillCurrent())button.disabled=report.disabled=false;}
 }
 button.onclick=()=>save('json');report.onclick=()=>save('html');
 return {clear,load};
}
