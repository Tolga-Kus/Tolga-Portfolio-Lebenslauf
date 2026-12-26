import {calculate,saveJourney,dl,shopMargin,formatShopCents,shopProduct} from './app.mjs';
const $=s=>document.querySelector(s),mk=(tag,t='')=>{const el=document.createElement(tag);el.textContent=t;return el},cat=JSON.parse($('#catalog').textContent),chains=JSON.parse($('#chain-catalog').textContent);let active=null,step=0,parts=[],pending=null,complete=false,saved=false;
const cards=$('#journey-cards'),form=$('#journey-form'),result=$('#journey-result'),next=$('#journey-next'),stat=$('#journey-status');
// V77: guided scenarios, transparent handoffs and measurable acceptance criteria.
const guides={"warehouse":{"problem":"Lieferabweichungen werden beim Wareneingang zu spät erkannt.","method":"Bestellte und gelieferte Stückzahl vergleichen; den nächsten Prüfschritt ableiten.","benefit":"Fehlmengen vor einer möglichen Bestandsbuchung erkennen. Messbar: dokumentierte Abweichungen und Bearbeitungszeit pro Klärfall.","cases":[["4 Stück fehlen",{"article":"Karton A","ordered":120,"delivered":116},"4 Stück fehlen; Klärfall vorbereiten."],["Lieferung vollständig",{"article":"Palette B","ordered":48,"delivered":48},"Keine Mengendifferenz; Belegprüfung vor Buchung."]]},"office":{"problem":"Unvollständige Kundenanfragen erzeugen Rückfragen und Wartezeiten.","method":"Anliegen und fehlende Information in einen strukturierten Antwortentwurf übernehmen.","benefit":"Einheitliche Rückfragen statt wiederholtem Formulieren. Messbar: Zeit bis zum geprüften Entwurf.","cases":[["Wo bleibt meine Bestellung?",{"name":"Kundenteam","subject":"Lieferstatus","missing":"Bestellnummer"},"Antwortentwurf mit Bitte um die Bestellnummer."],["Reklamation ohne Beleg",{"name":"Serviceteam","subject":"Reklamation","missing":"Rechnungsnummer und Beschreibung des Mangels"},"Antwortentwurf mit den benötigten Informationen."]]},"sales":{"problem":"Angebote werden mit unterschiedlichen Stunden- und Preissätzen kalkuliert.","method":"Aufwand mit dem Stundensatz multiplizieren und Prüfpunkte für das Angebot ergänzen.","benefit":"Nachvollziehbare Nettokalkulation. Messbar: Zeit für die Kalkulation und Rechenfehler.","cases":[["Kleine Prozessanalyse",{"service":"Prozessanalyse","hours":12,"rate":75},"900 € netto."],["Automatisierungsprojekt",{"service":"Workflow-Implementierung","hours":40,"rate":90},"3.600 € netto; Umfang und Konditionen noch prüfen."]]},"shop":{"problem":"Umsatz allein zeigt nicht, ob ein Produkt wirtschaftlich ist.","method":"Verkaufspreis abzüglich Wareneinsatz und variabler Kosten berechnen.","benefit":"Verlustprodukte oder geringe Deckungsbeiträge früh erkennen. Messbar: Deckungsbeitrag pro Einheit.","cases":[["Profitables Produkt",{"product":"Musterprodukt – positives Szenario","price":35,"cost":12,"fees":5,"units":100},"18 € je Einheit, 1.800 € insgesamt vor Fixkosten."],["Verlustprodukt",{"product":"Musterprodukt – Verlustszenario","price":15,"cost":12,"fees":5,"units":50},"−2 € je Einheit, −100 € insgesamt vor Fixkosten."]]},"workflow":{"problem":"Bestellungen und andere Vorgänge müssen mehrfach manuell übertragen werden.","method":"Auslöser, Quelle, Ziel und Prüfregel in eine testbare Ablaufspezifikation überführen.","benefit":"Klare Anforderungen für eine spätere Integration. Messbar: manuelle Übertragungen und Fehler nach Umsetzung.","cases":[["Bestellung weiterleiten",{"trigger":"Neue Bestellung","source":"Shop","target":"Auftragsverwaltung","rule":"Bestellnummer vorhanden und nicht doppelt"},"Prüf- und Übergabeplan inklusive Fehlerfällen."],["Verspätete Lieferung",{"trigger":"Liefertermin überschritten","source":"Lieferterminliste","target":"Klärfallverwaltung","rule":"Lieferung offen und Solltermin überschritten"},"Entwurf für einen kontrollierten Klärfall-Workflow."]]},"marketing":{"problem":"Kampagnen starten ohne definiertes Angebot oder messbares Ziel.","method":"Produkt, Zielgruppe, Kanal und Ziel in ein Briefing mit Prüfpunkten übertragen.","benefit":"Verbindliche Kampagnenvorbereitung. Messbar nach Veröffentlichung: qualifizierte Anfragen pro Kampagne.","cases":[["B2B-Prozessberatung",{"product":"Digitale Prozessberatung","audience":"Logistikbetriebe","channel":"LinkedIn","goal":"Qualifizierte Projektanfragen"},"Briefing für eine B2B-Kampagne."],["Onlineshop-Produkt",{"product":"Digitaler Bestandsplaner","audience":"Kleine Händler","channel":"Instagram","goal":"Besuche auf der Produktseite"},"Kampagnenbriefing mit Zielgruppe und Handlungsaufforderung."]]},"web":{"problem":"Besucher verstehen das Angebot einer Webseite nicht oder finden keinen Kontaktweg.","method":"Angebot, Problem und Nutzen in eine Landingpage-Struktur mit Kontaktweg übersetzen.","benefit":"Ein klarer Kundenweg als Grundlage für eine Webseite. Messbar nach Umsetzung: Kontaktquote.","cases":[["Logistikdienstleistung",{"offer":"Prozessoptimierung","problem":"Doppelte Datenerfassung","benefit":"Weniger Übertragungsarbeit"},"Entwurf von Einstieg bis Kontakt."],["Buchungsanfragen",{"offer":"Beatbox-Workshop","problem":"Unklare Workshop-Inhalte","benefit":"Interaktives Lernen mit klarer Buchungsoption"},"Landingpage-Gliederung mit Nutzen und Abnahmepunkten."]]},"dev":{"problem":"Softwareänderungen werden ohne eindeutige Abnahmekriterien vorgenommen.","method":"Änderungsumfang, Risiko und Test in einen Review-Auftrag umwandeln.","benefit":"Prüfbare Entwicklungsaufgaben. Messbar: bestandene Regressionstests und Fehler nach Freigabe.","cases":[["Formularfehler",{"scope":"Validierung des Eingabeformulars","risk":"Fehlerhafte Datenübernahme","test":"Ungültige Eingaben werden abgewiesen"},"Review-Plan mit Regression und Freigabe."],["Doppelter Auftrag",{"scope":"Doppelte Bestellungen verhindern","risk":"Mehrfachverarbeitung","test":"Gleiche Auftrags-ID wird nur einmal verarbeitet"},"Prüfauftrag mit klarer Abnahme."]]},"media":{"problem":"Videoproduktionen beginnen ohne klare Aussage und Ablauf.","method":"Thema, Zielgruppe und Dauer in einen zeitlich gegliederten Storyboard-Entwurf umsetzen.","benefit":"Konkreter Produktionsplan vor dem Dreh. Messbar: Anzahl notwendiger Überarbeitungen.","cases":[["30-Sekunden-Prozessdemo",{"topic":"Vom Wareneingang zum Klärfall","audience":"Lagerleitung","duration":30},"Drei Abschnitte: 0–6, 6–21 und 21–30 Sekunden."],["60-Sekunden-Produktvorstellung",{"topic":"Digitaler Bestandsplaner","audience":"Kleine Händler","duration":60},"Storyboard mit 12, 42 und 60 Sekunden als Übergängen."]]},"control":{"problem":"Aufträge haben keine eindeutige Verantwortung und Abnahme.","method":"Auftrag, Verantwortlichen und Erfolgskriterium zu einem Freigabeentwurf verbinden.","benefit":"Nachvollziehbare Verantwortung und Kontrolle. Messbar: Anteil vollständig dokumentierter Aufträge.","cases":[["Bestandsabweichung klären",{"task":"Bestandsdifferenzen prüfen","owner":"Lagerleitung","acceptance":"Abweichungen dokumentiert"},"Kontrollauftrag mit definiertem Prüfergebnis."],["Website freigeben",{"task":"Landingpage prüfen","owner":"Projektleitung","acceptance":"Kontaktweg, Mobilansicht und Links geprüft"},"Freigabeentwurf mit Verantwortung und Abnahme."]]}};
const outcomes={
 logistics:{problem:'Fehlmengen und unklare Zuständigkeiten im Wareneingang.',benefit:'Abweichungen erkennen, Folgeaufgaben vorbereiten und Verantwortliche festlegen.',measure:'Klärzeit pro Abweichung und Anteil dokumentierter Wareneingänge.'},
 customer:{problem:'Kundenanfragen bleiben offen oder Angebote werden unvollständig kalkuliert.',benefit:'Rückfragen standardisieren und Angebotskosten nachvollziehbar berechnen.',measure:'Zeit bis zum geprüften Antwort- und Angebotsentwurf.'},
 commerce:{problem:'Produkte werden beworben, obwohl die variablen Kosten den Erlös übersteigen.',benefit:'Wirtschaftlichkeit vor Kampagnenfreigabe prüfen und Kundenweg vorbereiten.',measure:'Deckungsbeitrag je Einheit und qualifizierte Anfragen nach Umsetzung.'},
 engineering:{problem:'Änderungen werden ohne eindeutige Test- und Abnahmekriterien beauftragt.',benefit:'Risiken, Regressionstests und Verantwortung dokumentieren.',measure:'Anteil bestandener Abnahmetests nach Implementierung.'},
 creative:{problem:'Marketing, Video und Webseite verfolgen unterschiedliche Aussagen.',benefit:'Briefing, Storyboard und Kundenweg auf ein gemeinsames Angebot ausrichten.',measure:'Überarbeitungsschleifen und Kontaktquote nach Veröffentlichung.'}
};
const checkpointKey='mos.saas.journey.checkpoint.v1';
const checkpointStatus=mk('p');checkpointStatus.className='small';checkpointStatus.setAttribute('role','status');stat.after(checkpointStatus);
const back=mk('button','Vorherigen Schritt korrigieren');back.type='button';back.className='secondary';back.id='journey-back';back.hidden=true;$('#journey-reset').before(back);
const edit=mk('button','Letzten Schritt korrigieren');edit.type='button';edit.className='secondary';edit.id='journey-edit';$('#journey-export').after(edit);
function formValues(){return Object.fromEntries(new FormData(form))}
function persist(){
 try{
  if(!active){localStorage.removeItem(checkpointKey);checkpointStatus.textContent='Kein laufender Prozess gespeichert.';return}
  localStorage.setItem(checkpointKey,JSON.stringify({version:1,chain:active.id,parts:parts.map(p=>({values:p.values})),draft:complete?null:formValues(),saved:complete&&saved,assignments}));
  checkpointStatus.textContent='Arbeitsstand in diesem Browser gespeichert · nur Beispieldaten.';
 }catch{checkpointStatus.textContent='Arbeitsstand konnte nicht gespeichert werden. Browser nicht schließen oder Ergebnis exportieren.'}
}
function validValues(module,raw,strict,allowUnboundShop=false){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Ungültiger Arbeitsstand');
 const values={};
 for(const [id,,type] of module.fields){
  const v=raw[id];if(allowUnboundShop&&module.id==='shop'&&id==='product'&&(v===undefined||v==='')){values[id]='';continue}if(typeof v!=='string'||v.length>180)throw Error('Ungültiges Feld');
  if(strict&&(!v.trim()||(type==='number'&&(!Number.isFinite(Number(v))||Number(v)<0||Number(v)>1e9))))throw Error('Ungültige Eingabe');
  values[id]=v;
 }
 return values;
}
function restore(){
 try{
  const raw=localStorage.getItem(checkpointKey);if(!raw)return;
  const c=JSON.parse(raw),chain=chains.find(x=>x.id===c.chain);
  if(c.version!==1||!chain||!Array.isArray(c.parts)||c.parts.length>chain.modules.length)throw Error('Ungültiger Arbeitsstand');
  // Older local checkpoints can have no product identity. Do not bind a later label
  // retroactively; retain the old numbers and mark them unbound until recalculated.
  const legacyShop=chain.id==='commerce'&&(c.parts[0]?.values??c.draft);
  if(legacyShop&&c.parts.length){try{shopMargin(legacyShop)}catch{
   const m=cat.find(x=>x.id==='shop'),draft=validValues(m,legacyShop,false,true);begin(chain);drawStep(draft);persist();
   stat.textContent='Ältere Kalkulation benötigt eine erneute centgenaue Prüfung. Übernommene Teilergebnisse müssen neu ausgewertet werden; gespeicherte Arbeitsmappen bleiben unverändert.';return;
  }}
  const rebuilt=c.parts.map((p,i)=>{const m=cat.find(x=>x.id===chain.modules[i]),values=validValues(m,p.values,true,chain.id==='commerce'&&m.id==='shop');return {title:m.title,values,text:calculate(m.id,values)}});
  const done=rebuilt.length===chain.modules.length;
  const draft=done?null:validValues(cat.find(x=>x.id===chain.modules[rebuilt.length]),c.draft,false,chain.id==='commerce'&&rebuilt.length===0);
  begin(chain);assignments=validateAssignments(chain,c.assignments);parts=rebuilt;step=parts.length;saved=done&&c.saved===true;
  if(done){finish();$('#journey-save').disabled=saved}else{drawStep(draft);stat.textContent='Arbeitsstand wiederhergestellt. Bitte Eingaben prüfen und erneut auswerten.'+(chain.id==='creative'&&step>0?' Angebot und Zielgruppe werden aus dem ursprünglichen Briefing übernommen.':'');persist()}
 }catch{try{localStorage.removeItem(checkpointKey)}catch{}checkpointStatus.textContent='Der vorherige Arbeitsstand war nicht verfügbar oder ungültig.'}
}
function rewind(){
 if(!active||!parts.length)return;
 if(!window.confirm('Letzten übernommenen Schritt erneut bearbeiten? Nachfolgende Ergebnisse werden verworfen. Bereits gespeicherte Arbeitsmappen bleiben unverändert.'))return;
 const prev=parts.pop();step=parts.length;complete=false;saved=false;delete document.documentElement.dataset.journeyComplete;
 $('.journey-work').hidden=false;$('#journey-complete').hidden=true;$('#journey-save').disabled=false;drawStep(prev.values);persist();
}
back.onclick=rewind;edit.onclick=rewind;
function commerceEvidence(){
 const first=parts[0]?.values;if(!first)return null;
 const product=shopProduct(first),margin=shopMargin(first);
 const mismatched=Boolean(product&&((parts[1]&&parts[1].values.product.trim()!==product)||(parts[2]&&parts[2].values.offer.trim()!==product)));
 const unbound=!product||mismatched;
 const reasons=[...(unbound?['Produktzuordnung fehlt oder ist widersprüchlich. Kalkulation und Folgeentwürfe neu prüfen.']:[]),...(margin.unit<=0n?['nichtpositiver Deckungsbeitrag.']:[])];
 return {product,margin,unbound,reasons};
}
function lockedCommerceField(module,id){
 return active?.id==='commerce'&&Boolean(shopProduct(parts[0]?.values))&&((module==='marketing'&&id==='product')||(module==='web'&&id==='offer'));
}
function creativeMismatch(){
 const first=parts[0]?.values;if(!first)return false;
 return Boolean((parts[1]&&(parts[1].values.topic!==first.product||parts[1].values.audience!==first.audience))||(parts[2]&&parts[2].values.offer!==first.product));
}
function lockedCreativeField(module,id){
 return active?.id==='creative'&&Boolean(parts[0])&&((module==='media'&&(id==='topic'||id==='audience'))||(module==='web'&&id==='offer'));
}
function businessSummary(){
 const o=outcomes[active.id],v=parts[0]?.values||{};
 let evidence='Die übernommenen Teilentwürfe und ihre Eingaben stehen unten.',risk='Fachliche Prüfung und Freigabe durch den zuständigen Menschen erforderlich.';
 if(active.id==='logistics'&&parts.length){const d=Number(v.delivered)-Number(v.ordered);evidence='Artikel '+v.article+': '+Number(v.ordered)+' bestellt, '+Number(v.delivered)+' geliefert. Differenz: '+d+' Stück.';risk=d===0?'Beleg und Buchungsberechtigung prüfen.':'Abweichung klären; keine ungeprüfte Bestandsbuchung.'}
 if(active.id==='customer'&&parts[1]){const p=parts[1].values;evidence='Angebotskalkulation: '+(Number(p.hours)*Number(p.rate)).toLocaleString('de-DE',{style:'currency',currency:'EUR'})+' netto.';risk='Fehlende Kundeninformationen, Umfang und Konditionen vor Versand prüfen.'}
 if(active.id==='commerce'&&parts.length){const c=commerceEvidence();evidence='Produkt: '+(c.product||'nicht zugeordnet')+'; Deckungsbeitrag je Einheit: '+formatShopCents(c.margin.unit)+'; gesamt: '+formatShopCents(c.margin.total)+'.';risk=c.reasons.length?'STOPP für reale Kampagnenfreigabe: '+c.reasons.join(' ')+' Die folgenden Entwürfe sind ausschließlich Lernmaterial.':'Fixkosten, Retouren, Steuern, Budget und Werbeaussagen vor Freigabe prüfen.'}
 if(active.id==='engineering'&&parts.length)evidence='Vorgeschlagener Abnahmetest: '+v.test+'. Keine tatsächliche Testausführung.';
 if(active.id==='creative'&&parts[1]){evidence='Storyboard zu '+parts[1].values.topic+' mit '+parts[1].values.duration+' Sekunden; keine Medienproduktion ausgeführt.';if(creativeMismatch())risk='STOPP: Briefing, Storyboard und Landingpage stimmen nicht überein. Angebot und Zielgruppe im ursprünglichen Briefing korrigieren und Folgeschritte neu auswerten. Nur Lernmaterial.'}
 return ['PROBLEM: '+o.problem,'NUTZEN: '+o.benefit,'BEISPIELERGEBNIS: '+evidence,'MESSGRÖSSE: '+o.measure,'FREIGABEPRÜFUNG: '+risk,'STATUS: '+parts.length+'/'+active.modules.length+' Teilentwürfe übernommen. Keine reale Ausführung.'].join('\n');
}
function renderStepGuide(m,transfer){
 const g=guides[m.id],panel=mk('section');panel.className='handoff';panel.setAttribute('aria-label','Schritt verstehen und Beispiel laden');
 const h=mk('h3','Was passiert in diesem Schritt?');panel.append(h);
 for(const [label,value] of [['Problem',g.problem],['Vorgehen',g.method],['Nutzen',g.benefit]]){const p=mk('p');p.append(mk('strong',label+': '),document.createTextNode(value));panel.append(p)}
 const note=mk('p',step===0?'Wählen Sie einen Ausgangsfall. Sie können alle Beispieldaten ändern.':'Die Übergabefelder aus dem vorherigen Schritt bleiben beim Laden eines Beispiels erhalten. Ergänzen und prüfen Sie die übrigen Angaben.');note.className='small';panel.append(note);
 for(const [title,values,expected] of g.cases){const btn=mk('button',title+' laden');btn.type='button';btn.className='secondary';btn.onclick=()=>{for(const [id,value] of Object.entries(values)){const input=form.elements.namedItem(id);if(input&&!Object.hasOwn(transfer.fields,id))input.value=String(value)}form.dispatchEvent(new Event('input',{bubbles:true}));stat.textContent=step===0?'Beispiel geladen. Erwartung: '+expected:'Ergänzende Beispielwerte geladen. Übergabedaten bleiben erhalten; Ergebnis bitte neu prüfen.'};panel.append(btn)}
 if(active.id==='commerce'&&step>0&&parts[0]){const c=commerceEvidence();if(c.reasons.length){const warning=mk('p','Wirtschaftlichkeitswarnung: '+(c.margin.unit<=0n?'Deckungsbeitrag ist nicht positiv. ':'')+(c.unbound?'Produktzuordnung fehlt oder ist widersprüchlich. ':'')+'Keine reale Kampagne freigeben. Sie können den Lernprozess fortsetzen oder die Kalkulation korrigieren.');warning.setAttribute('role','status');panel.append(warning)}else{panel.append(mk('p','Die Kalkulation gehört ausschließlich zu: '+c.product+'. Bei einem anderen Produkt zuerst die Kalkulation korrigieren.'))}}
 if(active.id==='creative'&&step>0&&parts[0]){
  const warning=mk('p',creativeMismatch()?'STOPP: Älterer Storyboard-Entwurf widerspricht dem Briefing. Vorherigen Schritt korrigieren und neu prüfen.':'Angebot und Zielgruppe stammen aus dem Kampagnenbriefing. Änderungen dort vornehmen, damit Storyboard und Landingpage zusammenpassen.');
  if(creativeMismatch())warning.setAttribute('role','status');panel.append(warning)
 }
 return panel;
}

