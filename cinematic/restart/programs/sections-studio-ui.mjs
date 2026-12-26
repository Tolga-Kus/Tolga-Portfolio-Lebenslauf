import {SECTION_CATALOG,SECTION_TEMPLATES,createSection,renderSite} from "./sections-studio.mjs";
import {validateSectionsProject,sectionsHandoff} from "./website-handoff.mjs";
import {makeStore} from "./local-store.mjs";
import {mountHandoff} from "./mos-handoff-ui.mjs";
const store=makeStore("sections-studio",validateSectionsProject);
const briefKeys=["audience","problem","solution","offer","benefits"];
const briefInput=()=>Object.fromEntries(briefKeys.map(key=>{const value=$("ss-brief-"+key).value.trim();return [key,key==="benefits"?value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean):value];}).filter(([,v])=>v.length));
const setBrief=(brief={})=>{for(const key of briefKeys)$("ss-brief-"+key).value=key==="benefits"?(brief[key]||[]).join("\n"):(brief[key]||"");};
const project=()=>{const briefing=briefInput();return {version:1,color:$("ss-color").value,sections:list.map(x=>({...x})),...(Object.keys(briefing).length?{briefing}:{})};};
const $=id=>document.getElementById(id);
const list=[],library=$("ss-library"),listNode=$("ss-list"),editor=$("ss-editor"),frame=$("ss-frame");
let selected=-1,frameUrl=null,saved=true,storageWarning="";
function status(message){$("ss-status").textContent=[message,storageWarning].filter(Boolean).join(" ");}
function persist(){
 try{const current=validateSectionsProject(project()),r=store.save(current);saved=r.ok;storageWarning=r.ok?"":r.error+" Aktuelle Änderungen sind nur in diesem Tab. HTML sichert nur das Design; das Briefing separat sichern.";}
 catch{saved=false;storageWarning="Briefing ungültig – zuletzt gültige Sicherung bleibt erhalten. Bitte Eingaben prüfen.";}
}
function preview(){persist();if(!saved)status("");const markup=renderSite(list,$("ss-color").value,{preview:true});if(frameUrl)URL.revokeObjectURL(frameUrl);frameUrl=URL.createObjectURL(new Blob([markup],{type:"text/html;charset=utf-8"}));frame.src=frameUrl;}
function renderList(){
 listNode.replaceChildren();
 list.forEach((section,index)=>{
  const row=document.createElement("div");row.className="ss-item";row.setAttribute("aria-current",String(selected===index));
  const choose=document.createElement("button");choose.type="button";choose.className="ss-item-title";choose.textContent=section.title;choose.addEventListener("click",()=>select(index));
  const source=SECTION_CATALOG.find(x=>x.id===section.id);
  const label=document.createElement("small");label.textContent=source?.label+" · MIT-Muster: "+source?.source;
  const text=document.createElement("div");text.append(choose,label);
  const actions=document.createElement("div");actions.className="ss-actions";
  for(const [name,fn,disabled] of [["↑",()=>move(index,-1),index===0],["↓",()=>move(index,1),index===list.length-1],["Entfernen",()=>remove(index),false]]){
   const b=document.createElement("button");b.type="button";b.textContent=name;b.setAttribute("aria-label",name==="Entfernen"?"Abschnitt entfernen":name==="↑"?"Abschnitt nach oben":"Abschnitt nach unten");b.disabled=disabled;b.addEventListener("click",fn);actions.append(b);
  }
  row.append(text,actions);listNode.append(row);
 });
 if(selected>=list.length)selected=list.length-1;
 editor.hidden=selected<0;
 if(selected>=0){$("ss-title").value=list[selected].title;$("ss-body").value=list[selected].body;$("ss-detail").value=list[selected].detail;$("ss-cta").value=list[selected].cta;}
 preview();
}
function select(index){selected=index;renderList();}
function move(index,direction){const target=index+direction;if(target<0||target>=list.length)return;[list[index],list[target]]=[list[target],list[index]];selected=target;renderList();status("Reihenfolge geändert.");}
function remove(index){if(list.length<=1){status("Mindestens ein Abschnitt muss bleiben.");return;}list.splice(index,1);selected=-1;renderList();status("Abschnitt entfernt.");}
function add(id){if(list.length>=60){status("Maximal 60 Abschnitte.");return;}list.push(createSection(id));selected=list.length-1;renderList();status("Abschnitt eingefügt.");}
for(const section of SECTION_CATALOG){const b=document.createElement("button");b.type="button";b.textContent=section.label;b.title="MIT-Muster: "+section.source+" · daisyUI commit 6b542047";b.addEventListener("click",()=>add(section.id));library.append(b);}
$("ss-load-template").addEventListener("click",()=>{
 const template=SECTION_TEMPLATES[$("ss-template").value];if(!template)return;
 if(Object.keys(briefInput()).length&&!confirm("Neue Vorlage laden und das bisherige fachliche Briefing leeren?"))return;
 setBrief();
 list.splice(0,list.length,...template.sections.map(id=>createSection(id)));selected=0;renderList();status(template.label+"-Vorlage geladen. Beispieltexte bitte ersetzen.");
});
for(const id of ["ss-title","ss-body","ss-detail","ss-cta"]){$(id).addEventListener("input",()=>{
 if(selected<0)return;const field={"ss-title":"title","ss-body":"body","ss-detail":"detail","ss-cta":"cta"}[id];list[selected][field]=$(id).value;const row=listNode.children[selected]?.querySelector(".ss-item-title");if(row)row.textContent=list[selected].title;preview();status("Lokaler Entwurf aktualisiert.");
});}
$("ss-color").addEventListener("input",()=>{preview();status("Akzentfarbe aktualisiert.");});
for(const key of briefKeys)$("ss-brief-"+key).addEventListener("input",()=>{persist();status("Fachliches Briefing aktualisiert.");});
for(const button of document.querySelectorAll("[data-width]"))button.addEventListener("click",()=>{
 const width=button.dataset.width;frame.style.width="min("+width+"px, 100%)";for(const other of document.querySelectorAll("[data-width]"))other.setAttribute("aria-pressed",String(other===button));
});
$("ss-export").addEventListener("click",()=>{
 try{const source=renderSite(list,$("ss-color").value),blob=new Blob([source],{type:"text/html;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="website-entwurf.html";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status("HTML-Entwurf exportiert. Inhalte, Rechte und Pflichtangaben vor Veröffentlichung prüfen.");}
 catch{status("Mindestens einen gültigen Abschnitt einfügen.");}
});
{const l=store.load();
 if(l.value){setBrief(l.value.briefing);$("ss-color").value=l.value.color;list.splice(0,list.length,...l.value.sections);selected=0;renderList();status("Lokal gespeicherten Entwurf geladen.");}
 else{list.splice(0,list.length,...SECTION_TEMPLATES.barber.sections.map(id=>createSection(id)));selected=0;renderList();status(l.ok?"Barber-Beispiel geladen. Texte und Angaben sind Platzhalter.":l.error+" Barber-Beispiel geladen.");}}
mountHandoff({program:"sections-studio",collect:()=>sectionsHandoff(project())});
window.addEventListener("beforeunload",e=>{if(!saved){e.preventDefault();e.returnValue="";}});
window.addEventListener("pagehide",()=>{if(frameUrl)URL.revokeObjectURL(frameUrl);});
