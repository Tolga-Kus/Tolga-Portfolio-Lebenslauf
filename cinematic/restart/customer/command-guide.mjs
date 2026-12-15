// V111 deterministic command selection. No model, network, or action dispatch.
export const COMMANDS=Object.freeze({
 ramp:{label:'Lieferzeiten auswerten',hint:'Liefertermin, Ankunft, Entladebeginn und Entladeende eingeben.',tool:'logistics.ramp.analysis'},
 margin:{label:'Deckungsbeitrag berechnen',hint:'Nettoerlös, variable Kosten, Fixkosten und Stückzahl eingeben.',tool:'commerce.margin.analysis'},
 roi:{label:'Automatisierung kalkulieren',hint:'Zeitersparnis, Vorgänge, Stundenwert und Kosten eingeben.',tool:'automation.roi.analysis'},
 kit:{label:'RampenControl-Dateien erzeugen',hint:'Erzeugt fünf lokale Produktdateien. Kein Upload oder Verkauf.'},
 zip:{label:'Shopify-Lieferpaket vorbereiten',hint:'Erzeugt ein geprüftes ZIP und Übergabedaten. Kein Shopify-Upload.'},
 native:{label:'Landingpage-Auftrag vorbereiten',hint:'Speichern Sie zuerst einen Beratungsauftrag. Nativer Jarvis benötigt eine eigene Freigabe und einen verfügbaren Kanal.'},
 catalog:{label:'Fähigkeiten prüfen',hint:'Betreiberregister und separat freigeschaltete Kundenfunktionen anzeigen.'}
});
const patterns={
 ramp:/\b(?:rampe|rampencontrol|wartezeit(?:en)?|wareneingang|entladezeit|lieferzeit(?:en)?|verspaetung)\b/,
 margin:/\b(?:deckungsbeitrag|marge|gewinn(?:berechnung)?|fixkosten|stueckkosten)\b/,
 roi:/\b(?:roi|amortisation|zeitersparnis|wirtschaftlichkeit|automatisierungsrechner)\b/,
 kit:/\b(?:produktdatei(?:en)?|produktpaket|rampencontrol[- ]dateien)\b/,
 zip:/\b(?:zip|lieferpaket|shopify[- ]entwurfspaket)\b/,
 native:/\b(?:landingpage|landingpages|landing page|verkaufsseite)\b/,
 catalog:/\b(?:faehigkeit(?:en)?|funktionskatalog|werkzeugkatalog)\b/
};
export function chooseCommand(input){
 if(typeof input!=='string'||input.length>240||/[\u0000-\u001f]/.test(input)||!input.trim())return {status:'invalid',choices:[]};
 const q=input.toLocaleLowerCase('de-DE').replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss').trim();
 // These expressions are not an execution safety boundary: no selection can execute anything.
 // Explicit requests for external effects should not be mistaken for supported local tools.
 if(/\b(?:veroeffentlich\w*|hochladen|upload\w*|versenden|abschicken|bezahlen|abbuchen|loeschen|bestellen|kaufen|aktivieren|freischalten|deploy\w*)\b/.test(q))return {status:'unsupported',choices:[]};
 let choices=Object.keys(patterns).filter(k=>patterns[k].test(q));
 if(choices.includes('kit')&&choices.includes('ramp')&&/\brampencontrol\b/.test(q)&&!(/\b(?:wartezeit(?:en)?|wareneingang|entladezeit|lieferzeit(?:en)?|verspaetung|rampe)\b/.test(q)))choices=choices.filter(k=>k!=='ramp');
 return {status:choices.length===1?'matched':choices.length>1?'ambiguous':'unsupported',choices};
}
export function attachCommandGuide({parent,open}){
 const section=document.createElement('section');section.setAttribute('aria-label','Jarvis Auftragswegweiser');
 const make=(tag,label,container=section)=>{const e=document.createElement(tag);e.textContent=label;container.append(e);return e;};
 make('h3','Jarvis – Auftragswegweiser');make('p','Wählen Sie ein vorhandenes Programm anhand Ihres Ziels. Lokale Stichwortauswahl, kein KI-Aufruf. Nichts wird automatisch gestartet.');
 const form=make('form',''),label=make('label','Was möchten Sie erledigen?',form),input=make('input','',label);
 input.type='text';input.maxLength=240;input.required=true;input.placeholder='Wartezeiten berechnen';input.setAttribute('aria-label','Auftragsziel');
 const submit=make('button','Passendes Programm suchen',form);submit.type='submit';
 const result=make('p','');result.setAttribute('role','status');
 const actions=make('div','');
 const clear=()=>{input.value='';result.textContent='';actions.replaceChildren();};
 const render=(choices)=>{actions.replaceChildren();for(const id of choices){const c=COMMANDS[id];const p=make('p',c.hint,actions);const b=make('button',c.label+' – öffnen',actions);b.type='button';b.addEventListener('click',()=>{const notice=open(id);result.textContent=typeof notice==='string'?notice:'Programm ausgewählt. Prüfen Sie die Eingaben und starten Sie es ausdrücklich.';actions.replaceChildren();});}};
 form.addEventListener('submit',e=>{e.preventDefault();const p=chooseCommand(input.value);result.textContent=p.status==='matched'?'Ein passendes Programm gefunden.':p.status==='ambiguous'?'Mehrere passende Programme. Bitte eines auswählen.':p.status==='invalid'?'Bitte ein gültiges Ziel eingeben.':'Kein passendes ausführbares Programm erkannt. Externe Aktionen sind hier nicht verfügbar.';render(p.choices);});
 input.addEventListener('input',()=>{result.textContent='';actions.replaceChildren();});
 const examples=make('button','Verfügbare Programme anzeigen');examples.type='button';examples.addEventListener('click',()=>{result.textContent='Wählen Sie ein Programm. Kein Auftrag wird dadurch ausgeführt.';render(Object.keys(COMMANDS));});
 parent.prepend(section);return {clear};
}
