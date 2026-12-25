import {ExpandImageEffect} from './expand.mjs';
import {wirePilotRoi} from './roi.mjs';
import {wireAdvisorHandoff} from '../visitor-ai/advisor.mjs';
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
if(window.gsap&&window.Flip&&window.ScrollTrigger&&!reduced.matches&&matchMedia('(min-width:851px)').matches){gsap.registerPlugin(Flip,ScrollTrigger);for(const el of document.querySelectorAll('[data-expand-1]')){const img=el.querySelector('img');img.decode().catch(()=>{}).then(()=>{new ExpandImageEffect(el);document.documentElement.dataset.imageExpansion='ready'}).catch(e=>console.warn('image expansion fallback',e))}}
const form=document.querySelector('#pilot-form');if(form){const q=new URLSearchParams(location.search);for(const k of ['branche','projekt'])if(q.has(k)&&[...form.elements[k].options].some(o=>o.value===q.get(k)))form.elements[k].value=q.get(k);
 const result=document.querySelector('#pilot-result'),brief=document.querySelector('#brief'),status=document.querySelector('#brief-status');
 const copy=document.querySelector('#brief-copy'),download=document.querySelector('#brief-download');
 let saved=null,revision=0;
 const currentRoi=wirePilotRoi(form,document,invalidate);
 let currentAdvisor=()=>null;try{currentAdvisor=wireAdvisorHandoff(form,document,q,sessionStorage,invalidate)}catch{}
 function currentBrief(){
  const f=form.elements,selected=k=>f[k].selectedOptions[0]?.value?f[k].selectedOptions[0].textContent:'Noch offen';
  if(!form.checkValidity())return null;
  for(const key of ['volumen','minuten']){
   const field=f[key];
   if(field.value!==''&&(!Number.isFinite(field.valueAsNumber)||field.valueAsNumber<0||
       (key==='volumen'&&!Number.isSafeInteger(field.valueAsNumber))))return null;
  }
  const calculation=currentRoi(),advisorNote=currentAdvisor();
  return ['MASCHINE OS – Unverbindlicher Pilotbrief','Branche: '+selected('branche'),'Projekt: '+selected('projekt'),'Vorgänge/Monat: '+(f.volumen.value||'Noch zu messen'),'Minuten/Vorgang: '+(f.minuten.value||'Noch zu messen'),'Ausgangsproblem: '+(f.problem.value.trim()||'Noch zu definieren'),'Ziel: '+(f.ziel.value.trim()||'Noch zu definieren'),...(calculation?[calculation]:[]),...(!calculation&&advisorNote?[advisorNote]:[]),'Nächster Schritt: Testdaten, Verantwortlichkeiten, Erfolgskriterien und Freigaben gemeinsam festlegen.'].join('\n\n');
 }
 function invalidate(){
  const hadBrief=saved!==null;
  saved=null;revision++;brief.value='';result.hidden=true;copy.disabled=true;download.disabled=true;
  if(hadBrief)status.textContent='Eingaben geändert. Bitte Projektbrief neu erstellen.';
 }
 function verified(){
  if(saved===null)return null;
  if(currentBrief()!==saved||brief.value!==saved){invalidate();return null}
  return saved;
 }
 const onEdit=e=>{if(e.target.id!=='pilot-roi-file')invalidate();};
 form.addEventListener('input',onEdit);
 form.addEventListener('change',onEdit);
 form.addEventListener('reset',invalidate);
 form.addEventListener('submit',e=>{
  e.preventDefault();const next=currentBrief();
  if(next===null){invalidate();status.textContent='Bitte gültige Werte eingeben.';return}
  saved=next;revision++;brief.value=next;result.hidden=false;copy.disabled=false;download.disabled=false;
  status.textContent='Projektbrief lokal erstellt. Noch nicht versendet.';
  result.scrollIntoView({block:'start',behavior:reduced.matches?'auto':'smooth'});
 });
 copy.onclick=async()=>{
  const text=verified(),version=revision;if(text===null)return;
  try{await navigator.clipboard.writeText(text);if(revision===version&&verified()===text)status.textContent='Kopiert.'}
  catch{if(revision===version&&verified()===text){brief.select();status.textContent='Text ausgewählt. Bitte manuell kopieren.'}}
 };
 download.onclick=()=>{
  const text=verified();if(text===null)return;
  const a=document.createElement('a'),u=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
  a.href=u;a.download='MASCHINE-OS-Pilotbrief.txt';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
 };
}
