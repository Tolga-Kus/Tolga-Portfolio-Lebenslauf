// Example content per branch. Every text is a visible placeholder ("Beispieltext") until the customer
// supplies real facts — no invented reviews, numbers, awards or qualifications.
const freeze=o=>Object.freeze(JSON.parse(JSON.stringify(o)));
export const EXAMPLES=freeze({
 barber:{
  brand:'Studio Beispiel',initial:'S',label:'01 / BARBER STUDIO',
  headline:'Präzise Schnitte. Ruhige Stunde.',
  lead:'Beispieltext: Klassischer Herrenschnitt, Bartpflege und Nassrasur — mit Termin, ohne Wartezeit.',
  cta:'Termin anfragen',
  services:[['Haarschnitt','Beispielpreis 32 €'],['Bart in Form','Beispielpreis 22 €'],['Nassrasur mit heißem Tuch','Beispielpreis 28 €'],['Schnitt + Bart','Beispielpreis 48 €']],
  steps:['Termin anfragen','Kurz besprechen, was du willst','Zurücklehnen'],
  faq:[['Muss ich einen Termin machen?','Beispieltext: Ja, damit niemand warten muss.'],['Wie bezahle ich?','Beispieltext: Bar oder Karte vor Ort.']],
  widgets:[['3','neue Terminanfragen'],['2','offene Nachrichten'],['1','Bestellung Pflegeprodukt'],['Mi','nächster freier Tag']],
 },
 praxis:{
  brand:'Praxis Beispiel',initial:'P',label:'PRAXIS / STUDIO',
  headline:'Zeit für dich. In guten Händen.',
  lead:'Beispieltext: Physiotherapie und Bewegung mit Ruhe und klarem Plan — für den ersten Termin genügt eine kurze Anfrage.',
  cta:'Ersten Termin anfragen',
  services:[['Erstgespräch','Beispieltext: Wir hören zu und planen gemeinsam.'],['Einzeltermin','Beispieltext: 45 Minuten, individuell.'],['Kurse','Beispieltext: kleine Gruppen.'],['Hausbesuch','Beispieltext: nach Absprache.']],
  steps:['Anfrage senden','Rückruf mit Terminvorschlag','Erster Termin'],
  faq:[['Brauche ich eine Verordnung?','Beispieltext: Für Kassenleistungen ja, für Selbstzahler nicht.'],['Wie lange dauert ein Termin?','Beispieltext: in der Regel 45 Minuten.']],
  widgets:[['4','Anfragen diese Woche'],['2','Rückrufe offen'],['6','Termine morgen'],['1','neue Nachricht']],
 },
 handwerk:{
  brand:'Werkstatt Beispiel',initial:'W',label:'HANDWERK',
  headline:'Sauber gemacht. Pünktlich fertig.',
  lead:'Beispieltext: Elektro, Montage und Reparatur in deiner Region — Anfrage mit Foto, Angebot schriftlich.',
  cta:'Anfrage mit Foto',
  services:[['Elektroinstallation','Beispieltext: Neubau und Sanierung.'],['Reparatur','Beispieltext: schnell und sauber.'],['Montage','Beispieltext: Leuchten, Geräte, Wallbox.'],['Prüfung','Beispieltext: nach Vorgabe des Kunden.']],
  steps:['Anfrage mit Foto','Termin vor Ort','Schriftliches Angebot','Ausführung'],
  faq:[['Wie schnell kommt ihr?','Beispieltext: nach Absprache, meist innerhalb weniger Tage.'],['Gibt es ein festes Angebot?','Beispieltext: ja, schriftlich vor Beginn.']],
  widgets:[['5','neue Anfragen'],['3','Angebote offen'],['2','Termine heute'],['1','Rechnung fällig']],
 },
});
