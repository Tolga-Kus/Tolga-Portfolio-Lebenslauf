import { parseTemplate } from './template.mjs';
import { receiveDraft } from './jarvis-preview.mjs';
import { renderOwnerDisplay } from './owner-display.mjs';
import { matchDesign, mixedPreview, editPreview } from './jarvis-design-selection.mjs';
import { createPreviewFontEmbedder } from './preview-fonts.mjs';
const status=document.querySelector('#status'), frame=document.querySelector('#preview'), select=document.querySelector('#template');
const root=new URL('../../design-engine/',location.href);
const niches={friseur:'Friseur', 'bau-handwerk':'Bau & Handwerk',kreativagentur:'Kreativagentur',designstudio:'Designstudio',saas:'SaaS & KI',kanzlei:'Kanzlei',restaurant:'Gastronomie',nagelstudio:'Nagelstudio',logopaedie:'Logopädie',podologie:'Podologie',fahrschule:'Fahrschule',autopflege:'Autopflege'};
let draft,registry,busy=false;
const editor=document.querySelector('#editor'), field=document.querySelector('#change'), undo=document.querySelector('#undo');
const revisions=[];
let preferredDesign='auto';
const cache=new Map();
const embedFonts=createPreviewFontEmbedder(async url=>{
  const response=await fetch(url,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw Error('Design-Schrift fehlt');
  const data=await response.arrayBuffer();
  const magic=new Uint8Array(data,0,Math.min(4,data.byteLength));
  if(data.byteLength>262144||String.fromCharCode(...magic)!=='wOF2')throw Error('Ungültige Design-Schrift');
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;
    reader.readAsDataURL(new Blob([data],{type:'font/woff2'}));
  });
});
async function get(path){const res=await fetch(new URL(path,root),{credentials:'omit',cache:'no-store'});if(!res.ok)throw Error('Design-Engine nicht erreichbar');return res}
async function load(id){
  if(!cache.has(id)){
    const pending=fetch(new URL('sources/'+id+'.txt',location.href),{credentials:'omit',cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Designquelle nicht erreichbar');return r.text()}).then(s=>parseTemplate(id,s));
    cache.set(id,pending);pending.catch(()=>cache.delete(id));
  }
  return cache.get(id);
}
async function renderPreview(preferred){
  if(busy)return;
  busy=true;select.disabled=true;frame.hidden=true;
  editor.querySelector('button[type=submit]').disabled=true;
  undo.disabled=true;
  delete frame.dataset.template;
  status.textContent='Gestaltung wird aus der bestehenden Design-Engine aufgebaut …';
  try {
    const match=matchDesign(draft,registry,preferred);
    const ids=[match.id];
    const templates=new Map(await Promise.all(ids.map(async id=>[id,await load(id)])));
    let {html,report}=mixedPreview(draft,registry,templates,match.id,root.href);
    // Bounded parallel loading and a per-tab cache keep even the two
    // 80+ subset templates responsive without changing their design.
    html=await embedFonts(html);
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('Vorschau nicht geladen')),10000);
      frame.addEventListener('load',()=>{clearTimeout(timer);resolve()},{once:true});
      frame.srcdoc=html;
      frame.hidden=false;
    });
    frame.dataset.template=match.id;
    const t=registry.templates.find(v=>v.id===match.id);
    status.textContent='Entwurf übernommen · '+t.name+' ('+match.reason+') · Branchenentwurf; '+report.questionnaire.facts.length+' Kundendatenbereiche vor Freigabe zu prüfen.';
  }catch(e){frame.hidden=true;delete frame.dataset.template;status.textContent='Vorschau konnte nicht erzeugt werden. Bitte eine Vorlage wählen oder erneut aus MASCHINE OS öffnen.';throw e}
  finally{busy=false;select.disabled=false;editor.querySelector('button[type=submit]').disabled=false;undo.disabled=!revisions.length}
}
async function importDraft(input){
  draft=input;
  registry=await get('registry.json').then(r=>r.json());
  for(const t of registry.templates){
    const option=document.createElement('option');option.value=t.id;option.textContent=t.name+' · '+(niches[t.niche]||t.niche);select.append(option);
  }
  document.querySelector('#controls').hidden=false;
  await renderPreview('auto');
  editor.hidden=false;
}
async function applyRevision(next, back=false) {
  if(busy||!next)return;
  const previous={draft,preferred:preferredDesign};
  draft=next.draft;select.value=next.preferred;
  try {
    await renderPreview(next.preferred);
    preferredDesign=next.preferred;
    if(back)revisions.pop();
    else {revisions.push(previous);if(revisions.length>20)revisions.shift()}
    field.value='';
    status.textContent=(back?'Rückgängig gemacht':'Vorschau aktualisiert')+' · '+registry.templates.find(t=>t.id===frame.dataset.template).name+' · nur in diesem Tab.';
  } catch {
    draft=previous.draft;select.value=previous.preferred;
    try{await renderPreview(previous.preferred);status.textContent='Änderung fehlgeschlagen. Die vorige Vorschau wurde wiederhergestellt.'}catch{/* error shown by renderPreview */}
  } finally {undo.disabled=!revisions.length}
}
select.addEventListener('change',()=>{if(draft&&registry)void applyRevision({draft,preferred:select.value})});
undo.addEventListener('click',()=>void applyRevision(revisions.at(-1),true));
editor.addEventListener('submit',event=>{
  event.preventDefault();
  if(!draft||busy)return;
  try{void applyRevision(editPreview(draft,field.value,registry,preferredDesign))}
  catch(e){status.textContent=e.message;field.focus()}
});
const desktop=document.querySelector('#desktop'),mobile=document.querySelector('#mobile');
function size(isMobile){frame.classList.toggle('mobile',isMobile);desktop.setAttribute('aria-pressed',String(!isMobile));mobile.setAttribute('aria-pressed',String(isMobile))}
desktop.addEventListener('click',()=>size(false));mobile.addEventListener('click',()=>size(true));
async function importOwnerDraft(input){
 frame.hidden=true;editor.hidden=true;select.disabled=true;select.hidden=true;document.querySelector('label[for=template]').hidden=true;
 status.textContent='Privater Produktentwurf wird geprüft …';
 try{
  const result=await renderOwnerDisplay(input);
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Vorschau nicht geladen')),10000);
    frame.addEventListener('load',()=>{clearTimeout(timer);resolve()},{once:true});
    frame.srcdoc=result.html;frame.hidden=false;
  });
  frame.dataset.template='isle-thorne-owner';
  document.querySelector('header .hint').textContent='Privates Shopdesign · Isle Thorne (Codrops, MIT) · keine Veröffentlichung, keine Bestellung.';
  document.querySelector('#controls').hidden=false;
  status.textContent='Private Produktvorschau aus MASCHINE OS übernommen · nur in diesem Tab. Nichts gespeichert oder veröffentlicht.';
 }catch(e){frame.hidden=true;frame.removeAttribute('srcdoc');status.textContent='Der private Entwurfsnachweis ist ungültig oder die Vorschau konnte nicht geladen werden.';throw e}
}
if(!receiveDraft(window,importDraft,importOwnerDraft))status.textContent='Öffne diese Vorschau aus einem gespeicherten Landingpage-Entwurf in MASCHINE OS.';
