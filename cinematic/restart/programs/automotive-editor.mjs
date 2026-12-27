import {readRaster} from '../programs/cinematic-media.mjs';
import {generateVehicle,exportVehicle} from './automotive-scene.mjs';
const $=id=>document.getElementById(id),form=$('vehicle-form'),frame=$('vehicle-preview'),status=$('vehicle-status'),save=$('vehicle-html'),project=$('vehicle-project');
const positions=['Front','Seite','Heck','Innenraum'];
let current=null,url=null,revision=0;
for(const [i,position] of positions.entries()){
 const group=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent=position;group.append(legend);
 for(const [key,title] of [['description','Beschreibung'],['image','Fahrzeugfoto']]){
  const label=document.createElement('label'),input=document.createElement(key==='description'?'textarea':'input');label.textContent=title;input.name=key+i;input.required=true;
  if(key==='image'){input.type='file';input.accept='image/jpeg,image/png,image/webp'}else input.maxLength=220;
  label.append(input);group.append(label);
 }
 $('view-fields').append(group);
}
function clear(){revision++;current=null;save.disabled=project.disabled=true;frame.removeAttribute('src');if(url)URL.revokeObjectURL(url);url=null}
for(const event of ['input','change'])form.addEventListener(event,()=>{clear();status.textContent='Briefing geändert – neu erstellen.'});
form.addEventListener('submit',async e=>{
 e.preventDefault();clear();const run=revision;status.textContent='Bilder und Angaben werden geprüft …';
 const v={brand:form.elements.brand.value,model:form.elements.model.value,headline:form.elements.headline.value,intro:form.elements.intro.value,source:form.elements.source.value,rightsDeclared:$('vehicle-rights').checked,views:[]};
 try{
  for(const [i,position] of positions.entries()){
   const file=form.elements['image'+i].files[0],description=form.elements['description'+i].value;
   if(!file||!description)throw Error('Ansicht fehlt');
   const image=await readRaster(file),img=new Image();img.src=image;await img.decode();
   if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>16000000)throw Error('Auflösung');
   v.views.push({position,image,description});
  }
  const html=generateVehicle(v),data=exportVehicle(v);
  if(run!==revision)return;
  current={html,data};url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));frame.src=url;save.disabled=project.disabled=false;status.textContent='Fahrzeugseite erstellt. Nicht veröffentlicht.';
 }catch{if(run===revision)status.textContent='Angaben prüfen: vier gültige Bilder, Beschreibungen und Rechteerklärung.'}
});
function download(content,type,name){const a=document.createElement('a'),u=URL.createObjectURL(new Blob([content],{type}));a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)}
save.onclick=()=>{if(current)download(current.html,'text/html;charset=utf-8','automotive-entwurf.html')};
project.onclick=()=>{if(current)download(current.data,'application/json','automotive-projekt.json')};