// V78: show actual workflow progress and transparent, hypothetical business impact.
const scenarios={
 logistics:{before:'Bestellung und Lieferbeleg manuell vergleichen, Rückfragen schreiben und Klärfälle nachhalten.',after:'Mengen einmal erfassen, Abweichung berechnen und den Klärentwurf weitergeben.',unit:'Wareneingänge',next:'Pilot mit synthetischen Lieferbelegen; Differenzberechnung, Ausnahmefall und Freigabe prüfen.'},
 customer:{before:'Nachrichten lesen, Rückfragen formulieren, Aufwand separat kalkulieren und Angebot prüfen.',after:'Antwortentwurf, Kalkulation und Freigabevorbereitung in einer Arbeitskette verbinden.',unit:'Kundenanfragen',next:'Pilot mit anonymisierten Anfragetypen; Antwortqualität, Preisberechnung und Freigabe messen.'},
 commerce:{before:'Produktkosten, Kampagnen und Webseiten unabhängig voneinander vorbereiten.',after:'Deckungsbeitrag vor dem Marketingbriefing auswerten und das Angebot weitergeben.',unit:'Produktprüfungen',next:'Pilot mit Testprodukten; positive und negative Deckungsbeiträge sowie Freigabewarnung prüfen.'},
 engineering:{before:'Fehlerbeschreibung, Entwicklerauftrag und Abnahmekriterien getrennt erfassen.',after:'Änderungsumfang, Risiko und Testkriterien als nachvollziehbaren Auftrag vorbereiten.',unit:'Entwicklungsaufträge',next:'Pilot mit isolierten Testaufgaben; Review, Testnachweis und Berechtigung vor Merge prüfen.'},
 creative:{before:'Marketingbriefing, Videoaufbau und Webseiteninhalte mehrfach abstimmen.',after:'Angebot und Zielgruppe zwischen Briefing, Storyboard und Webseitenentwurf übertragen.',unit:'Medienaufträge',next:'Pilot mit Beispielbriefing; Konsistenz, Medienrechte und Abnahme der Entwürfe prüfen.'}
};
export function estimateImpact({count,before,after,rate,monthlyCost}){
 const limits={count:100000,before:1440,after:1440,rate:1000,monthlyCost:1000000};
 for(const [k,max] of Object.entries(limits)){
  const raw={count,before,after,rate,monthlyCost}[k];
  if((typeof raw!=='string'&&typeof raw!=='number')||String(raw).trim()===''||!Number.isFinite(Number(raw))||Number(raw)<0||Number(raw)>max)throw Error('Bitte gültige Werte innerhalb der Feldgrenzen eingeben.');
 }
 const n=Number(count);if(!Number.isInteger(n))throw Error('Vorgänge müssen eine ganze Zahl sein.');
 const hoursBefore=n*Number(before)/60,hoursAfter=n*Number(after)/60,hours=hoursBefore-hoursAfter;
 const capacity=hours*Number(rate),net=capacity-Number(monthlyCost);
 return {hoursBefore,hoursAfter,hours,capacity,net,percent:hoursBefore>0?hours/hoursBefore*100:null};
}
const impactPanel=mk('section');impactPanel.className='handoff';impactPanel.id='journey-impact';$('#journey-steps').after(impactPanel);
const flowPanel=mk('section');flowPanel.className='handoff';flowPanel.id='journey-dataflow';$('#journey-steps').after(flowPanel);
const pilotPanel=mk('section');pilotPanel.className='handoff';pilotPanel.id='journey-pilot';$('#journey-complete').append(pilotPanel);
const fmt=n=>n.toLocaleString('de-DE',{maximumFractionDigits:2}),money=n=>n.toLocaleString('de-DE',{style:'currency',currency:'EUR'});
let impact=null,impactInput=null;
function detail(label,value){const p=mk('p');p.append(mk('strong',label+': '),document.createTextNode(value));return p}
function navLink(label,href){const a=mk('a',label);a.href=href;a.className='button secondary';return a}

