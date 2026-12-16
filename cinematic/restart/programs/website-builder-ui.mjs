import {cinematicPresets,cinematicExample} from './cinematic-scenes.mjs';
import {generatePage,validatePage,example,exportProject,importProject} from './website-builder.mjs';
const $=id=>document.getElementById(id),form=$('page-form');
let current=null,html='',previewUrl=null;
const status=t=>{$('builder-status').textContent=t};
function invalidate(){current=null;html='';$('preview').removeAttribute('src');if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}$('download-html').disabled=$('download-project').disabled=true;}
// Only our escaped, CSP-restricted generated document is rendered. The iframe has
// allow-same-origin solely so the trusted parent can handle internal anchors;
// allow-scripts, allow-forms, popups and top navigation remain absent.
$('preview').addEventListener('load',()=>{
 const frame=$('preview');
 if(!current||!previewUrl||frame.src!==previewUrl)return;
 const doc=frame.contentDocument;
 if(!doc||doc.URL!==previewUrl)return;
 const allowed=new Set(['start','problem','loesung','vorteile','angebot']);
 doc.addEventListener('click',event=>{
  const link=event.target.closest?.('a[href]');
  if(!link)return;
  event.preventDefault();
  const href=link.getAttribute('href');
  if(!href?.startsWith('#')||!allowed.has(href.slice(1)))return;
  const target=doc.getElementById(href.slice(1));
  if(!target)return;
  for(const old of doc.querySelectorAll('[data-preview-active]'))old.removeAttribute('data-preview-active');
  target.setAttribute('data-preview-active','true');
  target.scrollIntoView({block:'start',behavior:'instant'});
 });
});
function collect(){const data=Object.fromEntries(new FormData(form));data.benefits=data.benefits.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);return validatePage(data);}
function fill(v){for(const [k,val] of Object.entries(v))form.elements.namedItem(k).value=Array.isArray(val)?val.join('\n'):val;invalidate();}
function render(){try{const next=collect(),markup=generatePage(next);invalidate();current=next;html=markup;previewUrl=URL.createObjectURL(new Blob([markup],{type:'text/html;charset=utf-8'}));$('preview').src=previewUrl;$('download-html').disabled=$('download-project').disabled=false;status('HTML-Entwurf erstellt. Vorschau und Dateien verfügbar. Nicht veröffentlicht.');}catch{invalidate();status('Eingaben prüfen: Textgrenzen und drei bis fünf Vorteile beachten.');}}
function download(name,data,type){const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
form.addEventListener('submit',e=>{e.preventDefault();render();});form.addEventListener('input',()=>{invalidate();status('Eingaben geändert. Bitte neu erzeugen.');});
$('load-page-demo').addEventListener('click',()=>{if(!confirm('Eingaben durch Beispiel ersetzen?'))return;fill(example());render();});
$('download-html').addEventListener('click',()=>{if(current)download('landingpage-entwurf.html',html,'text/html;charset=utf-8');});
$('download-project').addEventListener('click',()=>{if(current)download('landingpage-projekt.json',exportProject(current),'application/json');});
$('import-project').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>20000)throw Error();const v=importProject(await f.text());if(!confirm('Eingaben durch Projekt ersetzen?'))return;fill(v);render();}catch{status('Projektdatei ungültig. Eingaben unverändert.');}finally{e.target.value='';}});
const presetSelect=$('cinematic-preset');
for(const preset of cinematicPresets){
 const option=document.createElement('option');option.value=preset.id;option.textContent=preset.label;presetSelect.append(option);
 const layoutOption=document.createElement('option');layoutOption.value='cinematic-'+preset.id;layoutOption.textContent='Cinematic · '+preset.label;form.elements.namedItem('layout').append(layoutOption);
}
$('load-cinematic').addEventListener('click',()=>{if(!confirm('Eingaben durch Designvorlage ersetzen?'))return;fill(cinematicExample(presetSelect.value));render();});
fill(example());render();
