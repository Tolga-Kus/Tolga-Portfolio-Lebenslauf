// Customer pilot: local-only UI; reuse the existing deterministic website generator.
import {generatePage,exportProject} from '../programs/website-builder.mjs';
export const STATIONS=Object.freeze({
 orientation:{n:'01',title:'Den passenden Einstieg finden',text:'Eine Übersicht hilft Interessierten, die nächsten Schritte zu verstehen.',items:['Weiterbildungsziel auswählen','Kursübersicht öffnen','Beratung vorbereiten'],next:'Nächster Schritt: Lernformate.'},
 formats:{n:'02',title:'Lernen im passenden Format',text:'Beispielhafte Lernformate machen Unterschiede verständlich, ohne ein bestehendes LMS zu ersetzen.',items:['Selbstlernphase entdecken','Live-Unterricht verstehen','Begleitende Übungen einordnen'],next:'Nächster Schritt: Beratung.'},
 consultation:{n:'03',title:'Die richtigen Fragen vorbereiten',text:'Die Lernreise endet mit einer strukturierten Vorbereitung auf eine Beratung. Es wird nichts automatisch versendet.',items:['Ziel und Vorkenntnisse klären','Kursformat und Zeitbedarf vergleichen','Anfrage über den vorhandenen Kontaktbereich'],next:'Die Stationen bleiben jederzeit erneut aufrufbar.'}
});
const FOCUS=Object.freeze({professional:'Berufliche Weiterbildung',technical:'Technische Weiterbildung',language:'Sprachkurse'});
export function pilotInput(brand,focus){
 if(typeof brand!=='string'||!brand.trim()||brand.length>70||!Object.hasOwn(FOCUS,focus))throw Error('Bitte Beispielname und Schwerpunkt prüfen.');
 const label=FOCUS[focus];
 return {brand:brand.trim(),audience:'Bildungsträger und Weiterbildungseinrichtungen',headline:label+' erlebbar machen.',subheadline:'Ein digitaler Einstieg in Kursorientierung, Lernformate und Beratung.',problem:'Interessierte benötigen verständliche Informationen, bevor sie sich für eine Weiterbildung entscheiden. Der individuelle Bedarf wird im Gespräch geprüft.',solution:'Eine visuelle Lernreise mit drei Stationen ergänzt die vorhandenen Kursinformationen. Keine Ablösung eines LMS.',offer:'Individueller Pilot: responsive Landingpage, Konzept für einen virtuellen Raum mit 2D-Alternative, bis zu drei Lernstationen, HTML-Übergabe und Abnahme. Umfang und Preis separat vereinbaren.',cta:'Pilot ansehen',theme:'forest',layout:'funnel',benefits:['Kursorientierung verständlich darstellen','Lernformate vergleichen','Beratung vorbereiten']};
}
export function attachPilot(doc){
 const $=id=>doc.getElementById(id);
 const visited=new Set(['orientation']);
 let current=null;
 for(const button of doc.querySelectorAll('[data-station]'))button.addEventListener('click',()=>{
  const key=button.dataset.station;if(!Object.hasOwn(STATIONS,key))return;
  const s=STATIONS[key];visited.add(key);
  for(const b of doc.querySelectorAll('[data-station]'))b.setAttribute('aria-pressed',String(b===button));
  $('station-number').textContent='STATION '+s.n;$('station-title').textContent=s.title;$('station-text').textContent=s.text;$('station-next').textContent=s.next;
  $('station-items').replaceChildren(...s.items.map(text=>{const li=doc.createElement('li');li.textContent=text;return li;}));
  const progress=$('journey-progress'),fraction=visited.size+' von 3',description=fraction+' Stationen besucht';
  progress.value=visited.size;progress.textContent=fraction;progress.setAttribute('aria-valuetext',description);$('journey-label').textContent=description;
 });
 const invalidate=()=>{current=null;$('pilot-download').disabled=$('pilot-project-download').disabled=true;$('pilot-preview').hidden=true;$('pilot-preview').removeAttribute('srcdoc');$('pilot-status').textContent='Eingaben geändert. Bitte Vorschau neu erstellen.';};
 for(const event of ['input','change','reset'])$('pilot-form').addEventListener(event,invalidate);
 $('pilot-form').addEventListener('submit',e=>{
  e.preventDefault();invalidate();
  try{const input=pilotInput($('pilot-brand').value,$('pilot-focus').value);current={html:generatePage(input),project:exportProject(input)};$('pilot-preview').srcdoc=current.html;$('pilot-preview').hidden=false;$('pilot-download').disabled=$('pilot-project-download').disabled=false;$('pilot-status').textContent='Lokaler Entwurf erstellt. Keine Veröffentlichung oder Übertragung.';}
  catch{$('pilot-status').textContent='Entwurf konnte nicht erstellt werden. Bitte Eingaben prüfen.';}
 });
 const download=(kind)=>{
  if(!current)return;
  // Even if an input was changed without an input/change event, never export a stale document.
  try{if(exportProject(pilotInput($('pilot-brand').value,$('pilot-focus').value))!==current.project){invalidate();return;}}catch{invalidate();return;}
  const project=kind==='project';
  const url=URL.createObjectURL(new Blob([project?current.project:current.html],{type:project?'application/json':'text/html;charset=utf-8'}));
  const a=doc.createElement('a');a.href=url;a.download=project?'maschine-os-lernraum-projekt.json':'maschine-os-lernraum-entwurf.html';doc.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 $('pilot-download').addEventListener('click',()=>download('html'));
 $('pilot-project-download').addEventListener('click',()=>download('project'));
}
if(typeof document!=='undefined')attachPilot(document);
