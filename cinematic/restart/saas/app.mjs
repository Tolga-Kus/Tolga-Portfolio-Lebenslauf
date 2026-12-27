const cat=JSON.parse(document.querySelector('#catalog').textContent);const $=s=>document.querySelector(s),mk=(tag,t='')=>{const el=document.createElement(tag);el.textContent=t;return el};let active=cat[0],last=null,rows=[],storage=true;const key='mos.saas.demo.jobs.v1';try{const v=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(v))rows=v.filter(x=>x&&typeof x.text==='string'&&typeof x.title==='string'&&typeof x.id==='string').slice(0,50)}catch{storage=false}
const eur=n=>n.toLocaleString('de-DE',{style:'currency',currency:'EUR'}),num=n=>Number(n),safe=n=>Number.isFinite(n)&&n>=0&&n<=1e9;
// Money is evaluated as integer minor units. Never infer a positive margin from float noise.
function euroCents(value){
 const raw=String(value??'').trim();
 if(!/^(?:\d{1,10}(?:\.\d{1,2})?|\.\d{1,2})$/.test(raw))throw Error('Beträge in EUR mit höchstens zwei Nachkommastellen eingeben.');
 const [whole,frac='']=raw.split('.'), cents=BigInt(whole||'0')*100n+BigInt(frac.padEnd(2,'0')||'0');
 if(cents>100000000000n)throw Error('Beträge prüfen.');return cents;
}
export function shopMargin(v){
 const price=euroCents(v.price),cost=euroCents(v.cost),fees=euroCents(v.fees),units=Number(v.units);
 if(String(v.units??'').trim()===''||!safe(units)||!Number.isInteger(units))throw Error('Bitte gültige ganze Stückzahl eingeben.');
 const unit=price-cost-fees;return {price,unit,total:unit*BigInt(units),units};
}
export function formatShopCents(value){
 const sign=value<0n?'-':'',abs=value<0n?-value:value;
 return sign+(abs/100n).toLocaleString('de-DE')+','+String(abs%100n).padStart(2,'0')+'\u00a0€';
}
export function shopProduct(values){
 const p=values?.product;return typeof p==='string'&&p.trim()&&p.length<=180?p.trim():'';
}
export function calculate(id,v){switch(id){
case 'warehouse':{const a=num(v.ordered),b=num(v.delivered);if(!safe(a)||!safe(b)||!Number.isInteger(a)||!Number.isInteger(b))throw Error('Bitte gültige ganze Mengen eingeben.');const delta=b-a;return ['Artikel: '+v.article,'Bestellt: '+a+' · geliefert: '+b,delta===0?'Keine Mengendifferenz.':delta<0?Math.abs(delta)+' Stück fehlen.':delta+' Stück zu viel.','Nächster Schritt: '+(delta===0?'Beleg prüfen und Buchung freigeben.':'Klärfall erstellen, Lieferung und Bestellung prüfen.'),'Keine Buchung ausgelöst.'].join('\n')}
case 'office':return 'Betreff: Rückfrage zu '+v.subject+'\n\nGuten Tag '+v.name+',\n\nvielen Dank für Ihre Nachricht zu '+v.subject+'. Damit wir Ihr Anliegen bearbeiten können, bitten wir um folgende Information: '+v.missing+'.\n\nMit freundlichen Grüßen\n\n[Entwurf – Inhalt prüfen; nicht versendet.]';
case 'sales':{const h=num(v.hours),r=num(v.rate);if(!safe(h)||!safe(r))throw Error('Stunden und Satz prüfen.');return 'Angebotsentwurf: '+v.service+'\n'+h+' Stunden × '+eur(r)+'\nNetto-Gesamt: '+eur(h*r)+'\nLeistungsumfang, Steuern, Zahlungsbedingungen und Abnahme vor Versand vereinbaren.'}
case 'shop':{const m=shopMargin(v),product=shopProduct(v);return (product?'Produkt: '+product:'Produktzuordnung: nicht bestätigt')+'\nDeckungsbeitrag je Einheit: '+formatShopCents(m.unit)+'\nDeckungsbeitrag für '+m.units+' Einheiten: '+formatShopCents(m.total)+'\nQuote: '+(m.price!==0n?(Number(m.unit)/Number(m.price)*100).toFixed(1)+' %':'nicht berechenbar')+'\nFixkosten, Steuern und Retouren nicht enthalten. Keine Preisänderung ausgeführt.'}
case 'workflow':return 'Trigger: '+v.trigger+'\nQuelle: '+v.source+'\n1. Eingabedaten validieren\n2. Regel: '+v.rule+'\n3. Ziel: '+v.target+'\n4. Berechtigung und Freigabe prüfen\n5. Rückmeldung / Fehler protokollieren\nTest: gültige, fehlende und doppelte Eingaben. Kein Workflow aktiviert.';
case 'marketing':return 'Briefing: '+v.product+'\nZielgruppe: '+v.audience+'\nKanal: '+v.channel+'\nZiel: '+v.goal+'\n1. Problem der Zielgruppe erklären\n2. Angebot und belegbaren Nutzen zeigen\n3. Praxisbeispiel und klaren CTA formulieren\n4. Medienrechte, Aussagen und Budget prüfen\nEntwurf – keine Kampagne veröffentlicht.';
case 'web':return 'Landingpage: '+v.offer+'\nHero: '+v.benefit+'\nProblem: '+v.problem+'\nAbschnitte: Lösung → konkretes Beispiel → Nachweis → Fragen → Kontakt\nCTA: Projekt anfragen\nAbnahme: mobile Darstellung, Tastaturbedienung, Links, Formulare und Ladezeit prüfen. Kein Deploy ausgelöst.';
case 'dev':return 'Review-Auftrag: '+v.scope+'\nRisiko: '+v.risk+'\nAbnahme: '+v.test+'\n1. Ausgangscommit festlegen\n2. Relevanten Code und Tests lesen\n3. Diff isoliert vorbereiten\n4. Regression und Fehlerfälle testen\n5. Review vor Merge\nKein Repository gelesen oder geändert.';
case 'media':{const d=num(v.duration);if(!Number.isInteger(d)||d<5||d>3600)throw Error('Bitte eine Länge zwischen 5 und 3600 Sekunden eingeben.');const a=Math.round(d*.2),b=Math.round(d*.7);return 'Storyboard: '+v.topic+'\nZielgruppe: '+v.audience+'\n0–'+a+' s: Problem zeigen\n'+a+'–'+b+' s: Lösungsablauf visualisieren\n'+b+'–'+d+' s: Ergebnis und Handlungsoption\nVor Produktion: Rechte, Aussagen, Format und Freigabe prüfen. Kein Video generiert.'}
case 'control':return 'Auftrag: '+v.task+'\nVerantwortlich: '+v.owner+'\nAbnahme: '+v.acceptance+'\nStatus: Entwurf\nPrüfung: Ziel, Datenzugriff, Risiken, Freigabe, Ergebnisbeleg\nKeine externe Aktion freigegeben.';default:throw Error('Unbekanntes Werkzeug.')}}
function say(s){$('#status').textContent=s}function saveRows(){try{localStorage.setItem(key,JSON.stringify(rows));return true}catch{storage=false;return false}}
function renderJobs(){const root=$('#jobs');root.replaceChildren();$('#saved-count').textContent=String(rows.length);if(!rows.length)root.append(mk('p','Noch keine lokalen Aufträge.'));for(const r of rows){const div=mk('div');div.className='job';const t=mk('div');t.append(mk('strong',r.title),mk('br'),mk('span',r.date||''));const open=mk('button','Öffnen');open.type='button';open.onclick=()=>{$('#result').textContent=r.text;last={title:r.title,text:r.text};$('#download').disabled=false;$('#save').disabled=true;$('#work').scrollIntoView({block:'start'});say('Gespeicherten Entwurf geöffnet.')};const del=mk('button','Entfernen');del.type='button';del.onclick=()=>{rows=rows.filter(x=>x.id!==r.id);saveRows();renderJobs()};div.append(t,open,del);root.append(div)}document.dispatchEvent(new Event('mos-demo-rows-changed'))}

