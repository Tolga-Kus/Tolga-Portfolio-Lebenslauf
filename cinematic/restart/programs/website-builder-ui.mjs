import {createWebsiteProposal,exportProductionPackage,createWebsiteDossier} from './website-offer-factory.mjs';
import {cinematicPresets,cinematicExample} from './cinematic-scenes.mjs';
import {readRaster} from './cinematic-media.mjs';
import {generatePage,validatePage,example,exportProject,exportMediaProject,importBuilderProject} from './website-builder.mjs';
import {websiteBuilderHandoff,websiteFunnelPreviewInput,qrFunnelPreviewInput,createQrFunnelReviewReceipt,generateQrBoundWebsite,createQrFunnelDossier} from './website-handoff.mjs';
import {mountHandoff} from './mos-handoff-ui.mjs';
const $=id=>document.getElementById(id),form=$('page-form');
let current=null,html='',previewUrl=null,media=null,mediaGeneration=0,editorRevision=0,importGeneration=0;
const previewDocuments=new WeakSet();
let renderedEditor=null,currentQr=null,reviewRevision=0;
const editorSnapshot=()=>JSON.stringify([...new FormData(form)]);
async function checkMediaDimensions(assets){if(!assets)return;for(const src of [assets.before,assets.after]){const img=new Image();img.src=src;await img.decode();if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>16000000)throw Error('Auflösung ungültig.');}}
function mediaStatus(text){$('media-status').textContent=text;}
function setMedia(next){mediaGeneration++;media=next;$('media-before-file').value='';$('media-after-file').value='';mediaStatus(media?'Zwei lokale Bilder bereit.':'Keine eigenen Bilder geladen.');invalidate();}
const status=t=>{$('builder-status').textContent=t};
function resetFunnelBrief(){reviewRevision++;currentQr=null;$('funnel-briefing').hidden=true;$('funnel-minors').value='';$('qr-funnel-review').hidden=true;$('qr-funnel-audience').value='';$('qr-funnel-reviewed').checked=false;$('download-qr-funnel-review').hidden=true;$('download-qr-funnel-review').disabled=true;$('download-qr-funnel-dossier').hidden=true;$('download-qr-funnel-dossier').disabled=true;$('download-funnel-brief').disabled=true;$('funnel-brief-status').textContent='';}
function currentFunnelBrief(){
 if(!current||current.layout!=='funnel')throw Error('Zuerst einen vierstufigen Funnel erzeugen.');
 const minors=$('funnel-minors').value;
 if(!['no','yes'].includes(minors))throw Error('Angabe zu Minderjährigen ausdrücklich auswählen.');
 return currentQr?qrFunnelPreviewInput(currentQr.origin,current,$('qr-funnel-audience').value,minors==='yes',$('qr-funnel-reviewed').checked):websiteFunnelPreviewInput(current,minors==='yes');
}
function updateFunnelBrief(){
 $('funnel-briefing').hidden=current?.layout!=='funnel';
 $('download-funnel-brief').disabled=true;
 $('qr-funnel-review').hidden=!currentQr;$('download-qr-funnel-review').hidden=!currentQr;$('download-qr-funnel-review').disabled=true;$('download-qr-funnel-dossier').hidden=!currentQr;$('download-qr-funnel-dossier').disabled=true;
 if($('funnel-briefing').hidden)return;
 try{currentFunnelBrief();$('download-funnel-brief').disabled=false;$('download-qr-funnel-review').disabled=$('download-qr-funnel-dossier').disabled=!currentQr;$('funnel-brief-status').textContent='Lokales Briefing prüfbar. Keine aktive native Verbindung.';}
 catch(e){$('funnel-brief-status').textContent=e instanceof Error?e.message:'Funnel-Briefing prüfen.';}
}
function invalidate(){editorRevision++;renderedEditor=null;$('qr-website-binding').hidden=true;$('qr-website-binding').textContent='';resetFunnelBrief();current=null;html='';const frame=$('preview');frame.setAttribute('inert','');frame.setAttribute('aria-busy','true');delete frame.dataset.previewReady;frame.removeAttribute('src');if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}$('download-html').disabled=$('download-project').disabled=true;}
// Only our escaped, CSP-restricted generated document is rendered. The iframe has
// allow-same-origin solely so the trusted parent can handle internal anchors;
// allow-scripts, allow-forms, popups and top navigation remain absent.
$('preview').addEventListener('load',()=>{
 const frame=$('preview'),loadedUrl=previewUrl;
 if(!current||!loadedUrl||frame.src!==loadedUrl)return;
 const doc=frame.contentDocument;
 // A placeholder about:blank or an old load event must not unlock a new preview.
 if(!doc||doc.URL!==loadedUrl)return;
 const allowed=new Set(['start','problem','loesung','vorteile','angebot','transformation']);
 if(!previewDocuments.has(doc)){
  previewDocuments.add(doc);
  doc.addEventListener('click',event=>{
   const link=event.target.closest?.('a[href]');
   if(!link)return;
   event.preventDefault();
   // Only the exact currently selected generated document may navigate.
   if(!current||previewUrl!==loadedUrl||frame.src!==loadedUrl||frame.contentDocument!==doc||frame.dataset.previewReady!==loadedUrl)return;
   const href=link.getAttribute('href');
   if(!href?.startsWith('#')||!allowed.has(href.slice(1)))return;
   const target=doc.getElementById(href.slice(1));
   if(!target)return;
   for(const old of doc.querySelectorAll('[data-preview-active]'))old.removeAttribute('data-preview-active');
   target.setAttribute('data-preview-active','true');
   target.scrollIntoView({block:'start',behavior:'instant'});
  },true);
 }
 // The DOM may be visible before the iframe load event. Only allow interaction
 // once this exact preview has its navigation guard, not just a rendered heading.
 frame.dataset.previewReady=loadedUrl;
 frame.setAttribute('aria-busy','false');frame.removeAttribute('inert');
});
function collect(){const data=Object.fromEntries(new FormData(form));data.benefits=data.benefits.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);return validatePage(data);}
function fill(v,assets=null){setMedia(assets);form.elements.namedItem('audience').value=v.audience??'';for(const [k,val] of Object.entries(v))form.elements.namedItem(k).value=Array.isArray(val)?val.join('\n'):val;invalidate();}
function render(qrOrigin=null,qrRaw=null){try{const next=collect();if(qrOrigin&&media!==null)throw Error('QR-Quellversion passt nicht.');const markup=qrOrigin?generateQrBoundWebsite(next,qrOrigin):generatePage(next,media);
 invalidate();current=next;currentQr=qrOrigin&&typeof qrRaw==='string'?{origin:qrOrigin,raw:qrRaw}:null;renderedEditor=editorSnapshot();html=markup;previewUrl=URL.createObjectURL(new Blob([markup],{type:'text/html;charset=utf-8'}));$('preview').src=previewUrl;$('download-html').disabled=$('download-project').disabled=false;status('HTML-Entwurf erstellt. Vorschau und Dateien verfügbar. Nicht veröffentlicht.');updateFunnelBrief();if(qrOrigin){$('qr-website-binding').hidden=false;$('qr-website-binding').textContent='QR-Quelle (lokaler SHA-256): '+qrOrigin.sourceSha256+'. Exakte importierte Entwurfsversion; alte Zieladresse nicht verbunden. Original-Übergabedatei für Nachweis behalten. Bei Bearbeitung endet diese Bindung.';}}catch{invalidate();status('Eingaben prüfen: Textgrenzen und drei bis fünf Vorteile beachten.');}}
