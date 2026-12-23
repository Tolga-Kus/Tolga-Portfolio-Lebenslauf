import { parseTemplate } from './template.mjs';
import { receiveDraft } from './jarvis-preview.mjs';
import { assessNativeCustomerBrief } from './native-customer-brief.mjs';
import { nativeDraftPreview } from './native-draft.mjs';
import { matchDesign, mixedPreview, editPreview } from './jarvis-design-selection.mjs';
const status=document.querySelector('#status'), frame=document.querySelector('#preview'), select=document.querySelector('#template');
const root=new URL('../../design-engine/',location.href);
const niches={friseur:'Friseur', 'bau-handwerk':'Bau & Handwerk',kreativagentur:'Kreativagentur',designstudio:'Designstudio',saas:'SaaS & KI',kanzlei:'Kanzlei',restaurant:'Gastronomie',nagelstudio:'Nagelstudio',logopaedie:'Logopädie',podologie:'Podologie',fahrschule:'Fahrschule',autopflege:'Autopflege'};
let draft,registry,busy=false,currentBrief=null,activeBrief=null,pendingBrief=null,importEpoch=0,activeMedia=[];
const briefControls=document.querySelector('#brief-controls'), briefResult=document.querySelector('#brief-result'), briefInput=document.querySelector('#brief-import');
const mediaControls=document.querySelector('#media-controls'),mediaSlot=document.querySelector('#media-slot'),mediaFile=document.querySelector('#media-file'),mediaAlt=document.querySelector('#media-alt'),mediaResult=document.querySelector('#media-result'),mediaApply=document.querySelector('#media-apply'),mediaReset=document.querySelector('#media-reset');
mediaApply.addEventListener('click',async()=>{
  if(busy||!currentBrief||!mediaFile.files[0]){mediaResult.textContent='Bitte ein Bild auswählen.';return}
  const baseline=currentBrief, row=baseline.rows.find(r=>r.id===mediaSlot.value&&r.kind==='media'), file=mediaFile.files[0],alt=mediaAlt.value.trim();
  if(!row||!alt||file.size>2_000_000||!['image/png','image/jpeg','image/webp'].includes(file.type)){
    mediaResult.textContent='Bitte gültiges PNG-, JPEG- oder WebP-Bild bis 2 MB und eine Beschreibung wählen.';return;
  }
  mediaApply.disabled=true;
  try{
    // Reject invalid or oversized raster dimensions before embedding.
    const decoded=await createImageBitmap(file);
    const ok=decoded.width>0&&decoded.height>0&&decoded.width*decoded.height<=16_000_000;
    decoded.close();if(!ok)throw Error('Bildabmessungen zu groß');
    const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)});
    if(currentBrief!==baseline||busy)return;
    const image={id:row.id,templateId:baseline.templateId,source:baseline.source,expected:row.expected,data,alt};
    await applyMedia([...activeMedia.filter(x=>x.id!==row.id),image]);
  }catch(e){if(currentBrief===baseline)mediaResult.textContent='Bild nicht übernommen: '+e.message}
  finally{mediaApply.disabled=false}
});
mediaReset.addEventListener('click',()=>void applyMedia([]));
async function applyMedia(next){
  if(busy||!currentBrief)return;
  const previous=activeMedia,brief=activeBrief;
  try{await renderPreview(preferredDesign,brief,next)}
  catch{try{await renderPreview(preferredDesign,brief,previous);mediaResult.textContent='Bild konnte nicht übernommen werden; vorige Vorschau wiederhergestellt.'}catch{/* error shown */}}
}
const briefApply=document.querySelector('#brief-apply'),briefReset=document.querySelector('#brief-reset');
briefApply.addEventListener('click',()=>void applyBrief(pendingBrief));
briefReset.addEventListener('click',()=>void applyBrief(null));
async function applyBrief(next){
  if(busy||!currentBrief||previewMode!=='native')return;
  const previous=activeBrief;
  try{await renderPreview(preferredDesign,next,activeMedia)}
  catch{try{await renderPreview(preferredDesign,previous,activeMedia);briefResult.textContent='Übernahme fehlgeschlagen. Vorige Vorschau wiederhergestellt.'}catch{/* error shown */}}
}
document.querySelector('#brief-export').addEventListener('click',()=>{
  if(!currentBrief||busy)return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(pendingBrief??activeBrief??currentBrief,null,2)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download='jarvis-kundenbrief-'+currentBrief.templateId+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
briefInput.addEventListener('change',async()=>{
  const epoch=++importEpoch,baseline=currentBrief,file=briefInput.files[0];briefInput.value='';pendingBrief=null;briefApply.disabled=true;
  if(!baseline||!file||busy)return;
  try{
    if(file.size>2_000_000)throw Error('Datei ist zu groß');
    const input=JSON.parse(await file.text());
    const result=assessNativeCustomerBrief(input,baseline);
    if(currentBrief!==baseline||epoch!==importEpoch)return;
    pendingBrief=input;briefApply.disabled=false;
    const counts=Object.entries(result.counts).filter(([kind])=>kind!=='design_locked').map(([,v])=>v);
    briefResult.textContent=counts.reduce((n,v)=>n+v.evidenceDeclared,0)+'/'+counts.reduce((n,v)=>n+v.total,0)+' Einträge mit angegebenem Nachweis. Nachweise noch nicht verifiziert; keine Freigabe.';
  }catch(e){if(currentBrief===baseline&&epoch===importEpoch)briefResult.textContent='Brief ungültig: '+e.message}
});
const editor=document.querySelector('#editor'), field=document.querySelector('#change'), undo=document.querySelector('#undo');
const revisions=[];
let preferredDesign='auto';
let previewMode='native';
const mode=document.querySelector('#mode'), sample=document.querySelector('#sample-notice');
const cache=new Map();
async function get(path){const res=await fetch(new URL(path,root),{credentials:'omit',cache:'no-store'});if(!res.ok)throw Error('Design-Engine nicht erreichbar');return res}
async function load(id){
  if(!cache.has(id)){
    const pending=fetch(new URL('sources/'+id+'.html',location.href),{credentials:'omit',cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Designquelle nicht erreichbar');return r.text()});
    cache.set(id,pending);pending.catch(()=>cache.delete(id));
  }
  return cache.get(id);
}
async function renderPreview(preferred,brief=null,media=[]){
  if(busy)return;
  busy=true;select.disabled=true;frame.hidden=true;currentBrief=null;pendingBrief=null;briefApply.disabled=true;briefReset.disabled=true;briefControls.hidden=true;mediaControls.hidden=true;mediaResult.textContent='';mediaFile.value='';mediaAlt.value='';briefResult.textContent="";briefInput.value="";
  editor.querySelector('button[type=submit]').disabled=true;mode.disabled=true;
  undo.disabled=true;
  delete frame.dataset.template;
  status.textContent='Gestaltung wird aus der bestehenden Design-Engine aufgebaut …';
  try {
    const match=matchDesign(draft,registry,preferred);
    const source=await load(match.id);
    const rendered=previewMode==='native'
      ? nativeDraftPreview(draft,registry,source,match.id,root.href,brief,media)
      : mixedPreview(draft,registry,new Map([[match.id,parseTemplate(match.id,source)]]),match.id,root.href);
    let {html,report}=rendered;
    // Embed same-site fonts, since an opaque-origin sandbox may not load them by CORS.
    const fonts=[...new Set(html.match(/https:\/\/maschine-os-portfolio-preview\.onrender\.com\/design-engine\/fonts\/[\w.-]+\.woff2/g)||[])];
    for(const url of fonts){
      const response=await fetch(url,{credentials:'omit'});
      if(!response.ok)throw Error('Design-Schrift fehlt');
      const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;response.blob().then(x=>reader.readAsDataURL(x)).catch(reject)});
      html=html.replaceAll(url,data);
    }
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('Vorschau nicht geladen')),10000);
      frame.addEventListener('load',()=>{clearTimeout(timer);resolve()},{once:true});
      frame.srcdoc=html;
      frame.hidden=false;
    });
    if(previewMode==='native'){
      currentBrief=rendered.baseline;activeBrief=brief;activeMedia=media;briefReset.disabled=brief===null;
      mediaSlot.replaceChildren();
      for(const row of currentBrief.rows.filter(r=>r.kind==='media')){
        const option=document.createElement('option');option.value=row.id;option.textContent=row.anchor+' · Bild '+row.index+' · '+row.sampleAlt+(media.some(x=>x.id===row.id)?' (eigenes Bild)':'');mediaSlot.append(option);
      }
      mediaControls.hidden=mediaSlot.options.length===0;mediaReset.disabled=media.length===0;
      mediaResult.textContent=report.mediaApplied+'/'+mediaSlot.options.length+' Bilder lokal ersetzt; Rechte nicht verifiziert.';
      briefControls.hidden=false;
      briefResult.textContent=currentBrief.sections.length+' Abschnitte · '+currentBrief.rows.length+' Prüfeinträge. '+(brief?' '+report.briefApplied+' Brieftexte übernommen; Nachweise nicht verifiziert.':'Noch keine bestätigten Kundendaten.');
    }
    if(previewMode!=='native'){activeBrief=null;activeMedia=[];}
    frame.dataset.template=match.id;
    const t=registry.templates.find(v=>v.id===match.id);
    sample.hidden=previewMode!=='native';
    const coverage=report.bodyContent;
    status.textContent='Entwurf übernommen · '+t.name+' ('+match.reason+') · '+(previewMode==='native'?'Vollständiges Originaldesign':'Inhaltsansicht')+'; '+report.questionnaire.facts.length+' Kundendatenbereiche vor Freigabe zu prüfen.'+(coverage?' '+coverage.mapped.length+'/'+coverage.total+' zusätzliche Entwurfsfelder im Originaldesign, '+coverage.unmapped.length+' in der Inhaltsansicht zu prüfen.':'');
  }catch(e){frame.hidden=true;delete frame.dataset.template;status.textContent='Vorschau konnte nicht erzeugt werden. Bitte eine Vorlage wählen oder erneut aus MASCHINE OS öffnen.';throw e}
  finally{busy=false;select.disabled=false;mode.disabled=false;editor.querySelector('button[type=submit]').disabled=false;undo.disabled=!revisions.length}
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
  const previous={draft,preferred:preferredDesign};const previousBrief=activeBrief,previousMedia=activeMedia;
  draft=next.draft;select.value=next.preferred;
  try {
    await renderPreview(next.preferred);
    preferredDesign=next.preferred;
    if(back)revisions.pop();
    else {revisions.push(previous);if(revisions.length>20)revisions.shift()}
    field.value='';
    status.textContent=(back?'Rückgängig gemacht':'Vorschau aktualisiert')+' · nur in diesem Tab. '+status.textContent;
  } catch {
    draft=previous.draft;select.value=previous.preferred;
    try{await renderPreview(previous.preferred,previousBrief,previousMedia);status.textContent='Änderung fehlgeschlagen. Die vorige Vorschau wurde wiederhergestellt.'}catch{/* error shown by renderPreview */}
  } finally {undo.disabled=!revisions.length}
}
mode.addEventListener('change',async()=>{
  if(busy||!draft)return;
  const previous=previewMode,previousBrief=activeBrief,previousMedia=activeMedia;previewMode=mode.value;
  try{await renderPreview(preferredDesign)}catch{previewMode=previous;mode.value=previous;try{await renderPreview(preferredDesign,previousBrief,previousMedia)}catch{/* error shown */}}
});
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
if(!receiveDraft(window,importDraft))status.textContent='Öffne diese Vorschau aus einem gespeicherten Landingpage-Entwurf in MASCHINE OS.';
