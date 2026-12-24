import {parseTemplate} from '../jarvis/template.mjs';
import {prospectTemplates,renderPremiumProspect} from '../jarvis/prospect-brief.mjs';
const $=id=>document.getElementById(id),form=$('brief'),frame=$('preview'),status=$('status'),review=$('review'),fields=form.elements;
let epoch=0,prepared=null,registry=null,previewUrl=null;
for(const [id,label] of Object.entries(prospectTemplates)){const o=document.createElement('option');o.value=id;o.textContent=label;fields.template.append(o)}
function clearPreview(){
 epoch++;prepared=null;frame.hidden=true;frame.removeAttribute('src');if(previewUrl!==null){URL.revokeObjectURL(previewUrl);previewUrl=null;}review.checked=false;review.disabled=true;$('html').disabled=$('json').disabled=true;$('facts-label').textContent='Noch kein Entwurf.';
}
function applyMode(){const research=fields.mode.value==='public-source';$('sources').hidden=!research;fields.officialUrl.required=fields.checkedOn.required=research}
function readBrief(){
 const mode=fields.mode.value,source=mode==='public-source';
 const services=fields.services.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map(line=>{
  if(source){const parts=line.split('|');if(parts.length!==2)throw Error('Pro Leistung genau einen Leistungsnamen und eine offizielle Quelle mit | trennen.');return {label:parts[0].trim(),sourceUrl:parts[1].trim()}}
  return {label:line,sourceUrl:''};
 });
 return {mode,template:fields.template.value,name:fields.name.value.trim(),officialUrl:source?fields.officialUrl.value.trim():'',checkedOn:source?fields.checkedOn.value:'',services};
}
const root=new URL('../../design-engine/',location.href);
async function get(url){const res=await fetch(url,{credentials:'omit',cache:'no-store',redirect:'error'});if(!res.ok)throw Error('Designquelle nicht geladen.');return res}
const cache=new Map();
async function load(id){
 if(!Object.hasOwn(prospectTemplates,id))throw Error('Vorlage nicht installiert.');
 if(!cache.has(id)){
 const task=get(new URL('../jarvis/sources/'+id+'.txt',location.href)).then(r=>r.text()).then(s=>parseTemplate(id,s));
 cache.set(id,task);task.catch(()=>cache.delete(id));
 }
 return cache.get(id);
}
form.addEventListener('input',()=>{clearPreview();applyMode();status.textContent='Briefing geändert; Entwurf bitte erneut erzeugen.'});
form.onsubmit=async e=>{
 e.preventDefault();clearPreview();const ticket=epoch;status.textContent='Design und Quellenangaben werden geprüft …';
 try{
 const input=readBrief();registry??=await get(new URL('registry.json',root)).then(r=>r.json());
 const template=input.template==='isle-thorne'?null:await load(input.template);const result=renderPremiumProspect(input,registry,template?new Map([[input.template,template]]):new Map(),root.href);
 let html=result.html;
 const fonts=[...new Set(html.match(/https:\/\/maschine-os-portfolio-preview\.onrender\.com\/design-engine\/fonts\/[\w.-]+\.woff2/g)||[])];
 for(const url of fonts){const response=await get(url);const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;response.blob().then(x=>reader.readAsDataURL(x)).catch(reject)});html=html.replaceAll(url,data);if(ticket!==epoch)return;}
 if(ticket!==epoch)return;
 // A srcdoc document inherits the parent URL as its fallback base, so fragment links\n // can navigate to the public Studio instead of the private draft. A sandboxed Blob\n // document has its own URL; its existing CSP, scripts and opaque origin stay intact.\n previewUrl=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));\n frame.src=previewUrl;frame.hidden=false;prepared=result;review.disabled=false;
 $('facts-label').textContent=result.facts.name+' · '+prospectTemplates[result.facts.template]+' · '+(result.facts.mode==='synthetic'?'Fiktives Muster':'Öffentlich recherchierte Angaben – fachlich prüfen')+' · Designquelle '+result.designSource.commit.slice(0,12);
 status.textContent=input.template==='isle-thorne'?'Shop-Designstudie erzeugt. Test-Anfragekorb ist lokal funktionsfähig, keine Bestellung oder Zahlung.':'Native animierte Designstudie erzeugt. Leistungen, räumlicher Scroll-Effekt und lokaler Testfall sind verfügbar; kein Versand. Nach Prüfung kann der Entwurf lokal exportiert werden.';
 }catch(err){if(ticket===epoch){clearPreview();status.textContent=String(err.message||'Entwurf fehlgeschlagen.').slice(0,180)}}
};
$('new').onclick=()=>{clearPreview();form.reset();applyMode();status.textContent='Neuer Kunde. Voriger Entwurf und Freigabe verworfen.';fields.name.focus()};
review.onchange=()=>{$('html').disabled=$('json').disabled=!prepared||!review.checked};
function download(kind){
 if(!prepared||!review.checked)return;
 const html=kind==='html',offline=prepared.html.replace(/<link rel="preload"[^>]*as="font"[^>]*>/g,'').replace(/@font-face\s*\{[^}]*\}/g,'').replace("font-src https://maschine-os-portfolio-preview.onrender.com data:","font-src 'none'"),payload=html?offline:JSON.stringify({schemaVersion:prepared.schemaVersion,facts:prepared.facts,draft:prepared.draft,offer:prepared.offer,designSource:prepared.designSource,premium:prepared.premium,reviewedLocally:true,published:false},null,2);
 const url=URL.createObjectURL(new Blob([payload],{type:html?'text/html;charset=utf-8':'application/json;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=html?'masch-prospect-entwurf.html':'masch-prospect-briefing.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('html').onclick=()=>download('html');$('json').onclick=()=>download('json');
function size(mobile){frame.classList.toggle('mobile',mobile);$('desktop').setAttribute('aria-pressed',String(!mobile));$('mobile').setAttribute('aria-pressed',String(mobile))}
$('desktop').onclick=()=>size(false);$('mobile').onclick=()=>size(true);
applyMode();
