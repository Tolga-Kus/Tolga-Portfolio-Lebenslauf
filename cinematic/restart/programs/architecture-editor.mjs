import {personalizeCity,cityExample} from './architecture-personalize.mjs';
const form=document.querySelector('#city-brief'),frame=document.querySelector('#city-preview'),status=document.querySelector('#city-status'),download=document.querySelector('#city-download');
let url=null,markup=null,revision=0;
for(const [k,v] of Object.entries(cityExample))form.elements.namedItem(k).value=v;
function clear(){revision++;markup=null;download.disabled=true;frame.removeAttribute('src');if(url)URL.revokeObjectURL(url);url=null;}
form.addEventListener('input',()=>{clear();status.textContent='Briefing geändert. Bitte neu erstellen.'});
form.addEventListener('submit',async e=>{e.preventDefault();clear();const run=revision;const brief=Object.fromEntries(new FormData(form));status.textContent='Entwurf wird erstellt …';try{
 const response=await fetch(new URL('./architecture-master-source.txt',import.meta.url),{credentials:'omit',cache:'no-store',redirect:'error'});
 if(!response.ok)throw Error('Master fehlt');
 const master=await response.text();const next=personalizeCity(master,brief);
 if(run!==revision)return;
 markup=next;url=URL.createObjectURL(new Blob([markup],{type:'text/html;charset=utf-8'}));frame.src=url;download.disabled=false;status.textContent='Personalisierter Entwurf erstellt. Nicht veröffentlicht.';
}catch{if(run===revision)status.textContent='Entwurf konnte nicht erstellt werden. Briefing prüfen.'}});
download.addEventListener('click',()=>{if(!markup)return;const a=document.createElement('a');a.href=url;a.download='architecture-entwurf.html';document.body.append(a);a.click();a.remove();});
