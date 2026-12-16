import {createMediaPlan} from './premium-media-plan.mjs';
const form=document.querySelector('#media-brief'),out=document.querySelector('#media-plan-output'),status=document.querySelector('#media-plan-status'),save=document.querySelector('#media-plan-download');
let raw=null;
form.addEventListener('input',()=>{raw=null;out.textContent='';save.disabled=true;status.textContent='Briefing geändert.'});
form.addEventListener('submit',e=>{e.preventDefault();raw=null;out.textContent='';save.disabled=true;try{const plan=createMediaPlan(Object.fromEntries(new FormData(form)));raw=JSON.stringify(plan,null,2);out.textContent=raw;save.disabled=false;status.textContent=plan.assets.length+' Bildaufträge vorbereitet. Keine Bilder erzeugt.'}catch{status.textContent='Briefing prüfen.'}});
save.onclick=()=>{if(!raw)return;const u=URL.createObjectURL(new Blob([raw],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='premium-medienauftrag.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)};