// V76: transparent guided examples for every existing local tool; synthetic data only.
const guides={"warehouse":{"problem":"Lieferabweichungen werden beim Wareneingang zu spät erkannt.","method":"Bestellte und gelieferte Stückzahl vergleichen; den nächsten Prüfschritt ableiten.","benefit":"Fehlmengen vor einer möglichen Bestandsbuchung erkennen. Messbar: dokumentierte Abweichungen und Bearbeitungszeit pro Klärfall.","cases":[["4 Stück fehlen",{"article":"Karton A","ordered":120,"delivered":116},"4 Stück fehlen; Klärfall vorbereiten."],["Lieferung vollständig",{"article":"Palette B","ordered":48,"delivered":48},"Keine Mengendifferenz; Belegprüfung vor Buchung."]]},"office":{"problem":"Unvollständige Kundenanfragen erzeugen Rückfragen und Wartezeiten.","method":"Anliegen und fehlende Information in einen strukturierten Antwortentwurf übernehmen.","benefit":"Einheitliche Rückfragen statt wiederholtem Formulieren. Messbar: Zeit bis zum geprüften Entwurf.","cases":[["Wo bleibt meine Bestellung?",{"name":"Kundenteam","subject":"Lieferstatus","missing":"Bestellnummer"},"Antwortentwurf mit Bitte um die Bestellnummer."],["Reklamation ohne Beleg",{"name":"Serviceteam","subject":"Reklamation","missing":"Rechnungsnummer und Beschreibung des Mangels"},"Antwortentwurf mit den benötigten Informationen."]]},"sales":{"problem":"Angebote werden mit unterschiedlichen Stunden- und Preissätzen kalkuliert.","method":"Aufwand mit dem Stundensatz multiplizieren und Prüfpunkte für das Angebot ergänzen.","benefit":"Nachvollziehbare Nettokalkulation. Messbar: Zeit für die Kalkulation und Rechenfehler.","cases":[["Kleine Prozessanalyse",{"service":"Prozessanalyse","hours":12,"rate":75},"900 € netto."],["Automatisierungsprojekt",{"service":"Workflow-Implementierung","hours":40,"rate":90},"3.600 € netto; Umfang und Konditionen noch prüfen."]]},"shop":{"problem":"Umsatz allein zeigt nicht, ob ein Produkt wirtschaftlich ist.","method":"Verkaufspreis abzüglich Wareneinsatz und variabler Kosten berechnen.","benefit":"Verlustprodukte oder geringe Deckungsbeiträge früh erkennen. Messbar: Deckungsbeitrag pro Einheit.","cases":[["Profitables Produkt",{"product":"Musterprodukt – positives Szenario","price":35,"cost":12,"fees":5,"units":100},"18 € je Einheit, 1.800 € insgesamt vor Fixkosten."],["Verlustprodukt",{"product":"Musterprodukt – Verlustszenario","price":15,"cost":12,"fees":5,"units":50},"−2 € je Einheit, −100 € insgesamt vor Fixkosten."]]},"workflow":{"problem":"Bestellungen und andere Vorgänge müssen mehrfach manuell übertragen werden.","method":"Auslöser, Quelle, Ziel und Prüfregel in eine testbare Ablaufspezifikation überführen.","benefit":"Klare Anforderungen für eine spätere Integration. Messbar: manuelle Übertragungen und Fehler nach Umsetzung.","cases":[["Bestellung weiterleiten",{"trigger":"Neue Bestellung","source":"Shop","target":"Auftragsverwaltung","rule":"Bestellnummer vorhanden und nicht doppelt"},"Prüf- und Übergabeplan inklusive Fehlerfällen."],["Verspätete Lieferung",{"trigger":"Liefertermin überschritten","source":"Lieferterminliste","target":"Klärfallverwaltung","rule":"Lieferung offen und Solltermin überschritten"},"Entwurf für einen kontrollierten Klärfall-Workflow."]]},"marketing":{"problem":"Kampagnen starten ohne definiertes Angebot oder messbares Ziel.","method":"Produkt, Zielgruppe, Kanal und Ziel in ein Briefing mit Prüfpunkten übertragen.","benefit":"Verbindliche Kampagnenvorbereitung. Messbar nach Veröffentlichung: qualifizierte Anfragen pro Kampagne.","cases":[["B2B-Prozessberatung",{"product":"Digitale Prozessberatung","audience":"Logistikbetriebe","channel":"LinkedIn","goal":"Qualifizierte Projektanfragen"},"Briefing für eine B2B-Kampagne."],["Onlineshop-Produkt",{"product":"Digitaler Bestandsplaner","audience":"Kleine Händler","channel":"Instagram","goal":"Besuche auf der Produktseite"},"Kampagnenbriefing mit Zielgruppe und Handlungsaufforderung."]]},"web":{"problem":"Besucher verstehen das Angebot einer Webseite nicht oder finden keinen Kontaktweg.","method":"Angebot, Problem und Nutzen in eine Landingpage-Struktur mit Kontaktweg übersetzen.","benefit":"Ein klarer Kundenweg als Grundlage für eine Webseite. Messbar nach Umsetzung: Kontaktquote.","cases":[["Logistikdienstleistung",{"offer":"Prozessoptimierung","problem":"Doppelte Datenerfassung","benefit":"Weniger Übertragungsarbeit"},"Entwurf von Einstieg bis Kontakt."],["Buchungsanfragen",{"offer":"Beatbox-Workshop","problem":"Unklare Workshop-Inhalte","benefit":"Interaktives Lernen mit klarer Buchungsoption"},"Landingpage-Gliederung mit Nutzen und Abnahmepunkten."]]},"dev":{"problem":"Softwareänderungen werden ohne eindeutige Abnahmekriterien vorgenommen.","method":"Änderungsumfang, Risiko und Test in einen Review-Auftrag umwandeln.","benefit":"Prüfbare Entwicklungsaufgaben. Messbar: bestandene Regressionstests und Fehler nach Freigabe.","cases":[["Formularfehler",{"scope":"Validierung des Eingabeformulars","risk":"Fehlerhafte Datenübernahme","test":"Ungültige Eingaben werden abgewiesen"},"Review-Plan mit Regression und Freigabe."],["Doppelter Auftrag",{"scope":"Doppelte Bestellungen verhindern","risk":"Mehrfachverarbeitung","test":"Gleiche Auftrags-ID wird nur einmal verarbeitet"},"Prüfauftrag mit klarer Abnahme."]]},"media":{"problem":"Videoproduktionen beginnen ohne klare Aussage und Ablauf.","method":"Thema, Zielgruppe und Dauer in einen zeitlich gegliederten Storyboard-Entwurf umsetzen.","benefit":"Konkreter Produktionsplan vor dem Dreh. Messbar: Anzahl notwendiger Überarbeitungen.","cases":[["30-Sekunden-Prozessdemo",{"topic":"Vom Wareneingang zum Klärfall","audience":"Lagerleitung","duration":30},"Drei Abschnitte: 0–6, 6–21 und 21–30 Sekunden."],["60-Sekunden-Produktvorstellung",{"topic":"Digitaler Bestandsplaner","audience":"Kleine Händler","duration":60},"Storyboard mit 12, 42 und 60 Sekunden als Übergängen."]]},"control":{"problem":"Aufträge haben keine eindeutige Verantwortung und Abnahme.","method":"Auftrag, Verantwortlichen und Erfolgskriterium zu einem Freigabeentwurf verbinden.","benefit":"Nachvollziehbare Verantwortung und Kontrolle. Messbar: Anteil vollständig dokumentierter Aufträge.","cases":[["Bestandsabweichung klären",{"task":"Bestandsdifferenzen prüfen","owner":"Lagerleitung","acceptance":"Abweichungen dokumentiert"},"Kontrollauftrag mit definiertem Prüfergebnis."],["Website freigeben",{"task":"Landingpage prüfen","owner":"Projektleitung","acceptance":"Kontaktweg, Mobilansicht und Links geprüft"},"Freigabeentwurf mit Verantwortung und Abnahme."]]}};
function renderGuide(m){
 const g=guides[m.id]; if(!g)return;
 const intro=$('#module-intro'); intro.textContent='Wählen Sie ein Beispiel, übernehmen Sie die Daten und prüfen Sie das Ergebnis. Sie können alle Felder ändern.';
 let panel=$('#module-guide'); if(!panel){panel=mk('section');panel.id='module-guide';panel.setAttribute('aria-label','Praxisbeispiele und Nutzen');intro.parentElement.after(panel)}
 panel.replaceChildren();
 const info=mk('div'); info.style.cssText='display:grid;gap:8px;margin:12px 0';
 for(const [label,value] of [['Problem',g.problem],['So funktioniert es',g.method],['Nutzen und Messgröße',g.benefit]]){const p=mk('p');p.style.margin='0';p.append(mk('strong',label+': '),document.createTextNode(value));info.append(p)}
 panel.append(info,mk('h3','Beispiel ausprobieren'));
 const options=mk('div');options.style.cssText='display:grid;gap:10px;margin-bottom:16px';
 for(const [title,values,expected] of g.cases){const card=mk('div');card.style.cssText='border:1px solid currentColor;border-radius:12px;padding:12px';const heading=mk('strong',title);const detail=mk('p','Erwartetes Ergebnis: '+expected);detail.className='small';const b=mk('button','Beispieldaten übernehmen und auswerten');b.type='button';b.className='secondary';b.onclick=()=>{const form=$('#module-form');for(const [id,value] of Object.entries(values)){const input=form.elements.namedItem(id);if(input)input.value=String(value)}form.requestSubmit();$('#result').scrollIntoView({block:'nearest'});};card.append(heading,detail,b);options.append(card)}
 panel.append(options);const note=mk('p','Alle Beispiele sind synthetisch. Die Auswertung läuft lokal und erzeugt keine Buchung, keinen Versand und keine Veröffentlichung.');note.className='small';panel.append(note);
}
function select(m){active=m;last=null;renderGuide(m);$('#module-title').textContent=m.title;$('#area').textContent=m.area.toUpperCase();$('#case-link').href='../functions/fall-'+m.caseId+'.html';$('#project-link').href='../business/'+m.project+'.html';$('#result').textContent='Eingaben prüfen und Auswertung erstellen.';$('#save').disabled=true;$('#download').disabled=true;say('');const f=$('#module-form');f.replaceChildren();for(const [id,label,type,def] of m.fields){const l=mk('label',label),i=mk('input');i.name=id;i.type=type;i.value=def;i.required=true;if(type==='number'){i.min='0';i.max='1000000000';i.step='any'}else{i.maxLength=180}l.append(i);f.append(l)}const b=mk('button','Auswertung erstellen');b.type='submit';f.append(b);document.querySelectorAll('#module-nav button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.module===m.id)));document.documentElement.dataset.module=m.id}
for(const m of cat){const b=mk('button',m.area);b.type='button';b.dataset.module=m.id;b.onclick=()=>select(m);$('#module-nav').append(b)}
$('#module-form').onsubmit=e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.target));try{const text=calculate(active.id,v);last={title:active.title,text};$('#result').textContent=text;$('#save').disabled=false;$('#download').disabled=false;say('Lokale Auswertung erstellt. Keine externe Aktion.');document.documentElement.dataset.demoCompleted=active.id}catch(e){last=null;$('#save').disabled=true;$('#download').disabled=true;say(e.message)}};
$('#module-form').addEventListener('input',()=>{last=null;$('#result').textContent='Eingaben geändert. Bitte Auswertung erneut erstellen.';$('#save').disabled=true;$('#download').disabled=true});
$('#save').onclick=()=>{if(!last)return;if(rows.length>=50)return say('Maximal 50 Aufträge. Bitte exportieren und alte entfernen.');rows.unshift({...last,id:crypto.randomUUID?.()||String(Date.now()),date:new Date().toISOString().slice(0,10)});say(saveRows()?'Lokal gespeichert.':'Speicherung nicht möglich; bitte exportieren.');$('#save').disabled=true;renderJobs()};
export function dl(name,text,type){const url=URL.createObjectURL(new Blob([text],{type})),a=mk('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
$('#download').onclick=()=>{if(last)dl('maschine-entwurf.txt',last.text,'text/plain;charset=utf-8')};$('#export').onclick=()=>dl('maschine-demo.json',JSON.stringify(rows,null,2),'application/json');$('#clear').onclick=()=>$('#clear-confirm').hidden=false;$('#clear-no').onclick=()=>$('#clear-confirm').hidden=true;$('#clear-yes').onclick=()=>{rows=[];try{localStorage.removeItem(key)}catch{}renderJobs();$('#clear-confirm').hidden=true};select(active);renderJobs();document.documentElement.dataset.saasReady='true';
export function saveJourney(title,text){if(rows.length>=50)return false;const row={id:crypto.randomUUID?.()||String(Date.now()),title,text,date:new Date().toISOString().slice(0,10)};rows.unshift(row);if(!saveRows()){rows=rows.filter(x=>x.id!==row.id);return false}renderJobs();return true}


// V81: local multi-order dashboard. Independent of the single active process checkpoint.
const boardKey='mos.saas.demo.board.v1',states=['open','running','review','done'],labels={open:'Offen',running:'In Bearbeitung',review:'Zur Prüfung',done:'Abgeschlossen'},priorities=['normal','high','urgent'],priorityLabels={normal:'Normal',high:'Hoch',urgent:'Dringend'};
const cut=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
export function validateBoardItem(v){
 if(!v||typeof v!=='object'||!cut(v.id,100)||!cut(v.title,160)||!cat.some(m=>m.id===v.module)||!states.includes(v.state)||!priorities.includes(v.priority))throw Error('Ungültiger Auftrag.');
 const evidence=cut(v.evidence,20000),acceptance=cut(v.acceptance,500);
 if(!acceptance||(['review','done'].includes(v.state)&&!evidence))throw Error('Abnahmekriterium und gegebenenfalls Ergebnis erforderlich.');
 const project=cut(v.project,100)||'Allgemein';
 const history=Array.isArray(v.history)?v.history.slice(-40).filter(x=>x&&cut(x.at,40)&&cut(x.action,180)).map(x=>({at:cut(x.at,40),action:cut(x.action,180)})):[];
 return {id:cut(v.id,100),title:cut(v.title,160),module:v.module,state:v.state,priority:v.priority,acceptance,evidence,note:cut(v.note,4000),updated:cut(v.updated,40),project,history};
}
export function moveBoardItem(item,target){
 const v=validateBoardItem(item),allowed={open:['running'],running:['open','review'],review:['running','done'],done:['review']};
 if(!allowed[v.state].includes(target))throw Error('Dieser Statuswechsel ist nicht zulässig.');
 return validateBoardItem({...v,state:target});
}
let boardRows=[],boardWarning='';
try{const raw=JSON.parse(localStorage.getItem(boardKey)||'[]');if(!Array.isArray(raw)||raw.length>50)throw Error('Auftragsliste ungültig.');boardRows=raw.map(validateBoardItem);if(new Set(boardRows.map(x=>x.id)).size!==boardRows.length)throw Error('Doppelte Auftrags-ID.')}catch{boardRows=[];boardWarning='Lokale Auftragsliste konnte nicht geladen werden.'}
const boardPanel=mk('section');boardPanel.id='company-board';boardPanel.className='panel history';$('#history').before(boardPanel);
const boardIntro=mk('p','Verwalten Sie mehrere Beispielaufträge gleichzeitig. Statuswechsel und Abnahme sind manuell; die eigentliche Prozessdemo bearbeitet jeweils einen Ablauf. Keine Cloud-Synchronisierung oder externe Ausführung.');
const boardStatus=mk('p',boardWarning);boardStatus.id='board-status';boardStatus.setAttribute('role','status');
const boardSummary=mk('div');boardSummary.className='summary';const boardGrid=mk('div');boardGrid.id='board-columns';boardGrid.className='journey-cards';
const boardForm=mk('form');boardForm.id='board-form';
function field(name,title,type='input',options=[]){const l=mk('label',title),i=mk(type);i.name=name;i.required=true;if(type==='select'){for(const [v,t] of options){const o=mk('option',t);o.value=v;i.append(o)}}else{i.maxLength=name==='title'?160:500;i.placeholder=name==='title'?'z. B. Lieferabweichungen prüfen':'z. B. Abweichung und Folgeschritt dokumentiert'}l.append(i);return l}
boardForm.append(field('title','Auftrag'),field('module','Abteilung','select',cat.map(m=>[m.id,m.area])),field('priority','Priorität','select',priorities.map(p=>[p,priorityLabels[p]])),field('acceptance','Abnahmekriterium'),field('project','Projektordner (z. B. Pilot Logistik)'));boardForm.elements.namedItem('project').required=false;boardForm.elements.namedItem('project').maxLength=100;boardForm.elements.namedItem('project').placeholder='Allgemein';
const create=mk('button','Auftrag anlegen');create.type='submit';boardForm.append(create);
function boardCommit(next,message){try{localStorage.setItem(boardKey,JSON.stringify(next));boardRows=next;boardStatus.textContent=message;drawBoard();document.dispatchEvent(new Event('mos-board-changed'));return true}catch{boardStatus.textContent='Speicherung fehlgeschlagen. Keine Änderung übernommen.';return false}}
function updateBoard(id,patch,message){try{const previous=boardRows.find(x=>x.id===id);if(!previous)throw Error('Auftrag nicht gefunden.');const now=new Date().toISOString(),entry=patch.state?'Status: '+labels[previous.state]+' → '+labels[patch.state]:message;const next=validateBoardItem({...previous,...patch,updated:now,history:[...previous.history,{at:now,action:entry}]});return boardCommit(boardRows.map(x=>x.id===id?next:x),message)}catch(e){boardStatus.textContent=e.message;return false}}
function action(label,fn){const b=mk('button',label);b.type='button';b.className='secondary';b.onclick=fn;return b}
function drawBoard(){
 boardSummary.replaceChildren();for(const state of states){const b=mk('div');b.append(mk('strong',String(boardRows.filter(x=>x.state===state).length)),mk('span',labels[state]));boardSummary.append(b)}
 boardGrid.replaceChildren();
 for(const state of states){const col=mk('section');col.className='handoff';col.dataset.boardState=state;col.append(mk('h3',labels[state]));const list=boardRows.filter(x=>x.state===state).sort((a,b)=>priorities.indexOf(b.priority)-priorities.indexOf(a.priority));
 if(!list.length)col.append(mk('p','Keine Aufträge.'));
 for(const item of list){const card=mk('article');card.className='journey-card';card.dataset.orderId=item.id;card.append(mk('b',item.title),mk('span',cat.find(m=>m.id===item.module).area+' · '+priorityLabels[item.priority]),mk('span','Abnahme: '+item.acceptance),mk('span','Projekt: '+item.project));
 const details=mk('details');details.append(mk('summary','Ergebnis und Notizen'));
 const note=mk('textarea');note.value=item.note;note.maxLength=4000;note.placeholder='Lokale Notiz – nur Beispieldaten';note.setAttribute('aria-label','Auftragsnotiz');
 const evidence=mk('textarea');evidence.value=item.evidence;evidence.maxLength=20000;evidence.placeholder='Prüfergebnis oder Entwurf als Text';evidence.setAttribute('aria-label','Ergebnisdokument');
 for(const el of [note,evidence]){el.style.cssText='display:block;width:100%;min-height:90px;background:#080d15;color:inherit;border:1px solid #627084;border-radius:6px;margin:8px 0;padding:8px;font:inherit';el.disabled=item.state==='done'}
 details.append(note,evidence);const projectInput=mk('input');projectInput.value=item.project;projectInput.maxLength=100;projectInput.setAttribute('aria-label','Projektordner bearbeiten');projectInput.disabled=item.state==='done';details.append(projectInput);
 if(item.state!=='done'){
 const pick=mk('select');pick.setAttribute('aria-label','Gespeicherten Entwurf auswählen');pick.style.cssText='max-width:100%;background:#101823;color:inherit;padding:8px';const empty=mk('option','Gespeicherten Entwurf auswählen');empty.value='';pick.append(empty);
 for(const row of rows){const o=mk('option',row.title+' · '+(row.date||''));o.value=row.id;pick.append(o)}
 details.append(pick,action('Entwurf übernehmen',()=>{const row=rows.find(x=>x.id===pick.value);if(!row){boardStatus.textContent='Bitte einen Entwurf auswählen.';return}evidence.value=row.text.slice(0,20000);boardStatus.textContent='Entwurf eingefügt. Bitte Ergebnis speichern.'}),action('Notiz und Ergebnis speichern',()=>updateBoard(item.id,{note:note.value,evidence:evidence.value,project:projectInput.value},'Auftragsunterlagen gespeichert.')));
 }
 card.append(details);
 const buttons=mk('div');buttons.className='actions';
 const transitions={open:[['running','Bearbeitung starten']],running:[['open','Zurückstellen'],['review','Zur Prüfung vorlegen']],review:[['running','Nacharbeiten'],['done','Lokal abnehmen']],done:[['review','Erneut prüfen']]};
 for(const [target,label] of transitions[state])buttons.append(action(label,()=>{try{if(target==='done'&&!window.confirm('Ergebnis anhand des Abnahmekriteriums lokal bestätigen? Keine externe Freigabe.'))return;const moved=moveBoardItem(item,target);updateBoard(item.id,{state:moved.state},'Status aktualisiert.')}catch(e){boardStatus.textContent=e.message}}));
 buttons.append(action('Werkzeug öffnen',()=>{const m=cat.find(x=>x.id===item.module);select(m);$('#work').scrollIntoView({block:'start'})}),action('Exportieren',()=>dl('maschine-auftrag.txt',[item.title,labels[item.state],priorityLabels[item.priority],item.acceptance,'Projekt: '+item.project,item.note,item.evidence,'Verlauf: '+item.history.map(e=>e.at+' '+e.action).join('\n'),'Lokaler Demoauftrag – keine externe Ausführung.'].join('\n\n'),'text/plain;charset=utf-8')),action('Entfernen',()=>{if(window.confirm('Diesen lokalen Auftrag löschen?'))boardCommit(boardRows.filter(x=>x.id!==item.id),'Auftrag entfernt.')}));
 if(item.state==='running')buttons.append(action('An JARVIS übergeben',()=>handoffToJarvis(item)));card.append(buttons);col.append(card)}
 boardGrid.append(col)}
}
boardForm.onsubmit=e=>{e.preventDefault();if(boardRows.length>=50){boardStatus.textContent='Maximal 50 Aufträge. Bitte exportieren und alte entfernen.';return}try{const v=Object.fromEntries(new FormData(boardForm)),item=validateBoardItem({...v,id:crypto.randomUUID?.()||String(Date.now()),state:'open',evidence:'',note:'',updated:new Date().toISOString(),history:[{at:new Date().toISOString(),action:'Auftrag angelegt'}]});if(boardCommit([...boardRows,item],'Auftrag angelegt.'))boardForm.reset()}catch(e){boardStatus.textContent=e.message}};
const boardActions=mk('div');boardActions.className='actions';boardActions.append(action('Alle Aufträge exportieren',()=>dl('maschine-auftragsboard.json',JSON.stringify(boardRows,null,2),'application/json')),action('Auftragsboard löschen',()=>{if(window.confirm('Alle lokalen Aufträge und Notizen im Auftragsboard löschen?'))boardCommit([],'Auftragsboard geleert.')}));
boardPanel.append(mk('h2','Unternehmenscockpit · Auftragsmanagement'),boardIntro,boardForm,boardStatus,boardSummary,boardGrid,boardActions);
const boardLink=mk('a','Auftragsmanagement ↓');boardLink.href='#company-board';boardLink.className='button secondary';document.querySelector('.hero .actions').append(boardLink);
document.addEventListener('mos-demo-rows-changed',drawBoard);drawBoard();document.documentElement.dataset.boardReady='true';


// V82: project folders and document index are views of the existing order store, not a second database.
export function projectOverview(items){
 const groups=new Map();
 for(const raw of items){const item=validateBoardItem(raw);if(!groups.has(item.project))groups.set(item.project,[]);groups.get(item.project).push(item)}
 return [...groups].map(([name,orders])=>({name,orders,done:orders.filter(x=>x.state==='done').length,documents:orders.filter(x=>x.evidence).length})).sort((a,b)=>a.name.localeCompare(b.name,'de'));
}
const officePanel=mk('section');officePanel.id='company-office';officePanel.className='panel history';$('#history').before(officePanel);
const officeBody=mk('div'),officeSearch=mk('input');officeSearch.type='search';officeSearch.placeholder='Projekt, Auftrag oder Dokument suchen';officeSearch.setAttribute('aria-label','Projektablage durchsuchen');officeSearch.maxLength=120;
const officeLabel=mk('label','Projektablage durchsuchen');officeLabel.append(officeSearch);
const officeStatus=mk('p');officeStatus.setAttribute('role','status');
const officeActions=mk('div');officeActions.className='actions';
function openOrder(id){const card=[...boardGrid.querySelectorAll('[data-order-id]')].find(x=>x.dataset.orderId===id);if(!card){officeStatus.textContent='Auftrag nicht mehr verfügbar.';return}const d=card.querySelector('details');if(d)d.open=true;card.scrollIntoView({block:'center'});d?.querySelector('summary')?.focus({preventScroll:true})}
function drawOffice(){
 const q=officeSearch.value.trim().toLocaleLowerCase('de-DE'),groups=projectOverview(boardRows);
 const filtered=groups.map(g=>({...g,orders:g.orders.filter(x=>[g.name,x.title,x.note,x.evidence].some(t=>t.toLocaleLowerCase('de-DE').includes(q)))})).filter(g=>g.orders.length);
 officeBody.replaceChildren();officeStatus.textContent=groups.length+' Projektordner · '+boardRows.length+' Aufträge · '+boardRows.filter(x=>x.evidence).length+' Ergebnisdokumente';
 const metrics=mk('section');metrics.className='handoff';metrics.append(mk('h3','Abteilungskennzahlen'));
 const grid=mk('div');grid.className='journey-cards';
 for(const m of cat){const subset=boardRows.filter(x=>x.module===m.id),done=subset.filter(x=>x.state==='done').length,card=mk('div');card.className='journey-card';card.append(mk('b',m.area),mk('span',subset.length+' Aufträge · '+done+' abgeschlossen'),mk('span',subset.filter(x=>x.priority==='urgent'&&x.state!=='done').length+' dringende offene Aufträge'));grid.append(card)}metrics.append(grid);officeBody.append(metrics);
 const folders=mk('section');folders.className='handoff';folders.id='office-folders';folders.append(mk('h3','Projektordner und Ergebnisdokumente'));
 for(const g of filtered){const folder=mk('details');folder.open=true;folder.append(mk('summary',g.name+' · '+g.orders.length+' sichtbare Aufträge'));
 for(const item of g.orders){const card=mk('div');card.className='job';const text=mk('div');text.append(mk('strong',item.title),mk('br'),mk('span',labels[item.state]+' · '+cat.find(m=>m.id===item.module).area+' · '+(item.evidence?'Ergebnisdokument vorhanden':'Noch kein Ergebnisdokument')));const buttons=mk('div');buttons.className='actions';buttons.append(action('Auftrag öffnen',()=>openOrder(item.id)));if(item.evidence)buttons.append(action('Dokument herunterladen',()=>dl('maschine-ergebnis.txt',item.evidence,'text/plain;charset=utf-8')));card.append(text,buttons);folder.append(card)}
 folders.append(folder)}if(!filtered.length)folders.append(mk('p','Keine passenden Aufträge. Legen Sie einen Auftrag mit Projektordner an.'));officeBody.append(folders);
 const journal=mk('section');journal.id='office-journal';journal.className='handoff';journal.append(mk('h3','Aktivitätschronik der vorhandenen Aufträge'));
 const events=boardRows.flatMap(x=>x.history.map(e=>({...e,title:x.title,project:x.project}))).sort((a,b)=>b.at.localeCompare(a.at)).slice(0,100);
 for(const e of events)journal.append(mk('p',e.at+' · '+e.project+' / '+e.title+' · '+e.action));if(!events.length)journal.append(mk('p','Noch keine protokollierten Aktivitäten.'));journal.append(mk('p','Lokales, änderbares Demo-Protokoll; gelöschte Aufträge werden nicht historisiert. Kein revisionssicheres Audit-Log.'));officeBody.append(journal);
}
officeSearch.addEventListener('input',drawOffice);document.addEventListener('mos-board-changed',drawOffice);
officeActions.append(action('Projektübersicht exportieren',()=>dl('maschine-projektuebersicht.json',JSON.stringify(projectOverview(boardRows),null,2),'application/json')));
const jarvisLink=mk('a','JARVIS-Auftragsplanung öffnen ↗');jarvisLink.href='../jarvis/?mode=agents';jarvisLink.className='button secondary';officeActions.append(jarvisLink);
officePanel.append(mk('h2','Digitales Unternehmensbüro'),mk('p','Projektordner, Ergebnisdokumente und Abteilungskennzahlen aus Ihren lokalen Beispielaufträgen. Keine vertraulichen Unternehmensdaten eingeben. Die JARVIS-Verknüpfung öffnet die Auftragsplanung; Daten werden nicht automatisch übertragen.'),officeLabel,officeStatus,officeActions,officeBody);
const officeLink=mk('a','Projektbüro ↓');officeLink.href='#company-office';officeLink.className='button secondary';document.querySelector('.hero .actions').append(officeLink);
drawOffice();document.documentElement.dataset.officeReady='true';


// V83: explicitly authorized, same-tab handoff to the public local Jarvis planner.
const handoffKey='mos.saas.jarvis.handoff.v1',returnKey='mos.saas.jarvis.return.v1';
export function makeHandoff(item,token,now=Date.now()){
 const v=validateBoardItem(item);if(v.state!=='running'||typeof token!=='string'||!token||!Number.isFinite(now))throw Error('Auftrag muss in Bearbeitung sein.');
 const module=cat.find(m=>m.id===v.module);
 return {version:1,token,orderId:v.id,area:module.project,goal:('Projekt '+v.project+': '+v.title).slice(0,800),scope:'Ausschließlich synthetische Beispieldaten, lokale Planung.',acceptance:v.acceptance,created:now};
}
function handoffToJarvis(item){
 try{
  if(!window.confirm('Diesen Beispielauftrag an die lokale JARVIS-Auftragsplanung übergeben? Es werden keine externen Aktionen oder privaten Agenten gestartet.'))return;
  if((sessionStorage.getItem(handoffKey)||sessionStorage.getItem(returnKey))&&!window.confirm('Eine frühere lokale Übergabe oder Rückgabe ersetzen?'))return;
  const h=makeHandoff(item,crypto.randomUUID?.()||String(Date.now()));sessionStorage.setItem(handoffKey,JSON.stringify(h));sessionStorage.removeItem(returnKey);
  location.assign('../jarvis/?mode=agents');
 }catch(e){boardStatus.textContent='Übergabe nicht möglich: '+String(e.message).slice(0,180)}
}
function readReturn(){
 try{
  const h=JSON.parse(sessionStorage.getItem(handoffKey)||'null'),v=JSON.parse(sessionStorage.getItem(returnKey)||'null');
  if(!v)return null;
  if(!h||h.version!==1||v.version!==1||v.token!==h.token||v.orderId!==h.orderId||typeof v.report!=='string'||!v.report.trim()||v.report.length>20000||!Number.isFinite(h.created)||Date.now()-h.created>86400000||h.created>Date.now()+60000)return null;
  return v;
 }catch{return null}
}
const returnPanel=mk('section');returnPanel.className='handoff';returnPanel.id='board-jarvis-return';boardStatus.after(returnPanel);
function drawReturn(){
 returnPanel.replaceChildren();const v=readReturn();returnPanel.hidden=!v;if(!v)return;
 const item=boardRows.find(x=>x.id===v.orderId);
 returnPanel.append(mk('h3','JARVIS-Ergebnis zur Übernahme'),mk('p',item?'Auftrag: '+item.title:'Ursprünglicher Auftrag nicht mehr vorhanden.'));
 const preview=mk('pre',v.report);preview.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;max-height:300px;overflow:auto';returnPanel.append(preview);
 const save=action('JARVIS-Ergebnis übernehmen',()=>{
  const latest=readReturn(),target=boardRows.find(x=>x.id===latest?.orderId);
  if(!latest||!target||target.state!=='running'){boardStatus.textContent='Auftrag muss für die Rückgabe in Bearbeitung sein.';return}
  if(target.evidence&&!window.confirm('Vorhandenes Ergebnisdokument durch den JARVIS-Bericht ersetzen?'))return;
  if(!window.confirm('Lokalen JARVIS-Bericht als Ergebnisdokument übernehmen? Die fachliche Abnahme bleibt offen.'))return;
  if(updateBoard(target.id,{evidence:latest.report},'Lokaler JARVIS-Bericht übernommen. Fachliche Prüfung offen.')){sessionStorage.removeItem(returnKey);sessionStorage.removeItem(handoffKey);drawReturn()}
 });save.disabled=!item||item.state!=='running';returnPanel.append(save,action('Rückgabe verwerfen',()=>{if(window.confirm('Lokale JARVIS-Rückgabe verwerfen?')){sessionStorage.removeItem(returnKey);sessionStorage.removeItem(handoffKey);drawReturn()}}));
}
document.addEventListener('mos-board-changed',drawReturn);drawReturn();document.documentElement.dataset.jarvisHandoffReady='true';