// V80: department floor and role assignment reuse the existing deterministic process engine.
const departments={
 warehouse:{room:'Lager & Logistik',roles:['Lagerassistenz','Wareneingangsleitung'],output:'Mengenvergleich und Klärhinweis'},
 office:{room:'Servicebüro',roles:['Serviceassistenz','Serviceleitung'],output:'Antwortentwurf'},
 sales:{room:'Vertriebsbüro',roles:['Vertriebsassistenz','Vertriebsleitung'],output:'Nettokalkulation und Prüfpunkte'},
 shop:{room:'E-Commerce',roles:['Sortimentsassistenz','Shop-Management'],output:'Deckungsbeitrag'},
 workflow:{room:'Automatisierungszentrale',roles:['Workflow-Planung','Prozessverantwortung'],output:'Ablauf- und Fehlerfallplan'},
 marketing:{room:'Marketingstudio',roles:['Kampagnenassistenz','Marketingleitung'],output:'Kampagnenbriefing'},
 web:{room:'Webstudio',roles:['Webkonzeption','UX-Verantwortung'],output:'Landingpage-Struktur'},
 dev:{room:'Entwicklungslabor',roles:['Entwicklungsplanung','Technische Prüfung'],output:'Review- und Testauftrag'},
 media:{room:'Medienstudio',roles:['Storyboard-Assistenz','Produktionsleitung'],output:'Storyboard'},
 control:{room:'Leitstand',roles:['Qualitätsassistenz','Fachliche Freigabe'],output:'Prüf- und Freigabeentwurf'}
};
let assignments={};
function validateAssignments(chain,raw){
 const out={};
 for(const id of chain.modules){const options=departments[id].roles;out[id]=options.includes(raw?.[id])?raw[id]:options[0]}
 return out;
}
function roleFor(id){return assignments[id]||departments[id].roles[0]}
const floor=mk('section');floor.id='company-floor';floor.className='handoff';cards.before(floor);
const team=mk('section');team.id='company-team';team.className='handoff';flowPanel.after(team);
function renderFloor(){
 floor.replaceChildren(mk('h3','Unternehmenswelt · zehn Abteilungen'),mk('p','Wählen Sie einen Arbeitsplatz oder starten Sie einen abteilungsübergreifenden Auftrag. Rollen sind simulierte Zuständigkeiten; die Werkzeuge arbeiten lokal und regelbasiert.'));
 const map=mk('div');map.className='journey-cards';
 for(const m of cat){
  const d=departments[m.id],room=mk('article');room.className='journey-card';
  room.append(mk('b',d.room),mk('span',d.roles[0]+' · '+d.output));
  const open=mk('button','Werkzeug öffnen');open.type='button';open.className='secondary';open.onclick=()=>{const btn=[...document.querySelectorAll('#module-nav button')].find(x=>x.dataset.module===m.id);if(btn){btn.click();$('#work').scrollIntoView({block:'start'});$('#module-form input')?.focus({preventScroll:true})}};
  const linked=chains.find(c=>c.modules[0]===m.id)||chains.find(c=>c.modules.includes(m.id));
  const run=mk('button','Beispielprozess öffnen');run.type='button';run.className='secondary';run.onclick=()=>{begin(linked);if(active?.id===linked.id)$('#journey-run').scrollIntoView({block:'start'})};
  room.append(open,run,mk('span',linked.name));map.append(room);
 }
 floor.append(map);
 const links=mk('div');links.className='actions';links.append(navLink('JARVIS KI öffnen','../jarvis/'),navLink('Kundenzugang','../customer/'));floor.append(links);
}
function renderTeam(){
 if(!active)return;
 team.replaceChildren(mk('h3','Auftragsverteilung und Verantwortung'),mk('p','JARVIS-Demo koordiniert die Reihenfolge. Sie wählen simulierte Zuständigkeiten und übernehmen die Ergebnisse selbst. Keine echten Mitarbeiter oder autonomen KI-Agenten werden beauftragt.'));
 const summary=mk('div');summary.className='summary';
 for(const [label,value] of [['Teilaufträge',active.modules.length],['Übernommen',parts.length],['Offen',active.modules.length-parts.length]]){const el=mk('div');el.append(mk('strong',String(value)),mk('span',label));summary.append(el)}team.append(summary);
 const board=mk('div');board.className='journey-cards';
 for(const [i,id] of active.modules.entries()){
  const d=departments[id],m=cat.find(x=>x.id===id),card=mk('article');card.className='journey-card';
  const state=parts[i]?'Ergebnis übernommen':i===step&&!complete?(pending?'Ausgewertet · Übernahme offen':'In Bearbeitung'):'Wartet auf vorherigen Schritt';
  card.append(mk('b',d.room),mk('span',m.title),mk('em',state));
  const label=mk('label','Simulierte Zuständigkeit'),select=mk('select');select.name='role-'+id;select.style.cssText='max-width:100%;font:inherit;background:#101823;color:inherit;padding:8px;border:1px solid #627084;border-radius:6px';
  for(const name of d.roles){const opt=mk('option',name);opt.value=name;select.append(opt)}select.value=roleFor(id);select.disabled=Boolean(parts[i])||complete;
  select.onchange=()=>{assignments[id]=select.value;persist()};
  label.append(select);card.append(label,mk('span','Ergebnis: '+d.output));board.append(card);
 }
 team.append(board);
}
function responsibilityReport(){return active.modules.map((id,i)=>(i+1)+'. '+departments[id].room+' / '+roleFor(id)+' / '+(parts[i]?'übernommen':'offen')).join('\n')}