function download(name,data,type){const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('funnel-minors').addEventListener('change',()=>{editorRevision++;reviewRevision++;if(currentQr)$('qr-funnel-reviewed').checked=false;updateFunnelBrief();});
for(const event of ['input','change'])$('qr-funnel-audience').addEventListener(event,()=>{reviewRevision++;editorRevision++;$('qr-funnel-reviewed').checked=false;updateFunnelBrief();});
$('qr-funnel-reviewed').addEventListener('change',()=>{reviewRevision++;editorRevision++;updateFunnelBrief();});
async function exportQrReview(dossier){
 const button=$('download-qr-funnel-'+(dossier?'dossier':'review'));
 if(!currentQr||button.disabled)return;
 const source=currentQr,page=current,sourceHtml=html,audience=$('qr-funnel-audience').value,minors=$('funnel-minors').value,revision=++reviewRevision;
 const fresh=()=>reviewRevision===revision&&currentQr===source&&current===page&&html===sourceHtml&&$('qr-funnel-audience').value===audience&&$('funnel-minors').value===minors&&$('qr-funnel-reviewed').checked;
 $('download-qr-funnel-review').disabled=$('download-qr-funnel-dossier').disabled=true;
 try{
  currentFunnelBrief();
  if(dossier){const result=await createQrFunnelDossier(source.raw,page,audience,minors==='yes',true,sourceHtml);if(!fresh())return;download('qr-kundenkonzept.html',result.html,'text/html;charset=utf-8');$('funnel-brief-status').textContent='Offline anklickbare QR-Konzeptmappe gesichert. Nichts gesendet oder veröffentlicht.';}
  else{const packet=await createQrFunnelReviewReceipt(source.raw,page,audience,minors==='yes',true);if(!fresh())return;download('qr-funnel-quellnachweis.json',JSON.stringify(packet,null,2),'application/json');$('funnel-brief-status').textContent='Lokaler QR-Quellnachweis gesichert. Keine aktive native Verbindung.';}
 }catch(e){if(fresh())$('funnel-brief-status').textContent=e instanceof Error?e.message:'Lokale Datei nicht erstellt.';}
 finally{if(fresh())$('download-qr-funnel-review').disabled=$('download-qr-funnel-dossier').disabled=false;}
}
$('download-qr-funnel-review').addEventListener('click',()=>exportQrReview(false));
$('download-qr-funnel-dossier').addEventListener('click',()=>exportQrReview(true));
$('download-funnel-brief').addEventListener('click',()=>{try{download('funnel-briefing.json',JSON.stringify(currentFunnelBrief(),null,2),'application/json')}catch{updateFunnelBrief();}});
form.addEventListener('submit',e=>{e.preventDefault();render();});for(const event of ['input','change','reset'])form.addEventListener(event,()=>{
 // A previously focused input can commit a deferred change when focus moves
 // to the iframe after an explicit import/programmatic render. If every raw
 // editor field still matches that exact render, nothing has become stale.
 // Real input, reset and any changed raw field still revoke the entire preview.
 if(event==='change'&&current&&renderedEditor!==null&&editorSnapshot()===renderedEditor)return;
 invalidate();status('Eingaben geändert. Bitte neu erzeugen.');
});
$('load-page-demo').addEventListener('click',()=>{if(!confirm('Eingaben durch Beispiel ersetzen?'))return;fill(example());render();});
$('download-html').addEventListener('click',()=>{if(current)download(current.layout==='funnel'?'funnel-entwurf.html':'landingpage-entwurf.html',html,'text/html;charset=utf-8');});
$('download-project').addEventListener('click',()=>{if(current)download(current.layout==='funnel'?'funnel-projekt.json':'landingpage-projekt.json',media?exportMediaProject(current,media):exportProject(current),'application/json');});
$('import-project').addEventListener('change',async e=>{
 const input=e.target,ticket=++importGeneration,revision=editorRevision,f=input.files[0];if(!f)return;
 const fresh=()=>ticket===importGeneration&&revision===editorRevision;
 const stale=()=>{if(ticket===importGeneration)status('Daten geändert – Projektdatei nicht übernommen.');};
 try{
  if(f.size>6*1024*1024)throw Error();const raw=await f.text();
  if(!fresh()){stale();return;}
  const parsed=JSON.parse(raw.replace(/^\ufeff/,''));
  if(parsed?.schema==='mos-qr-website-brief-v1'){
   const {readTouchpointWebsite}=await import('./touchpoint-review.mjs');
   const qrOrigin=await readTouchpointWebsite(raw);
   if(!fresh()){stale();return;}
   if(!confirm('Geprüften QR-Webseitenentwurf für „'+qrOrigin.page.headline+'“ übernehmen und aktuelle Editor-Eingaben ersetzen? Alte QR-Zieladresse bleibt unverknüpft.'))return;
   if(!fresh()){stale();return;}
   fill(qrOrigin.page,null);render(qrOrigin,raw);return;
  }
  const v=importBuilderProject(raw);await checkMediaDimensions(v.media);
  if(!fresh()){stale();return;}
  if(!confirm('Eingaben durch Projekt ersetzen?'))return;
  if(!fresh()){stale();return;}
  fill(v.page,v.media);render();
 }catch{if(fresh())status('Projektdatei ungültig. Eingaben unverändert.');else stale();}
 finally{if(ticket===importGeneration)input.value='';}
});
$('load-media').addEventListener('click',async()=>{
 const ticket=++mediaGeneration;
 const before=$('media-before-file').files[0],after=$('media-after-file').files[0];
 try{
  const [a,b]=await Promise.all([readRaster(before),readRaster(after)]);
  // Verify that the browser can decode both images and cap dimensions.
  await checkMediaDimensions({before:a,after:b});
  if(ticket!==mediaGeneration)return;
  setMedia({before:a,after:b});status('Bilder übernommen. Cinematic-Layout auswählen und HTML erzeugen.');
 }catch{if(ticket===mediaGeneration)mediaStatus('Bilder nicht übernommen. Zwei gültige Bilder bis 2 MiB wählen.');}
});
$('clear-media').addEventListener('click',()=>{setMedia(null);status('Bilder entfernt. Bitte neu erzeugen.');});
const presetSelect=$('cinematic-preset');
for(const preset of cinematicPresets){
 const option=document.createElement('option');option.value=preset.id;option.textContent=preset.label;presetSelect.append(option);
 const layoutOption=document.createElement('option');layoutOption.value='cinematic-'+preset.id;layoutOption.textContent='Cinematic · '+preset.label;form.elements.namedItem('layout').append(layoutOption);
}
$('load-cinematic').addEventListener('click',()=>{if(!confirm('Eingaben durch Designvorlage ersetzen?'))return;fill(cinematicExample(presetSelect.value));render();});
const devices={desktop:{width:'100%',label:'Desktop · verfügbare Breite'},tablet:{width:'768px',label:'Tablet · bis 768 px'},mobile:{width:'390px',label:'Mobil · bis 390 px'}};
for(const button of document.querySelectorAll('[data-device]'))button.addEventListener('click',()=>{
 const d=devices[button.dataset.device];if(!d)return;
 $('preview-shell').style.width=d.width;$('device-size').textContent=d.label;
 for(const b of document.querySelectorAll('[data-device]'))b.setAttribute('aria-pressed',String(b===button));
});
fill(example());render();


const factoryForm=$('factory-form'),factoryVariant=$('factory-variant'),factoryApply=$('factory-apply'),factoryOffer=$('factory-offer');
const factoryPackage=$('factory-package'),factoryDossier=$('factory-dossier');
let factoryResult=null,factoryBrief=null,factoryMedia=null,factoryGeneration=0;
for(const preset of cinematicPresets){const o=document.createElement('option');o.value=preset.id;o.textContent=preset.label;$('factory-sector').append(o)}
function clearFactory(){factoryGeneration++;factoryDossier.disabled=true;$('factory-dossier-status').textContent='';factoryResult=null;factoryBrief=null;factoryMedia=null;factoryPackage.disabled=true;factoryVariant.replaceChildren();factoryVariant.disabled=factoryApply.disabled=factoryOffer.disabled=true;$('factory-offer-preview').textContent='';}
for(const event of ['input','change','reset'])factoryForm.addEventListener(event,()=>{clearFactory();$('factory-status').textContent='Briefing geändert – neu erzeugen.'});
factoryForm.addEventListener('submit',e=>{e.preventDefault();clearFactory();try{
 const brief=Object.fromEntries(new FormData(factoryForm));brief.benefits=brief.benefits.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const mediaBrief=$('factory-use-media').checked?{media:structuredClone(media),source:$('factory-media-source').value,rightsDeclared:$('factory-media-rights').checked}:null;
 factoryResult=createWebsiteProposal(brief,mediaBrief);factoryBrief=structuredClone(brief);factoryMedia=mediaBrief;
 for(const v of factoryResult.variants){const o=document.createElement('option');o.value=v.id;o.textContent=v.label;factoryVariant.append(o)}
 factoryVariant.disabled=factoryApply.disabled=factoryOffer.disabled=factoryPackage.disabled=factoryDossier.disabled=false;
 $('factory-offer-preview').textContent=factoryResult.offer.subject+'\n\n'+factoryResult.offer.body+'\n\n'+factoryResult.offer.notice;
 $('factory-status').textContent='Drei lokale Entwürfe und ein Angebot erstellt. Nicht veröffentlicht oder versendet.';
 }catch{$('factory-status').textContent='Briefing prüfen: drei bis fünf Vorteile; bei Bildnutzung zwei übernommene Bilder, Herkunft und Rechtebestätigung erforderlich.'}
});
factoryApply.addEventListener('click',()=>{const v=factoryResult?.variants.find(x=>x.id===factoryVariant.value);if(v&&confirm('Editor durch dieses Konzept ersetzen?')){fill(v.page,v.id==='cinematic'?factoryMedia?.media??null:null);render();}});
factoryOffer.addEventListener('click',()=>{if(factoryResult)download('website-angebotsentwurf.txt',factoryResult.offer.subject+'\n\n'+factoryResult.offer.body+'\n\n'+factoryResult.offer.notice,'text/plain;charset=utf-8')});

factoryPackage.addEventListener('click',()=>{if(factoryResult&&factoryBrief)download('website-produktionspaket.json',exportProductionPackage(factoryBrief,factoryVariant.value,factoryMedia),'application/json')});
for(const event of ['input','change'])factoryVariant.addEventListener(event,()=>{factoryGeneration++;factoryDossier.disabled=!factoryResult;$('factory-dossier-status').textContent='';});
factoryDossier.addEventListener('click',async()=>{
 if(!factoryResult||!factoryBrief||factoryDossier.disabled)return;
 const snapshot=factoryResult,briefSnapshot=factoryBrief,mediaSnapshot=factoryMedia,selected=factoryVariant.value,ticket=++factoryGeneration;
 factoryDossier.disabled=true;
 try{
  const result=await createWebsiteDossier(briefSnapshot,selected,mediaSnapshot,snapshot);
  if(ticket!==factoryGeneration||snapshot!==factoryResult||briefSnapshot!==factoryBrief||mediaSnapshot!==factoryMedia||selected!==factoryVariant.value)return;
  download('website-kundenkonzept.html',result.html,'text/html;charset=utf-8');
  $('factory-dossier-status').textContent='Aktuelle, offline anklickbare Konzeptmappe gesichert. Nichts gesendet oder veröffentlicht.';
 }catch(e){if(ticket===factoryGeneration)$('factory-dossier-status').textContent=e instanceof Error?e.message:'Konzeptmappe nicht erstellt. Briefing und Prüfumgebung kontrollieren.';}
 finally{if(ticket===factoryGeneration)factoryDossier.disabled=!factoryResult;}
});
mountHandoff({program:'website-builder',collect:()=>websiteBuilderHandoff(current)});
