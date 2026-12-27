import {ExpandImageEffect} from './expand.mjs';
import {wirePilotRoi} from './roi.mjs';
import {PILOT_CRM_KEY,pilotCrmProjection,makePilotCrmReceipt} from './pilot-crm-transfer.mjs';
import {wireAdvisorHandoff} from '../visitor-ai/advisor.mjs';
import {wireQrPilotReceipt} from './pilot-qr-reference.mjs';
import {pilotClientSource,createPilotClientReport} from './pilot-client-report.mjs';
import {wirePilotScope,formatPilotScope} from './pilot-scope.mjs';
import {wirePilotObservations} from './pilot-observations.mjs';
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
if(window.gsap&&window.Flip&&window.ScrollTrigger&&!reduced.matches&&matchMedia('(min-width:851px)').matches){gsap.registerPlugin(Flip,ScrollTrigger);for(const el of document.querySelectorAll('[data-expand-1]')){const img=el.querySelector('img');img.decode().catch(()=>{}).then(()=>{new ExpandImageEffect(el);document.documentElement.dataset.imageExpansion='ready'}).catch(e=>console.warn('image expansion fallback',e))}}
const form=document.querySelector('#pilot-form');if(form){const q=new URLSearchParams(location.search);for(const k of ['branche','projekt'])if(q.has(k)&&[...form.elements[k].options].some(o=>o.value===q.get(k)))form.elements[k].value=q.get(k);
 const result=document.querySelector('#pilot-result'),brief=document.querySelector('#brief'),status=document.querySelector('#brief-status');
 const copy=document.querySelector('#brief-copy'),download=document.querySelector('#brief-download'),transfer=document.querySelector('#brief-crm-transfer');
 const report=document.querySelector('#brief-report'),reportStatus=document.querySelector('#brief-report-status');
 let saved=null,revision=0,observations=null;
 const currentRoi=wirePilotRoi(form,document,invalidate);
 const currentQr=wireQrPilotReceipt(form,document,invalidate);
 const currentScope=wirePilotScope(form,document,invalidate);
 observations=wirePilotObservations(document,result,currentClientSource,()=>verified()!==null);
 let currentAdvisor=()=>null;try{currentAdvisor=wireAdvisorHandoff(form,document,q,sessionStorage,invalidate)}catch{}
 function currentBrief(){
  const f=form.elements,selected=k=>f[k].selectedOptions[0]?.value?f[k].selectedOptions[0].textContent:'Noch offen';
  if(!form.checkValidity())return null;
  for(const key of ['volumen','minuten']){
   const field=f[key];
   if(field.value!==''&&(!Number.isFinite(field.valueAsNumber)||field.valueAsNumber<0||
       (key==='volumen'&&!Number.isSafeInteger(field.valueAsNumber))))return null;
  }
  const calculation=currentRoi(),advisorNote=currentAdvisor(),qrNote=currentQr(),scopeNote=formatPilotScope(currentScope());
  return ['MASCHINE OS – Unverbindlicher Pilotbrief','Branche: '+selected('branche'),'Projekt: '+selected('projekt'),'Vorgänge/Monat: '+(f.volumen.value||'Noch zu messen'),'Minuten/Vorgang: '+(f.minuten.value||'Noch zu messen'),'Ausgangsproblem: '+(f.problem.value.trim()||'Noch zu definieren'),'Ziel: '+(f.ziel.value.trim()||'Noch zu definieren'),...(calculation?[calculation]:[]),...(!calculation&&advisorNote?[advisorNote]:[]),...(qrNote?[qrNote]:[]),...(scopeNote?[scopeNote]:[]),'Nächster Schritt: Testdaten, Verantwortlichkeiten, Erfolgskriterien und Freigaben gemeinsam festlegen.'].join('\n\n');
 }
 function invalidate(){
  const hadBrief=saved!==null;
  saved=null;revision++;observations?.clear();brief.value='';result.hidden=true;copy.disabled=true;download.disabled=true;if(transfer)transfer.disabled=true;if(report)report.disabled=true;if(reportStatus)reportStatus.textContent='';
  if(hadBrief)status.textContent='Eingaben geändert. Bitte Projektbrief neu erstellen.';
 }
 function verified(){
  if(saved===null)return null;
  if(currentBrief()!==saved||brief.value!==saved){invalidate();return null}
  return saved;
 }
 function currentCrmSource(){try{const f=form.elements;return pilotCrmProjection({sector:f.branche.value,project:f.projekt.value,volume:f.volumen.value===''?null:f.volumen.valueAsNumber,before:f.minuten.value===''?null:f.minuten.valueAsNumber,roi:currentRoi.packet?.()??null});}catch{return null;}}
 function currentClientSource(){try{const f=form.elements;return pilotClientSource({sector:f.branche.value,project:f.projekt.value,volume:f.volumen.value===''?null:f.volumen.valueAsNumber,before:f.minuten.value===''?null:f.minuten.valueAsNumber,roi:currentRoi.packet?.()??null,problem:f.problem.value.trim(),goal:f.ziel.value.trim(),qr:currentQr.raw?.()??null,scope:currentScope()});}catch{return null;}}
 const onEdit=e=>{if(!['pilot-roi-file','pilot-qr-file'].includes(e.target.id))invalidate();};
 form.addEventListener('input',onEdit);
 form.addEventListener('change',onEdit);
 form.addEventListener('reset',invalidate);
 form.addEventListener('submit',e=>{
  e.preventDefault();const next=currentBrief();
  if(next===null){invalidate();status.textContent='Bitte gültige Werte eingeben.';return}
  saved=next;revision++;brief.value=next;result.hidden=false;copy.disabled=false;download.disabled=false;
  if(transfer)transfer.disabled=!currentCrmSource();
  if(report){report.disabled=!currentClientSource();reportStatus.textContent=report.disabled?'Für die Kundenfassung Branche, Projekt sowie Ausgangslage und Ziel (je 1–400 Zeichen, ohne Kontaktangaben) prüfen. Der technische TXT-Entwurf bleibt verfügbar.':'Kundenfassung als HTML öffnen und im Browser drucken oder als PDF speichern.';}
  observations.load(currentClientSource());
  status.textContent='Projektbrief lokal erstellt. Noch nicht versendet.'+(transfer?.disabled?' Für CRM-Übernahme Branche, Projektbereich und gültige begrenzte Werte wählen.':'');
  result.scrollIntoView({block:'start',behavior:reduced.matches?'auto':'smooth'});
 });
 copy.onclick=async()=>{
  const text=verified(),version=revision;if(text===null)return;
  try{await navigator.clipboard.writeText(text);if(revision===version&&verified()===text)status.textContent='Kopiert.'}
  catch{if(revision===version&&verified()===text){brief.select();status.textContent='Text ausgewählt. Bitte manuell kopieren.'}}
 };
 if(transfer)transfer.onclick=async()=>{
  const text=verified(),source=currentCrmSource(),version=revision;if(text===null||source===null)return;
  transfer.disabled=true;
  try{
   const id=globalThis.crypto.randomUUID(),packet=await makePilotCrmReceipt(source,id,Date.now());
   if(revision!==version||verified()!==text||JSON.stringify(currentCrmSource())!==JSON.stringify(source))return;
   if(Date.now()-packet.createdAt>120000)throw Error('expired');
   const raw=JSON.stringify(packet);sessionStorage.setItem(PILOT_CRM_KEY,raw);
   if(sessionStorage.getItem(PILOT_CRM_KEY)!==raw)throw Error('storage');
   status.textContent='Übertragene Auswahl lokal vorbereitet; CRM-Prüfung folgt.';
   location.assign('../programs/crm.html?pilot='+encodeURIComponent(id));
  }catch{if(revision===version)status.textContent='CRM-Übergabe nicht erstellt. Lokaler Sitzungspeicher oder Prüfumgebung nicht verfügbar; Projektbrief bleibt erhalten.';}
  finally{if(revision===version&&saved!==null)transfer.disabled=!currentCrmSource();}
 };
 if(report)report.onclick=async()=>{
  const text=verified(),source=currentClientSource(),version=revision;if(text===null||source===null)return;
  const fresh=()=>revision===version&&verified()===text&&JSON.stringify(currentClientSource())===JSON.stringify(source);report.disabled=true;
  try{const out=await createPilotClientReport(source);if(!fresh())return;const a=document.createElement('a'),u=URL.createObjectURL(new Blob([out.html],{type:'text/html;charset=utf-8'}));a.href=u;a.download='MASCHINE-OS-Kunden-Pilotbrief.html';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);reportStatus.textContent='Kundenfassung lokal gesichert. Nichts wurde versendet.';}
  catch(err){if(fresh())reportStatus.textContent=err instanceof Error?err.message:'Kundenfassung nicht erstellt.';}
  finally{if(fresh())report.disabled=false;}
 };
 download.onclick=()=>{
  const text=verified();if(text===null)return;
  const a=document.createElement('a'),u=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
  a.href=u;a.download='MASCHINE-OS-Pilotbrief.txt';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
 };
}
