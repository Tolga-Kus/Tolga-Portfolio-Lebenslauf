import {readRaster} from '../programs/cinematic-media.mjs';
import {generateCollection,exportCollection} from './fashion-collection.mjs';
const $=id=>document.getElementById(id),form=$('collection-form'),frame=$('collection-preview');
const fields=$('look-fields'),status=$('collection-status'),save=$('collection-html'),project=$('collection-project');
let current=null,url=null,revision=0;
for(let i=0;i<5;i++){
 const group=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent='Look '+(i+1)+(i<3?' (Pflicht)':' (optional)');group.append(legend);
 for(const [key,title,max] of [['name','Produktname',60],['description','Beschreibung',180],['image','Produktfoto',0]]){
  const label=document.createElement('label'),input=document.createElement(key==='description'?'textarea':'input');label.textContent=title;input.name=key+i;input.required=i<3;
  if(key==='image'){input.type='file';input.accept='image/jpeg,image/png,image/webp'}else input.maxLength=max;
  label.append(input);group.append(label);
 }
 fields.append(group);
}
function clear(){revision++;current=null;save.disabled=project.disabled=true;frame.removeAttribute('src');if(url)URL.revokeObjectURL(url);url=null;}
form.addEventListener('input',()=>{clear();status.textContent='Kollektion geändert – neu erstellen.'});
form.addEventListener('change',()=>{clear();status.textContent='Kollektion geändert – neu erstellen.'});
form.addEventListener('submit',async e=>{
 e.preventDefault();clear();const run=revision;status.textContent='Bilder und Angaben werden geprüft …';
 const v={brand:form.elements.brand.value,headline:form.elements.headline.value,intro:form.elements.intro.value,source:form.elements.source.value,rightsDeclared:$('collection-rights').checked,looks:[]};
 try{
  for(let i=0;i<5;i++){
   const name=form.elements['name'+i].value,description=form.elements['description'+i].value,file=form.elements['image'+i].files[0];
   if(i>=3&&!name&&!description&&!file)continue;
   if(!name||!description||!file)throw Error('Look unvollständig');
   const image=await readRaster(file),img=new Image();img.src=image;await img.decode();
   if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>16000000)throw Error('Auflösung');
   v.looks.push({name,description,image});
  }
  const html=generateCollection(v),data=exportCollection(v);
  if(run!==revision)return;current={html,data};url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));frame.src=url;save.disabled=project.disabled=false;status.textContent='Kollektion erstellt. Nicht veröffentlicht.';
 }catch{if(run===revision)status.textContent='Angaben prüfen: drei bis fünf vollständige Looks, gültige Bilder und Rechteerklärung.'}
});
function download(content,type,name){const link=document.createElement('a'),u=URL.createObjectURL(new Blob([content],{type}));link.href=u;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)}
save.onclick=()=>{if(current)download(current.html,'text/html;charset=utf-8','fashion-kollektion.html')};
project.onclick=()=>{if(current)download(current.data,'application/json','fashion-projekt.json')};
