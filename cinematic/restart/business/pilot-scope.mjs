// Proposed local pilot tests, not performed checks or native permissions.
// Stable IDs are derived from the selected existing project category.
export const PILOT_TESTS=Object.freeze({
 logistik:[
  ['wareneingang','Wareneingang abstimmen','Erwartete, erhaltene, beschädigte und fehlende Positionen mit Testdaten erfassen.','Soll-Ist-Liste; Differenzen nachvollziehbar, keine Buchung.'],
  ['inventur','Bestandsabweichung prüfen','Abweichenden Ist-Bestand gegen eine fiktive Bestandsliste prüfen.','Abweichungsliste und offener Prüfschritt; kein Bestandswechsel.'],
  ['uebergabe','Schichtübergabe strukturieren','Offene, dringende und erledigte Vorgänge in einer Testübergabe trennen.','Übergabeliste mit Verantwortlichkeiten zur Abstimmung.']
 ],
 office:[
  ['eingang','Eingänge sortieren','Synthetische Nachrichten nach Bearbeitungsbedarf ordnen.','Prüfliste mit fehlenden Angaben; keine Nachricht gesendet.'],
  ['formular','Vollständigkeit prüfen','Testformular mit vollständigen und fehlenden Angaben vergleichen.','Fehlerhinweise und Prüfliste; keine Übertragung.'],
  ['uebergabe','Büroübergabe vorbereiten','Offene Aufgaben und nächste Schritte aus einem Beispiel ableiten.','Lokale Übergabe; Zuständigkeiten noch bestätigen.']
 ],
 sales:[
  ['anfragen','Anfrage qualifizieren','Fiktive Anfrage nach Bedarf, Umfang und offenen Angaben prüfen.','Qualifizierungsnotiz; keine Akquise oder Kontaktaufnahme.'],
  ['angebot','Angebot nachvollziehen','Aus bestätigtem Testbriefing einen unverbindlichen Entwurf erstellen.','Prüfbare Leistungsgrenzen; kein bindender Preis.'],
  ['nachfassen','Nachfassplan prüfen','Synthetische offene Vorgänge nach Status und nächstem Prüfschritt ordnen.','Lokaler Nachfassentwurf; kein Versand.']
 ],
 shop:[
  ['katalog','Produktdaten prüfen','Fiktive Artikel, Varianten und Verfügbarkeit auf Vollständigkeit prüfen.','Fehlerliste; keine Änderung im Live-Shop.'],
  ['warenkorb','Testwarenkorb nachvollziehen','Beispielartikel hinzufügen, Menge ändern und Summe prüfen.','Erwarteter Testbetrag; kein Checkout oder Zahlung.'],
  ['retoure','Retoure abgleichen','Beispielrückgabe auf Artikel, Menge und fehlende Angaben prüfen.','Prüfentwurf; keine Rückerstattung.']
 ],
 social:[
  ['trend','Trendbrief prüfen','Beispieltrend mit Quelle, Unsicherheit und Zielgruppe dokumentieren.','Nachvollziehbare Themenliste; keine Reichweitenzusage.'],
  ['inhalt','Content-Entwurf prüfen','Entwurf auf Aussage, Rechte und Zielgruppenpassung prüfen.','Prüfliste; keine Behauptung realer Medienrechte.'],
  ['planung','Publikationsplan prüfen','Vorgeschlagene Formate und Reihenfolge als Testplan erfassen.','Freigabeschritte; kein Upload oder Kommentar.']
 ],
 web:[
  ['ansicht','Responsive Ansicht prüfen','Entwurf auf schmalem Mobilbild und Desktop vergleichen.','Screenshots und Prüfliste; keine Veröffentlichung.'],
  ['funnel','Kundenweg nachvollziehen','Geplante interne Schritte vom Einstieg zum Angebotsbereich testen.','Navigationsprotokoll; keine Kontaktübertragung.'],
  ['freigabe','Inhalte und Grenzen prüfen','Leistungsbeschreibung, Rechtstexte und Medienrechte als offene Punkte erfassen.','Abnahmeliste; kein Hostingauftrag.']
 ],
 dev:[
  ['test','Codeänderung isoliert testen','Kleinen synthetischen Testfall vor und nach einer Änderung vergleichen.','Ein reproduzierbarer Testlauf; keine Änderung an Produktion.'],
  ['build','Build prüfen','Isolierten Build mit dokumentierter Umgebung ausführen.','Buildprotokoll; kein Deployment.'],
  ['review','Änderung begutachten','Diff, Sicherheitsgrenzen und Rückweg gemeinsam prüfen.','Reviewliste; kein automatischer Merge.']
 ],
 automation:[
  ['eingabe','Eingabevalidierung testen','Gültige, fehlende und widersprüchliche Testeingaben vergleichen.','Reproduzierbare Fehlermeldungen; keine externe Wirkung.'],
  ['wiederanlauf','Fehler und Wiederanlauf prüfen','Simulierten Zwischenschritt abbrechen und begrenzt neu versuchen.','Protokoll der Testzustände; keine Doppelaktion.'],
  ['freigabe','Manuelle Übergabe prüfen','Vorschau, offene Prüfung und Stopp vor einer externen Aktion demonstrieren.','Freigabepunkt; keine echte Ausführung.']
 ],
 production:[
  ['briefing','Medienbrief prüfen','Testbriefing und Storyboard auf Aussage, Format und Zielgruppe abgleichen.','Entwurf mit offenen Fragen; keine Produktionszusage.'],
  ['rechte','Materialrechte klären','Vorgesehene Medien und Freigabequellen als Prüfliste erfassen.','Dokumentierte offene Rechte; kein ungeklärtes Material verwenden.'],
  ['export','Lokalen Export prüfen','Testdatei auf Format, Lesbarkeit und Verständlichkeit prüfen.','Abnahmeliste; kein Upload.']
 ],
 control:[
  ['quellen','Datenquellen abgleichen','Synthetische vollständige und fehlende Quellen unterscheiden.','Quellenübersicht; keine erfundene Ist-Zahl.'],
  ['rechnung','Modell nachrechnen','Beispielannahmen und deren rechnerische Auswirkungen vergleichen.','Rechenprotokoll; keine Gewinnzusage.'],
  ['report','Entscheidung vorbereiten','Offene Prüfschritte, Messzeitraum und Zuständigkeiten zusammenführen.','Lokaler Bericht; keine Budgetfreigabe.']
 ]
});
for(const list of Object.values(PILOT_TESTS)){for(const entry of list)Object.freeze(entry);Object.freeze(list);}
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export function pilotScope(project,selected){
 if(!Object.hasOwn(PILOT_TESTS,project)||!Array.isArray(selected)||selected.length>3||new Set(selected).size!==selected.length||selected.some(v=>typeof v!=='string'||!PILOT_TESTS[project].some(x=>x[0]===v)))throw Error('Pilotprüfungen passen nicht zum Projektbereich.');
 return {project,selected:PILOT_TESTS[project].filter(x=>selected.includes(x[0])).map(x=>x[0])};
}
export function readPilotScope(value,project){
 if(value===null||value===undefined)return null;
 if(!exact(value,['project','selected'])||value.project!==project)throw Error('Pilotprüfungen passen nicht zum Projektbereich.');
 const p=pilotScope(project,value.selected);if(!p.selected.length)return null;
 return p;
}
export function pilotScopeTests(scope){
 if(!scope)return [];
 const p=readPilotScope(scope,scope.project);if(!p)return [];
 return PILOT_TESTS[p.project].filter(x=>p.selected.includes(x[0])).map(([id,title,action,evidence])=>({id,title,action,evidence}));
}
export function formatPilotScope(scope){
 const tests=pilotScopeTests(scope);if(!tests.length)return null;
 return ['Vorgeschlagene Pilotprüfungen – ausgewählt, noch nicht durchgeführt',...tests.map(x=>x.title+': '+x.action+' Nachweis: '+x.evidence),'Erfolgsschwellen, Testdaten und Zuständigkeiten gemeinsam abstimmen. Keine Abnahme, kein Auftrag, keine externe Ausführung.'].join('\n');
}
export function wirePilotScope(form,root,onChange=()=>{}){
 const box=root.getElementById('pilot-scope'),list=root.getElementById('pilot-scope-options'),status=root.getElementById('pilot-scope-status'),project=form?.elements?.namedItem('projekt');
 if(!box||!list||!status||!project)return ()=>null;
 let active='',selected=[];
 function render(){
  list.replaceChildren();box.hidden=!Object.hasOwn(PILOT_TESTS,active);
  if(box.hidden){status.textContent='';return}
  for(const [id,title,action,evidence] of PILOT_TESTS[active]){
   const label=root.createElement('label'),check=root.createElement('input'),body=root.createElement('span'),strong=root.createElement('strong');
   label.style.cssText='display:flex;align-items:flex-start;gap:8px;margin:9px 0;overflow-wrap:anywhere';
   check.type='checkbox';check.value=id;check.checked=selected.includes(id);check.dataset.pilotTest=id;check.style.flex='none';strong.textContent=title;
   body.append(strong,root.createElement('br'),root.createTextNode(action+' Nachweis: '+evidence));label.append(check,body);list.append(label);
   check.addEventListener('change',()=>{if(project.value!==active){sync();return}selected=pilotScope(active,[...list.querySelectorAll('input:checked')].map(e=>e.value)).selected;update();onChange();});
  }
  update();
 }
 function update(){status.textContent=selected.length?selected.length+' Prüfschritte ausgewählt – noch nicht durchgeführt.':'Optional: konkrete Tests für das Pilotgespräch auswählen.';}
 function sync(){if(active!==project.value){active=project.value;selected=[];render();return true}return false;}
 for(const type of ['input','change'])project.addEventListener(type,()=>{if(sync())onChange();});
 form.addEventListener('reset',()=>{active='';selected=[];render();});
 sync();
 const current=()=>{sync();if(!Object.hasOwn(PILOT_TESTS,active))return null;
  try{const actual=pilotScope(active,[...list.querySelectorAll('input:checked')].map(e=>e.value));selected=actual.selected;update();return readPilotScope(actual,active);}
  catch{selected=[];render();return null;}
 };
 return current;
}
