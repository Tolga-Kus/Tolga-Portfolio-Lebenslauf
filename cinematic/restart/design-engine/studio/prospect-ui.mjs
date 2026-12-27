import {parseTemplate} from '../jarvis/template.mjs';
import {prospectTemplates,renderPremiumProspect,galleryProspectBrief} from '../jarvis/prospect-brief.mjs';
const $=id=>document.getElementById(id),form=$('brief'),frame=$('preview'),status=$('status'),review=$('review'),fields=form.elements;
let epoch=0,prepared=null,registryTask=null;
for(const [id,label] of Object.entries(prospectTemplates)){const o=document.createElement('option');o.value=id;o.textContent=label;fields.template.append(o)}
const selection=galleryProspectBrief(location.search);
function applyGallerySelection(){
 if(!selection)return;
 fields.mode.value=selection.mode;
 fields.template.value=selection.template;
 fields.name.value=selection.name;
 fields.officialUrl.value=fields.checkedOn.value='';
 fields.services.value=selection.services.map(v=>v.label).join('\n');
}
// Preview-only adapter: srcdoc fragment URLs otherwise resolve against the parent Studio.
 // Serve no new URL and grant no network/origin permissions. The original export stays unchanged.
const localFragmentScript="(()=>{document.addEventListener('click',event=>{const link=event.target instanceof Element?event.target.closest('a[href^=\"#\"]'):null;if(!link)return;event.preventDefault();const id=link.getAttribute('href').slice(1);const target=document.getElementById(id);if(!target)return;if(!target.hasAttribute('tabindex'))target.setAttribute('tabindex','-1');target.focus({preventScroll:true});target.scrollIntoView({block:'start',behavior:'auto'});},true);})();";
const localFragmentHash='sha256-aM+vmB2+yCqa3WKkUaLoy9KZPo3+FfAkJ6hStNOTU6k=';
function withLocalFragmentNavigation(html){
 const directives=[...html.matchAll(/\bscript-src ([^;]+);/g)];
 if(directives.length!==1||html.split('</body>').length!==2)throw Error('Vorschau-Richtlinie nicht eindeutig.');
 const sources=directives[0][1].trim().split(/\s+/);
 const none=sources.length===1&&sources[0]==="'none'";
 if(!none&&!sources.every(s=>/^'sha256-[A-Za-z0-9+/]{43}='$/.test(s)))throw Error('Vorschau-Skriptrichtlinie unerwartet.');
 const directive='script-src '+(none?'':sources.join(' ')+' ')+"'"+localFragmentHash+"';";
 return html.replace(directives[0][0],directive).replace('</body>','<script data-mos-local-fragment>'+localFragmentScript+'</script></body>');
}
function clearPreview(){
 epoch++;prepared=null;frame.hidden=true;frame.removeAttribute('srcdoc');review.checked=false;review.disabled=true;$('html').disabled=$('json').disabled=true;$('facts-label').textContent='Noch kein Entwurf.';
}
function applyOriginalLink(){
 const id=fields.template.value,link=$('original-template'),info=$('original-info');
 const original=Object.hasOwn(prospectTemplates,id)&&id!=='isle-thorne';
 // Only the curated public design route; never copy a customer name, facts or query.
 info.hidden=!original;if(original)link.setAttribute('href','../../design-engine/branchen/'+id+'/');else link.removeAttribute('href');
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
const cache=new Map(),fontCache=new Map();
const fontQueue=[];let activeFontReads=0;
function queuedFontRead(work){
 return new Promise((resolve,reject)=>{
  fontQueue.push({work,resolve,reject});drainFonts();
 });
}
function drainFonts(){
 while(activeFontReads<8&&fontQueue.length){
  const next=fontQueue.shift();activeFontReads++;
  Promise.resolve().then(next.work).then(next.resolve,next.reject).finally(()=>{activeFontReads--;drainFonts()});
 }
}
// Public design assets only, scoped to this page. Dedupe immutable font/registry reads;
// a failed request is retryable rather than permanently poisoning the cache.
function readRegistry(){
 if(!registryTask){
  const task=get(new URL('registry.json',root)).then(r=>r.json());
  registryTask=task;task.catch(()=>{if(registryTask===task)registryTask=null});
 }
 return registryTask;
}
function readFont(url){
 if(!fontCache.has(url)){
  const task=queuedFontRead(()=>get(url).then(response=>response.blob()).then(blob=>new Promise((resolve,reject)=>{
   const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);
  })));
  fontCache.set(url,task);task.catch(()=>{if(fontCache.get(url)===task)fontCache.delete(url)});
 }
 return fontCache.get(url);
}
async function load(id){
 if(!Object.hasOwn(prospectTemplates,id))throw Error('Vorlage nicht installiert.');
 if(!cache.has(id)){
 const task=get(new URL('../jarvis/sources/'+id+'.txt',location.href)).then(r=>r.text()).then(s=>parseTemplate(id,s));
 cache.set(id,task);task.catch(()=>cache.delete(id));
 }
 return cache.get(id);
}
form.addEventListener('input',()=>{clearPreview();applyMode();applyOriginalLink();status.textContent='Briefing geändert; Entwurf bitte erneut erzeugen.'});
form.onsubmit=async e=>{
 e.preventDefault();clearPreview();const ticket=epoch;status.textContent='Design und Quellenangaben werden geprüft …';
 try{
 const input=readBrief();
 const [registry,template]=await Promise.all([readRegistry(),input.template==='isle-thorne'?null:load(input.template)]);
 if(ticket!==epoch)return;
 const result=renderPremiumProspect(input,registry,template?new Map([[input.template,template]]):new Map(),root.href);
 let html=result.html;
 const fonts=[...new Set(html.match(/https:\/\/maschine-os-portfolio-preview\.onrender\.com\/design-engine\/fonts\/[\w.-]+\.woff2/g)||[])];
 const fontData=await Promise.all(fonts.map(readFont));
 if(ticket!==epoch)return;
 for(let i=0;i<fonts.length;i++)html=html.replaceAll(fonts[i],fontData[i]);
 frame.srcdoc=withLocalFragmentNavigation(html);frame.hidden=false;prepared=result;review.disabled=false;
 $('facts-label').textContent=result.facts.name+' · '+prospectTemplates[result.facts.template]+' · '+(result.facts.mode==='synthetic'?'Fiktives Muster':'Öffentlich recherchierte Angaben – fachlich prüfen')+' · Designquelle '+result.designSource.commit.slice(0,12);
 status.textContent=input.template==='isle-thorne'?'Shop-Designstudie erzeugt. Test-Anfragekorb ist lokal funktionsfähig, keine Bestellung oder Zahlung.':'Angepasste animierte Designstudie erzeugt. Ausgewählte Originalabschnitte, abstrakte Motive, Leistungen und lokaler Testfall; nicht die vollständige Originalvorlage. Kein Versand. Nach Prüfung lokal exportierbar.';
 }catch(err){if(ticket===epoch){clearPreview();status.textContent=String(err.message||'Entwurf fehlgeschlagen.').slice(0,180)}}
};
$('new').onclick=()=>{clearPreview();form.reset();applyGallerySelection();applyMode();applyOriginalLink();status.textContent='Neuer Kunde. Voriger Entwurf und Freigabe verworfen.';fields.name.focus()};
review.onchange=()=>{$('html').disabled=$('json').disabled=!prepared||!review.checked};
function download(kind){
 if(!prepared||!review.checked)return;
 const html=kind==='html',offline=prepared.html.replace(/<link rel="preload"[^>]*as="font"[^>]*>/g,'').replace(/@font-face\s*\{[^}]*\}/g,'').replace("font-src https://maschine-os-portfolio-preview.onrender.com data:","font-src 'none'"),payload=html?offline:JSON.stringify({schemaVersion:prepared.schemaVersion,facts:prepared.facts,draft:prepared.draft,offer:prepared.offer,designSource:prepared.designSource,premium:prepared.premium,reviewedLocally:true,published:false},null,2);
 const url=URL.createObjectURL(new Blob([payload],{type:html?'text/html;charset=utf-8':'application/json;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=html?'masch-prospect-entwurf.html':'masch-prospect-briefing.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('html').onclick=()=>download('html');$('json').onclick=()=>download('json');
function size(mobile){frame.classList.toggle('mobile',mobile);$('desktop').setAttribute('aria-pressed',String(!mobile));$('mobile').setAttribute('aria-pressed',String(mobile))}
$('desktop').onclick=()=>size(false);$('mobile').onclick=()=>size(true);
applyGallerySelection();applyMode();applyOriginalLink();
if(selection)status.textContent='Vorlage '+prospectTemplates[selection.template]+' übernommen. Fiktive Angaben bearbeiten und Entwurf erzeugen; keine Aktion ausgeführt.';
else if(new URLSearchParams(location.search).has('template'))status.textContent='Vorlagenauswahl ungültig. Bitte eine Vorlage aus der Liste wählen.';
