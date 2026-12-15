import {generatePage,validatePage,example,exportProject,importProject} from './website-builder.mjs';
const $=id=>document.getElementById(id),form=$('page-form');
let current=null,html='',previewUrl=null;
const status=t=>{$('builder-status').textContent=t};
function invalidate(){current=null;html='';$('preview').removeAttribute('src');if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}$('download-html').disabled=$('download-project').disabled=true;}
function collect(){const data=Object.fromEntries(new FormData(form));data.benefits=data.benefits.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);return validatePage(data);}
function fill(v){for(const [k,val] of Object.entries(v))form.elements.namedItem(k).value=Array.isArray(val)?val.join('\n'):val;invalidate();}
function render(){try{const next=collect(),markup=generatePage(next);invalidate();current=next;html=markup;previewUrl=URL.createObjectURL(new Blob([markup],{type:'text/html;charset=utf-8'}));$('preview').src=previewUrl;$('download-html').disabled=$('download-project').disabled=false;status('HTML-Entwurf erstellt. Vorschau und Dateien verfügbar. Nicht veröffentlicht.');}catch{invalidate();status('Eingaben prüfen: Textgrenzen und drei bis fünf Vorteile beachten.');}}
function download(name,data,type){const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
form.addEventListener('submit',e=>{e.preventDefault();render();});form.addEventListener('input',()=>{invalidate();status('Eingaben geändert. Bitte neu erzeugen.');});
$('load-page-demo').addEventListener('click',()=>{if(!confirm('Eingaben durch Beispiel ersetzen?'))return;fill(example());render();});
$('download-html').addEventListener('click',()=>{if(current)download('landingpage-entwurf.html',html,'text/html;charset=utf-8');});
$('download-project').addEventListener('click',()=>{if(current)download('landingpage-projekt.json',exportProject(current),'application/json');});
$('import-project').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>20000)throw Error();const v=importProject(await f.text());if(!confirm('Eingaben durch Projekt ersetzen?'))return;fill(v);render();}catch{status('Projektdatei ungültig. Eingaben unverändert.');}finally{e.target.value='';}});
fill(example());render();