function showFlow(){
 if(!active)return;
 flowPanel.replaceChildren(mk('h3','So fließen Ihre Daten'));
 const list=mk('ol');list.className='journey-steps';
 active.modules.forEach((id,i)=>{
  const m=cat.find(x=>x.id===id),item=mk('li'),part=parts[i];
  if(part)item.className='done';else if(i===step&&!complete)item.setAttribute('aria-current','step');
  const label=part?'Übernommen':i===step&&!complete?'Aktiv':'Ausstehend';
  item.append(mk('strong',(i+1)+'. '+m.title),mk('br'),mk('span',label));
  if(part){const d=mk('details');const sum=mk('summary','Eingaben und Ergebnis');const pre=mk('pre',Object.entries(part.values).map(([k,v])=>k+': '+v).join('\n')+'\n\n'+part.text);d.append(sum,pre);item.append(d)}
  else if(i===step&&!complete){const t=handoff(id);const keys=Object.keys(t.fields);if(keys.length)item.append(mk('br'),mk('span',keys.length+' vorgeschlagene Übergabefelder'))}
  list.append(item);
 });
 flowPanel.append(list,mk('p',parts.length+' von '+active.modules.length+' Schritten übernommen. Die Verbindung ist eine lokale Demonstration; keine Daten werden an externe Systeme übermittelt.'));renderTeam();
}
function showImpact(){
 impact=null;impactInput=null;
 const c=scenarios[active.id];
 impactPanel.replaceChildren(mk('h3','Vorher und nachher – was könnte sich ändern?'),detail('Heute',c.before),detail('Mit dem geplanten Ablauf',c.after));
 const f=mk('form');f.id='journey-impact-form';
 const fields=[['count',c.unit+' pro Monat',200,100000,1],['before','Minuten pro Vorgang heute',12,1440,0.1],['after','Minuten pro Vorgang im Zielszenario',5,1440,0.1],['rate','Personalkosten pro Stunde in EUR',30,1000,0.01],['monthlyCost','Zusätzliche monatliche Kosten in EUR',150,1000000,0.01]];
 for(const [k,label,value,max,inc] of fields){const l=mk('label',label),i=mk('input');i.type='number';i.name=k;i.min='0';i.max=String(max);i.step=String(inc);i.required=true;i.value=String(value);l.append(i);f.append(l)}
 const b=mk('button','Potenzial berechnen');b.type='submit';f.append(b);
 const status=mk('div');status.setAttribute('role','status');status.className='handoff';
 function refresh(){
  try{
   if(!f.checkValidity())throw Error('Bitte alle Werte innerhalb der Feldgrenzen angeben.');
   impactInput=Object.fromEntries(new FormData(f));impact=estimateImpact(impactInput);
   const metrics=mk('div');metrics.className='summary';
   for(const [label,value] of [['Stunden heute / Monat',fmt(impact.hoursBefore)],['Stunden im Zielszenario',fmt(impact.hoursAfter)],['Zeitdifferenz / Monat',fmt(impact.hours)+' h']]){const card=mk('div');card.append(mk('strong',value),mk('span',label));metrics.append(card)}
   status.replaceChildren(metrics,detail('Rechnerischer Kapazitätswert',money(impact.capacity)+' / Monat'),detail('Nach zusätzlichen laufenden Kosten',money(impact.net)+' / Monat'),detail('Zeitänderung',impact.percent===null?'Keine Prozentangabe bei Ausgangswert null':fmt(impact.percent)+' % Zeitersparnis (negativ = Mehraufwand)'));
  }catch(e){impact=null;impactInput=null;status.textContent=e.message}
  if(complete)showPilot();
 }
 f.onsubmit=e=>{e.preventDefault();refresh()};f.addEventListener('input',refresh);
 impactPanel.append(f,status,mk('p','Frei änderbare Beispielannahmen, keine gemessenen Kundenergebnisse. Kapazitätswert ist keine garantierte Auszahlung oder Umsatzsteigerung. Einmalige Einführungskosten, Steuern, Auslastung und tatsächliche Realisierbarkeit sind separat zu prüfen.'));
 refresh();
}
function pilotText(){
 const c=scenarios[active.id],o=outcomes[active.id];
 const economics=impact&&impactInput?['ANNAHMEN (hypothetisch): '+impactInput.count+' Vorgänge/Monat; '+impactInput.before+' → '+impactInput.after+' Minuten; '+impactInput.rate+' EUR/h; '+impactInput.monthlyCost+' EUR/Monat zusätzliche Kosten.','Kapazitätsänderung: '+fmt(impact.hours)+' h/Monat; rechnerischer Wert nach laufenden Zusatzkosten: '+money(impact.net)+'/Monat. Keine garantierte Einsparung.']:['Wirtschaftlichkeitsannahmen fehlen oder sind ungültig.'];
 return ['PILOTBRIEF / ENTWURF – KEIN BEAUFTRAGTES PROJEKT',active.name,'Ziel: '+o.benefit,'Problem: '+o.problem,'Pilotumfang: '+c.next,'Messgröße: '+o.measure,...economics,'SIMULIERTE ZUSTÄNDIGKEITEN:',responsibilityReport(),'Abnahme: Ausgangswerte, Datenrechte, Integrationen, Fehlerfälle und fachliche Freigabe vor Produktivbetrieb vereinbaren.','Nächster Schritt: Entwurf im Erstgespräch prüfen; keine automatische Übermittlung.','',businessSummary()].join('\n');
}
function showPilot(){
 if(!complete||!active)return;
 pilotPanel.replaceChildren(mk('h3','Aus der Demo ein Pilotprojekt machen'),mk('p','Erstellen Sie einen unverbindlichen Projektbrief auf Basis des abgeschlossenen Beispielprozesses und Ihrer Rechnerannahmen.'));
 const pre=mk('pre',pilotText()),buttons=mk('div');buttons.className='actions';
 const download=mk('button','Pilotbrief herunterladen');download.type='button';download.onclick=()=>dl('maschine-pilotbrief.txt',pilotText(),'text/plain;charset=utf-8');
 buttons.append(download,navLink('Projekt besprechen ↗','../#kontakt'),navLink('JARVIS öffnen ↗','../jarvis/'),navLink('Customer Cloud ↗','../customer/'));
 pilotPanel.append(pre,buttons,mk('p','Die Links öffnen die jeweiligen Bereiche; der Brief wird nicht automatisch übertragen. Bitte nur Beispieldaten verwenden.'));
}

