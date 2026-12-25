import {pilotClientSource} from './pilot-client-report.mjs';
import {pilotScopeTests} from './pilot-scope.mjs';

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
export function wirePilotObservations(root,result,getCurrent,guard){
 const panel=root.createElement('section'),status=root.createElement('p'),rows=root.createElement('div'),button=root.createElement('button'),title=root.createElement('h3'),help=root.createElement('p');
 panel.id='pilot-observations';panel.hidden=true;title.textContent='Eigene Pilotbeobachtungen dokumentieren (optional)';
 help.textContent='Nur tatsächlich beobachtete Testdaten eintragen. Angaben sind manuell, nicht unabhängig geprüft und keine Abnahme. Keine vertraulichen oder personenbezogenen Daten; es wird nichts versendet.';
 status.id='pilot-observation-status';status.setAttribute('role','status');button.type='button';button.disabled=true;button.id='pilot-observation-download';button.className='action secondary';button.textContent='Eigene Prüfbeobachtungen als JSON herunterladen';
 rows.id='pilot-observation-rows';panel.append(title,help,rows,button,status);result.append(panel);
 let source=null,controls=[],revision=0;
 function clear(){revision++;source=null;controls=[];rows.replaceChildren();panel.hidden=true;button.disabled=true;status.textContent='';}
 function read(){return controls.map(({id,state,note})=>({id,status:state.value,note:note.value.trim()}));}
 function fresh(){const current=getCurrent();return source!==null&&current!==null&&guard()&&JSON.stringify(current)===JSON.stringify(source);}
 function update(){revision++;status.textContent='';try{localPilotObservations(source,read());button.disabled=false;}catch{button.disabled=true;}}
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
 button.onclick=async()=>{
  if(!fresh())return;const version=revision, snapshot=read(),original=source;button.disabled=true;
  const stillCurrent=()=>version===revision&&fresh()&&JSON.stringify(read())===JSON.stringify(snapshot);
  try{
   const receipt=await makePilotObservationReceipt(original,snapshot);if(!stillCurrent())return;
   const a=root.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify(receipt,null,2)],{type:'application/json;charset=utf-8'}));a.href=u;a.download='MASCHINE-OS-Pilotbeobachtungen.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);status.textContent='Eigene Beobachtungen lokal gesichert. Keine Abnahme oder Ausführung bestätigt.';
  }catch(e){if(stillCurrent())status.textContent=e instanceof Error?e.message:'Datei nicht erstellt.';}
  finally{if(stillCurrent())button.disabled=false;}
 };
 return {clear,load};
}
