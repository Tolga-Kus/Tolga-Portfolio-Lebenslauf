// V92: deterministic site command router; never executes model-supplied URLs or business actions.
const routes=Object.freeze({
 home:{label:'Startseite',path:'',aliases:['startseite','hauptseite','portfolio','home']},
 services:{label:'Leistungen und Lösungen',path:'business/',aliases:['leistungen','lösungen','geschäftslösungen','business']},
 functions:{label:'Funktionsübersicht',path:'functions/',aliases:['funktionen','funktionsübersicht','fähigkeiten']},
 saas:{label:'Unternehmenswelt',path:'saas/',aliases:['unternehmenswelt','unternehmensplattform','plattform','saas','unternehmen']},
 board:{label:'Auftragsboard',path:'saas/#company-board',aliases:['aufträge','auftragsboard','auftragsmanagement','kanban']},
 office:{label:'Projektbüro',path:'saas/#company-office',aliases:['projektbüro','projektverwaltung','projekte','unternehmensdateien demo']},
 workspace:{label:'3D-Arbeitsplatz',path:'workspace/',aliases:['3d arbeitsplatz','3d-arbeitsplatz','virtueller arbeitsplatz','arbeitsplatz']},
 customer:{label:'Customer Cloud – geschützter Zugang',path:'customer/',aliases:['customer cloud','kundenbereich','kundenkonto','unternehmenszugang']},
 jarvis:{label:'JARVIS KI-Arbeitsplatz',path:'jarvis/',aliases:['jarvis','ki arbeitsplatz','ki-arbeitsplatz']},
 agents:{label:'JARVIS Auftragszentrale (lokale Demo)',path:'jarvis/?mode=agents',aliases:['agenten','auftragszentrale','agentenzentrale','agentur']},
 knowledge:{label:'JARVIS Wissenssuche',path:'jarvis/?mode=knowledge',aliases:['wissen','wissenssuche','wissensbasis']},
 documents:{label:'JARVIS Dokumentenwerkzeuge',path:'jarvis/?mode=documents',aliases:['dokumente','dokumentenwerkzeuge']},
 pilot:{label:'Pilotprojekt und Anfrage',path:'business/pilot.html',aliases:['pilotprojekt','pilot','anfrage','beratung']},
 contact:{label:'Kontakt',path:'#kontakt',aliases:['kontakt','kontaktaufnahme']}
});
export function resolveSiteCommand(value){
 if(typeof value!=='string'||value.length>160)return null;
 const q=value.trim().toLocaleLowerCase('de-DE').replace(/[?!]+$/,'').replace(/\s+/g,' ');
 const normalized=q.replace(/^(?:jarvis[,:]?\s+)?(?:öffne|zeige(?: mir)?|zeig(?: mir)?|gehe zu|geh zu|wechsel(?:e)? zu|navigiere zu|bring mich zu|öffnen)\s+(?:bitte\s+)?(?:(?:den|die|das|der|dem|zum|zur)\s+)?/,'').replace(/\s+bitte$/,'');
 const entry=Object.entries(routes).find(([,v])=>v.aliases.includes(normalized));
 return entry?{id:entry[0],label:entry[1].label,path:entry[1].path}:null;
}
export function mountSiteCommands(root,base){
 for(const target of root.querySelectorAll('[data-site-command]')){
  const mk=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el};
  const form=mk('form'),input=mk('input'),submit=mk('button','Ziel suchen'),result=mk('p'),link=mk('a','Bereich öffnen');
  input.type='text';input.maxLength=160;input.required=true;input.placeholder='Öffne das Auftragsboard';input.setAttribute('aria-label','JARVIS Webseitenbefehl');
  submit.type='submit';result.setAttribute('role','status');link.hidden=true;
  const title=mk('strong','JARVIS · Webseitensteuerung'),help=mk('p','Navigation ohne KI-Start. Wählen oder beschreiben Sie einen Bereich. Geschäftsaktionen sind damit nicht freigegeben.');
  const quick=mk('div');quick.style.display='flex';quick.style.flexWrap='wrap';quick.style.gap='6px';
  const display=cmd=>{link.hidden=true;link.removeAttribute('href');if(!cmd){result.textContent='Kein bekannter Bereich. Beispiele: Auftragsboard, 3D-Arbeitsplatz, Kundenbereich.';return}const url=new URL(cmd.path,base);if(url.origin!==base.origin)throw Error('Ungültiges Ziel');result.textContent='Gefunden: '+cmd.label;link.href=url.href;link.textContent=cmd.label+' öffnen ↗';link.hidden=false};
  for(const id of ['saas','board','office','workspace','customer','agents']){const b=mk('button',routes[id].label);b.type='button';b.onclick=()=>display({label:routes[id].label,path:routes[id].path});quick.append(b)}
  form.append(input,submit);form.onsubmit=e=>{e.preventDefault();display(resolveSiteCommand(input.value))};
  target.append(title,help,form,quick,result,link);
 }
}
