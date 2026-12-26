import {SCENARIOS,OUTCOMES,STRATEGIES,findRecipe,searchRecipes,summarize,relatedRecipes,validateRecipe,localTemplateForRecipe} from './chain-recipe-catalog.mjs';
const $=id=>document.getElementById(id);
const make=(tag,text,parent,className='')=>{const e=document.createElement(tag);e.textContent=text;if(className)e.className=className;parent.append(e);return e;};
const DOMAIN_LABELS={warehouse:'Lager & Logistik',commerce:'E-Commerce',agency:'Agentur',trade:'Handwerk',local:'Lokale Dienste',learning:'Lernen',office:'Büro',clinic:'Praxisorganisation',industry:'Industrie',software:'Software'};
const STAGE_LABELS={capture:'Datengrundlage',validate:'Prüfung',checkpoint:'Kontrollpunkt',draft:'Entwurf',manual_gate:'Manuelle Prüfung',local_export:'Lokale Übergabe',external_placeholder:'Externe Ausführung nicht angebunden'};
const GOAL_CARDS=[['process','Arbeit vereinfachen','Abläufe und Engpässe nachvollziehen'],['website','Webseite planen','Eine passende Leistungsseite vorbereiten'],['service','Ein Angebot vorbereiten','Leistungsumfang und Konditionen strukturieren'],['product','Digitales Produkt planen','Inhalt und Nutzen als Entwurf vorbereiten'],['quality','Qualität prüfen','Fehler und offene Abnahmepunkte finden'],['reporting','Ergebnisse auswerten','Kennzahlen und Quellen zusammenstellen']];
const format=n=>new Intl.NumberFormat('de-DE').format(n);let offset=0,result=null,current=null;
for(const d of [...new Set(SCENARIOS.map(s=>s.domain))])make('option',DOMAIN_LABELS[d],$('domain')).value=d;
for(const o of OUTCOMES)make('option',o.label,$('outcome')).value=o.id;
for(const t of STRATEGIES)make('option',t.label,$('strategy')).value=t.id;
for(const [id,title,description] of GOAL_CARDS){
 const b=make('button','',$('catalog-goals'));b.type='button';b.dataset.goal=id;make('strong',title,b);make('span',description,b);
 b.addEventListener('click',()=>{$('query').value='';$('domain').value='';$('outcome').value=id;$('strategy').value='review';$('status').value='candidate';offset=0;render();$('results-title').tabIndex=-1;$('results-title').focus();});
}
const count=summarize();for(const [n,label] of [[count.total,'Konfigurationen'],[count.eligible,'Geeignete Kandidaten'],[count.blocked,'Blockierte Kombinationen'],[count.nativeVerified,'Live nachgewiesen']]){const card=make('div','',$('catalog-stats'));make('strong',format(n),card);make('span',label,card);}
function showDetail(id){
 const r=findRecipe(id);if(!r||!validateRecipe(r))return;
 current=r;for(const b of $('results').querySelectorAll('button'))b.setAttribute('aria-current',String(b.dataset.recipe===id));
 $('detail-content').replaceChildren();const d=$('detail-content');
 make('h3',r.scenario.label+' · '+r.outcome.label,d);make('p',r.id,d,'muted');
 make('p',r.eligibility==='blocked'?'Blockierter Entwurf':'Geeigneter Planungsentwurf · nicht live geprüft',d,r.eligibility==='blocked'?'blocked':'badge');
 for(const reason of r.blockedReasons)make('p',reason,d,'blocked');
 make('p','Eingabe: '+r.scenario.input,d);make('p','Messgröße (noch nicht gemessen): '+r.scenario.metric,d);
 make('p','Strategie: '+r.strategy.label+' · '+r.strategy.precondition,d);
 make('p',r.capabilityStatus==='declared_draft_id_not_live_verified'?'Deklarierte Entwurfsfähigkeit (keine Live-Bestätigung): '+r.outcome.capability:'Lokales Konzept; keine native Fähigkeit zugeordnet.',d,'muted');
 make('p','Kein Ausführungsrecht, keine externe Wirkung, keine Freigabe.',d,'blocked');
 const template=localTemplateForRecipe(r.id);
 if(template){const a=make('a','Passende Teilvorlage öffnen: '+template.label,d,'template-link');a.href=template.href;make('p',template.scope+' Es werden nur Eingabefelder geöffnet, nichts berechnet oder gestartet.',d,'muted');}
 else make('p','Nur Plan ansehen. Für diese Kombination ist noch keine passende ausführbare Teilvorlage zugeordnet.',d,'muted');
 const list=make('ol','',d,'stages');
 for(const s of r.stages){
  const li=make('li','',list);make('strong',STAGE_LABELS[s.kind],li);
  make('p',s.id+' · '+(s.inputType||'Start')+' → '+(s.outputType||'Ende'),li,'muted');
  if(s.dependsOn.length)make('p','Voraussetzung: '+s.dependsOn.join(', '),li);
  for(const ev of s.requiredEvidence)make('p','Nachweis: '+ev,li);
  make('p',s.healing.maxRetries?'Max. '+s.healing.maxRetries+' lokale Wiederherstellungsversuche bei vorübergehendem Fehler; Validierungs- und Berechtigungsfehler stoppen.':'Keine automatische Wiederholung.',li,'muted');
 }
 const links=relatedRecipes(r.id);
 if(links.length){make('h3','Nächste mögliche Ketten',d);make('p','Nur Vorschläge zur erneuten manuellen Planung, keine automatische Übergabe oder Folgeausführung.',d,'muted');
  for(const link of links){const b=make('button',link.targetLabel,d);b.type='button';b.addEventListener('click',()=>showDetail(link.targetId));}}
 $('export').disabled=r.eligibility!=='candidate';$('detail-status').textContent='';$('detail-title').focus();
}
function render(){
 result=searchRecipes({query:$('query').value,domain:$('domain').value,outcome:$('outcome').value,strategy:$('strategy').value,status:$('status').value,offset,limit:20});
 $('results').replaceChildren();current=null;$('export').disabled=true;$('detail-content').replaceChildren(make('p','Wähle eine Kettenkonfiguration aus der Liste.',document.createDocumentFragment()));$('detail-status').textContent='';
 $('results-status').textContent=result.total?format(offset+1)+'–'+format(Math.min(offset+20,result.total))+' von '+format(result.total)+' Konfigurationen':'Keine passenden Konfigurationen.';
 for(const r of result.items){const li=make('li','',$('results'));const b=make('button','',li);b.type='button';b.dataset.recipe=r.id;make('strong',r.scenario.label+' · '+r.outcome.label,b);make('small',r.strategy.label+' · '+(r.eligibility==='candidate'?'Kandidat, nicht live geprüft':'Blockiert'),b);make('small','Plan ansehen',b,'plan-action');b.addEventListener('click',()=>showDetail(r.id));}
 $('prev').disabled=offset===0;$('next').disabled=offset+20>=result.total;
}
$('filters').addEventListener('submit',e=>{e.preventDefault();offset=0;render();});
$('filters').addEventListener('reset',()=>{queueMicrotask(()=>{offset=0;render();});});
$('prev').addEventListener('click',()=>{if(offset>=20){offset-=20;render();}});
$('next').addEventListener('click',()=>{if(result&&offset+20<result.total){offset+=20;render();}});
$('export').addEventListener('click',()=>{if(!current||current.eligibility!=='candidate'||!validateRecipe(current))return;
 const packet={schemaVersion:1,kind:'mos.customer.chain_recipe_plan',status:'DRAFT_ONLY',recipe:current,suggestedNextRecipes:relatedRecipes(current.id),authority:'none',executionAuthorized:false,externalEffect:false,nativeStatus:'not_verified'};
 const url=URL.createObjectURL(new Blob([JSON.stringify(packet,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=current.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('detail-status').textContent='Lokaler Plan heruntergeladen. Nichts ausgeführt.';
});
render();