function renderCards(list){cards.replaceChildren();for(const chain of list){const b=mk('button');b.type='button';b.className='journey-card';b.dataset.chain=chain.id;b.setAttribute('aria-pressed',String(active?.id===chain.id));b.append(mk('b',chain.name),mk('span',chain.description),mk('span','Nutzen: '+outcomes[chain.id].benefit),mk('em',chain.modules.length+' Schritte · Ablauf öffnen ↗'));b.onclick=()=>begin(chain);cards.append(b)}}
$('#goal-form').onsubmit=e=>{e.preventDefault();const q=$('#goal').value.toLocaleLowerCase('de-DE').trim();const ranked=chains.map(c=>({c,score:c.keywords.filter(k=>q.includes(k)).length})).filter(x=>x.score).sort((a,b)=>b.score-a.score);renderCards(ranked.length?ranked.map(x=>x.c):chains);$('#goal-status').textContent=ranked.length?ranked.length+' passende Beispielprozesse anhand Ihrer Stichwörter. Wählen Sie einen Ablauf.':'Keine eindeutige Stichwortzuordnung. Wählen Sie einen der fünf Beispielprozesse.'};
function begin(c){if(active&&!complete&&parts.length&&!window.confirm('Bisherige nicht gespeicherte Teilergebnisse verwerfen?'))return;active=c;assignments=validateAssignments(c,null);step=0;parts=[];pending=null;complete=false;saved=false;delete document.documentElement.dataset.journeyComplete;$('#journey-run').hidden=false;$('#journey-complete').hidden=true;$('.journey-work').hidden=false;$('#journey-name').textContent=c.name;$('#journey-save').disabled=false;renderCards(chains);drawStep();showImpact();persist()}
function handoff(module){
 const prior=parts.at(-1),first=parts[0],fields={};if(!prior)return {fields,note:''};
 const v=prior.values||{},a=first.values||{};
 if(active.id==='logistics'&&module==='workflow'){const diff=Number(a.delivered)-Number(a.ordered);fields.source='Wareneingang / Lieferbeleg';fields.trigger=diff===0?'Liefermenge bestätigt':'Mengendifferenz festgestellt';fields.rule=a.article+': bestellt '+a.ordered+', geliefert '+a.delivered+'; Differenz '+diff;fields.target=diff===0?'Buchungsprüfung':'Klärfallverwaltung'}
 if(active.id==='logistics'&&module==='control'){fields.task='Wareneingang '+a.article+' – '+v.target;fields.acceptance=v.rule+'; Ergebnis dokumentiert'}
 if(active.id==='customer'&&module==='sales'){fields.service='Angebot zu '+a.subject+' (Umfang prüfen)'}
 if(active.id==='customer'&&module==='control'){fields.task='Angebot '+v.service+' prüfen';fields.acceptance='Kalkulation '+(Number(v.hours)*Number(v.rate)).toFixed(2)+' EUR netto; Leistungsumfang und Konditionen geprüft'}
 if(active.id==='commerce'&&module==='marketing'){const product=shopProduct(a),m=shopMargin(a);if(product)fields.product=product;fields.goal='Deckungsbeitrag je Einheit '+formatShopCents(m.unit).replace('\u00a0€',' EUR')+'; Angebot und Wirtschaftlichkeit prüfen'}
 if(active.id==='commerce'&&module==='web'){fields.offer=shopProduct(a)||v.product;fields.benefit='Angebot für '+v.audience+' – konkreten Kundennutzen ergänzen'}
 if(active.id==='engineering'&&module==='control'){fields.task='Review: '+v.scope;fields.acceptance=v.test}
 if(active.id==='creative'&&module==='media'){fields.topic=v.product;fields.audience=v.audience}
 if(active.id==='creative'&&module==='web'){fields.offer=a.product;fields.benefit='Angebot für '+a.audience+' – konkreten Kundennutzen ergänzen'}
 for(const k of Object.keys(fields))fields[k]=String(fields[k]).slice(0,180);
 return {fields,note:prior.title+'\n'+prior.text};
}
function drawStep(draft=null){back.hidden=step===0;const m=cat.find(x=>x.id===active.modules[step]);$('#journey-steps').replaceChildren(...active.modules.map((id,i)=>{const li=mk('li',(i<step?'✓ ':String(i+1).padStart(2,'0')+' · ')+cat.find(x=>x.id===id).title);if(i<step)li.className='done';if(i===step)li.setAttribute('aria-current','step');return li}));const transfer=handoff(m.id);$('#handoff').hidden=!transfer.note;$('#handoff-text').textContent=transfer.note;form.replaceChildren(mk('h3',m.title),renderStepGuide(m,transfer));for(const [id,label,type,def] of m.fields){const l=mk('label',label),i=mk('input');i.name=id;i.type=type;i.value=def;i.required=true;if(type==='number'){i.min='0';i.max='1000000000';i.step='any'}else i.maxLength=180;
if(m.id==='control'&&id==='task')i.value=active.name+' – Ergebnis prüfen';if(Object.hasOwn(transfer.fields,id)){i.value=transfer.fields[id];l.append(mk('span','Aus vorherigem Schritt übernommen – bitte prüfen'))}if(lockedCommerceField(m.id,id)){i.readOnly=true;l.append(mk('span','Produkt in der ersten Kalkulation korrigieren.'))}else if(lockedCreativeField(m.id,id)){i.readOnly=true;l.append(mk('span','Im ursprünglichen Kampagnenbriefing korrigieren.'))}else if(draft&&Object.hasOwn(draft,id))i.value=draft[id];l.append(i);form.append(l)}const b=mk('button','Schritt auswerten');b.type='submit';form.append(b);pending=null;next.disabled=true;result.textContent='Eingaben prüfen und auswerten.';stat.textContent='Schritt '+(step+1)+' von '+active.modules.length+'. Übernommene Daten und zusätzliche Beispielwerte vor Freigabe prüfen.';document.documentElement.dataset.journeyStep=String(step+1);showFlow()}
form.onsubmit=e=>{e.preventDefault();const m=cat.find(x=>x.id===active.modules[step]);try{const values=Object.fromEntries(new FormData(form));if(active.id==='commerce'){if(m.id==='shop'){const product=shopProduct(values);if(!product)throw Error('Produktbezeichnung eingeben.');values.product=product;}else{const field=m.id==='marketing'?'product':'offer';if(lockedCommerceField(m.id,field)&&values[field]?.trim()!==shopProduct(parts[0].values))throw Error('Produkt zuerst in der Kalkulation korrigieren.')}}if(active.id==='creative'&&step>0){const transfer=handoff(m.id);for(const [id,value] of Object.entries(transfer.fields))if(lockedCreativeField(m.id,id)&&values[id]!==value)throw Error('Angebot oder Zielgruppe zuerst im ursprünglichen Kampagnenbriefing korrigieren.');if(creativeMismatch())throw Error('Widersprüchliches älteres Briefing: vorherigen Schritt korrigieren und erneut auswerten.')}pending={title:m.title,values,text:calculate(m.id,values)};result.textContent=pending.text;next.disabled=false;stat.textContent='Auswertung bereit. Prüfen und als Entwurf übernehmen.';renderTeam()}catch(e){pending=null;next.disabled=true;result.textContent='Keine gültige Auswertung. Eingaben korrigieren.';stat.textContent=e.message;renderTeam()}};
form.addEventListener('input',()=>{pending=null;next.disabled=true;result.textContent='Eingaben geändert. Bitte erneut auswerten.';renderTeam();persist()});
next.onclick=()=>{if(!pending||complete)return;parts.push(pending);step++;if(step<active.modules.length){drawStep();persist();return}finish()};
function finish(){complete=true;back.hidden=true;$('.journey-work').hidden=true;$('#handoff').hidden=true;$('#journey-steps').querySelectorAll('li').forEach(li=>{li.className='done';li.removeAttribute('aria-current')});$('#journey-report').textContent=active.name+'\nLOKALER PROZESSENTWURF / BEISPIELDATEN\n\n'+businessSummary()+'\n\n'+parts.map((p,i)=>(i+1)+'. '+p.title+'\n'+p.text).join('\n\n')+'\n\nAbnahme: Eingaben, Übergaben, Berechtigungen und tatsächliche Zielsysteme vor Umsetzung prüfen.';$('#journey-complete').hidden=false;stat.textContent='Alle Schritte übernommen. Keine externe Ausführung.';document.documentElement.dataset.journeyComplete=active.id;$('#journey-save').disabled=saved;showFlow();showPilot();persist()}
$('#journey-reset').onclick=()=>{if(parts.length&&!complete&&!window.confirm('Nicht gespeicherte Teilergebnisse verwerfen?'))return;active=null;assignments={};parts=[];pending=null;step=0;complete=false;saved=false;$('#journey-run').hidden=true;delete document.documentElement.dataset.journeyComplete;renderCards(chains);persist()};
$('#journey-save').onclick=()=>{if(!complete||saved)return;if(saveJourney(active.name,$('#journey-report').textContent)){saved=true;$('#journey-save').disabled=true;stat.textContent='Arbeitsmappe lokal gespeichert.';persist()}else stat.textContent='Speicherung fehlgeschlagen oder Auftragslimit erreicht. Bitte herunterladen.'};
$('#journey-export').onclick=()=>{if(complete)dl('maschine-prozessentwurf.txt',$('#journey-report').textContent,'text/plain;charset=utf-8')};renderFloor();renderCards(chains);restore();document.documentElement.dataset.journeyReady='true';