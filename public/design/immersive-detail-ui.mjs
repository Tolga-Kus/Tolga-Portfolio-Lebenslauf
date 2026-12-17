
import {stationItems,resolveAction,summaryCards} from './immersive-detail.mjs';
import {isOriginalStationImage} from './original-worlds.mjs';
import {importBackup,metrics,demo} from '../programs/crm.mjs';
const $=id=>document.getElementById(id);
let station=0;
const dialog=$('detail-dialog'),visual=$('detail-visual'),links=$('detail-links'),results=$('crm-results');
function action(item){
 const a=resolveAction(item[3]);if(!a)return;
 if(a.kind==='local'){
  dialog.close();
  if(a.href==='#crm-metrics')$('crm-metrics').scrollIntoView();
  if(a.href==='#media-input'){$('media').scrollIntoView();$('media').focus();}
  if(a.href==='#laptop-open'){$('office').scrollIntoView();if($('open').getAttribute('aria-expanded')!=='true')$('open').click();}
 }else if(a.kind==='external')window.open(a.href,'_blank','noopener,noreferrer');
 else location.assign(a.href);
}
function button(item,label,cls){const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.title=item[0]+': '+item[4];b.setAttribute('aria-label',item[0]+': '+item[4]);b.addEventListener('click',()=>action(item));return b}
function openDetail(){
 station=Number($('seek').value);const items=stationItems(station);$('detail-title').textContent=$('title').textContent;visual.replaceChildren();links.replaceChildren();
 const img=document.querySelectorAll('#space .scene')[station]?.querySelector('img');
 if(img&&img.complete&&img.naturalWidth){const copy=document.createElement('img');copy.src=img.src;copy.alt='KI-Konzeptbild: '+$('title').textContent;visual.append(copy);if(isOriginalStationImage(station,img.dataset.originalAsset,img.src,location.href)&&Math.abs(img.naturalWidth/img.naturalHeight-16/9)<0.04){const map=document.createElement('div');map.className='detail-map';items.forEach((v,i)=>{const b=button(v,String(i+1),'detail-dot');b.style.left=v[1]+'%';b.style.top=v[2]+'%';map.append(b)});visual.append(map)}}else{const p=document.createElement('p');p.textContent='Kein Standbild ausgewählt. Alle Funktionen können über die Liste geöffnet werden.';visual.append(p)}
 for(const [i,item] of items.entries()){const b=button(item,(i+1)+' · '+item[0],'detail-action'),p=document.createElement('small');p.textContent=item[4];b.append(p);links.append(b)}
 dialog.showModal();
}
$('detail-open').addEventListener('click',openDetail);$('detail-close').addEventListener('click',()=>dialog.close());
function showMetrics(rows,label){const d=new Date();const day=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');const summary=summaryCards(metrics(rows,day));results.replaceChildren();for(const [name,value] of summary){const el=document.createElement('div');el.className='metric';const n=document.createElement('strong');n.textContent=String(value);const t=document.createElement('span');t.textContent=name;el.append(n,t);results.append(el)}$('crm-source').textContent=label+' · '+day+' · keine Echtzeit-Synchronisierung, kein Zahlungsnachweis.'}
$('crm-demo').addEventListener('click',()=>showMetrics(demo(),'Synthetische Beispieldaten'));
$('crm-file').addEventListener('change',async e=>{const file=e.target.files?.[0];results.replaceChildren();$('crm-source').textContent='Keine Daten geladen.';if(!file)return;try{if(file.size>500000)throw Error('Datei zu groß');showMetrics(importBackup(await file.text()),'Lokal importierte CRM-Datei')}catch{$('crm-source').textContent='Ungültige CRM-Datei. Bitte einen Export des vorhandenen CRM auswählen.'}});
$('crm-clear').addEventListener('click',()=>{results.replaceChildren();$('crm-file').value='';$('crm-source').textContent='Keine Daten geladen.'});
