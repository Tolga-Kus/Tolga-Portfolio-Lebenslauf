// V93 – domain-specific, deterministic internal planning. No provider actions.
const PLANS={
  "logistics": [
    [
      "Prozessaufnahme",
      "Lieferplan, Wareneingangszeiten, Mengen und Abweichungsgründe anonymisiert erfassen.",
      "Datensatz mit Termin, Ankunft, Entladebeginn, Entladeende und Soll-/Ist-Menge.",
      "Fehlende oder widersprüchliche Zeitpunkte markieren."
    ],
    [
      "Analyse",
      "Wartezeit, Verspätung und Abfertigungsdauer getrennt auswerten.",
      "KPI-Tabelle pro Schicht sowie Liste offener Abweichungen.",
      "Keine fiktiven Messwerte; fehlende Werte bleiben unbekannt."
    ],
    [
      "Maßnahmen",
      "Engpassursachen und Verantwortliche priorisieren.",
      "Maßnahmenliste mit Zieltermin und Eskalationsregel.",
      "Vorher-Nachher-Messung mit identischer Definition."
    ],
    [
      "Abnahme",
      "Mit Lagerleitung eine kontrollierte Testschicht planen.",
      "Pilotprotokoll und Freigabeentscheidung.",
      "Keine Bestandsänderung ohne Systemfreigabe."
    ]
  ],
  "office": [
    [
      "Eingang",
      "Anfragen nach Thema, Frist und Zuständigkeit klassifizieren.",
      "Anonymisiertes Eingangsregister.",
      "Dublette und dringliche Fälle kennzeichnen."
    ],
    [
      "Bearbeitung",
      "Antwortentwurf aus bereitgestellten Fakten vorbereiten.",
      "Antwortvorlage mit Quellen und offenen Fragen.",
      "Keine erfundenen Zusagen oder Termine."
    ],
    [
      "Kontrolle",
      "Datenschutz und Empfänger prüfen.",
      "Prüfliste mit Verantwortlichem.",
      "Keine vertraulichen Daten an Unbefugte."
    ],
    [
      "Abnahme",
      "Versand durch berechtigte Person separat freigeben.",
      "Freigabeprotokoll.",
      "Kein automatischer Versand."
    ]
  ],
  "sales": [
    [
      "Bedarf",
      "Problem, Entscheider, Ziel und Belege erfassen.",
      "Qualifiziertes Kundenbriefing.",
      "Keine erfundenen Kontakte oder Kaufabsichten."
    ],
    [
      "Angebot",
      "Leistungsumfang, Ausschlüsse und Aufwand kalkulieren.",
      "Angebotsentwurf mit Annahmen.",
      "Preis und Nutzen getrennt von belegten Ergebnissen."
    ],
    [
      "Pilot",
      "Messbare Kriterien und Verantwortlichkeiten definieren.",
      "Pilotangebot mit Zeitplan.",
      "Keine garantierten Einsparungen."
    ],
    [
      "Abnahme",
      "Kontaktkanal, Einwilligung und Freigabe prüfen.",
      "Interner Übergabevermerk.",
      "Kein automatischer Versand oder Vertragsabschluss."
    ]
  ],
  "commerce": [
    [
      "Nachfrage",
      "Zielgruppe, Kaufproblem, Konkurrenz und Produktregister prüfen.",
      "Produktbriefing mit Nachfragebelegen und Dublettenprüfung.",
      "Marktbeleg ist keine eigene Kaufzusage."
    ],
    [
      "Produktion",
      "Lieferumfang, editierbare Dateien, Anleitung, Beispiele, Tests und Versionsmanifest spezifizieren.",
      "Produktionsauftrag mit Abnahmekriterien.",
      "Keine Datei als erstellt melden, bevor sie existiert."
    ],
    [
      "Kalkulation",
      "Nettoerlös, variable Kosten, Fixkosten und Gebühren erfassen.",
      "Deckungsbeitragsszenario; unbekannte Werte markieren.",
      "Testbestellungen vom Ist-Umsatz trennen."
    ],
    [
      "Auslieferung",
      "Entwurf, Dateiprüfsumme, Checkout und Zustellung zur Freigabe vorbereiten.",
      "Freigabecheckliste und Nachweisplan.",
      "Kein Upload, keine Veröffentlichung oder Abbuchung in dieser Ausführung."
    ]
  ],
  "coding": [
    [
      "Anforderungen",
      "Bestehende Architektur, Nutzerziel und Schnittstellen erfassen.",
      "Technische Spezifikation und Nicht-Ziele.",
      "Keine Secrets oder produktiven Zugangsdaten."
    ],
    [
      "Entwurf",
      "Kleine testbare Änderung und Rückrollstrategie definieren.",
      "Implementierungsplan mit betroffenen Komponenten.",
      "Keine Änderung fremder Projekte."
    ],
    [
      "Tests",
      "Positiv-, Negativ-, Mandanten- und Fehlerfälle planen.",
      "Abnahmetest-Matrix.",
      "Nicht ausgeführte Tests nicht als bestanden markieren."
    ],
    [
      "Abnahme",
      "Review, CI und Deployment separat freigeben.",
      "Release-Checkliste.",
      "Kein Merge oder Deploy."
    ]
  ],
  "automation": [
    [
      "Prozess",
      "Trigger, Eingaben, Zuständigkeit und Ziel definieren.",
      "Workflow-Spezifikation.",
      "Eindeutiger Trigger und klare Datenquelle."
    ],
    [
      "Sicherheit",
      "Berechtigungen, Kostenobergrenze und Freigabepunkte festlegen.",
      "Ausführungsvertrag.",
      "Keine unbeschränkten externen Aktionen."
    ],
    [
      "Fehlerbehandlung",
      "Dubletten, Timeouts und unklare Ergebnisse behandeln.",
      "Idempotenz- und Wiederanlaufkonzept.",
      "Kein automatischer Retry bei unklarem externem Effekt."
    ],
    [
      "Abnahme",
      "Testlauf und Provider-Nachweis planen.",
      "Testprotokoll und Freigabegate.",
      "Kein Workflow aktiviert."
    ]
  ],
  "marketing": [
    [
      "Zielgruppe",
      "Problem, Nutzen, Sprache und Kanal definieren.",
      "Zielgruppenbriefing.",
      "Keine unbelegten Leistungsversprechen."
    ],
    [
      "Produktion",
      "Kampagnenidee, Text, Bildbriefing und CTA spezifizieren.",
      "Content-Entwürfe und Medienauftrag.",
      "Nutzungsrechte und Originalität prüfen."
    ],
    [
      "Messung",
      "Reichweite, Klicks und Conversion mit Datenbasis planen.",
      "Messplan mit Ausgangswert.",
      "Keine erfundenen Kennzahlen."
    ],
    [
      "Abnahme",
      "Werbeaussagen, Budget und Kanalberechtigung prüfen.",
      "Freigabecheckliste.",
      "Keine Veröffentlichung oder Werbeausgabe."
    ]
  ],
  "quality": [
    [
      "Prüfumfang",
      "Anforderungen, Version und Belegquellen erfassen.",
      "Abnahmematrix.",
      "Jede Anforderung besitzt eine prüfbare Erwartung."
    ],
    [
      "Prüfung",
      "Normalfälle, Grenzwerte und Fehlerzustände spezifizieren.",
      "Testfallliste.",
      "Testdaten von produktiven Daten trennen."
    ],
    [
      "Nachweise",
      "Fehler, Prüfergebnis und Reproduktionsschritte dokumentieren.",
      "Befundliste mit Schweregrad.",
      "Unbekannt bleibt unbekannt."
    ],
    [
      "Freigabe",
      "Blocker und Rückrollplan bewerten.",
      "Abnahmeentscheidung zur fachlichen Prüfung.",
      "Keine ungeprüfte Produktivfreigabe."
    ]
  ]
};
export function buildDomainBrief(row){
 if(row?.mode!=="local_plan"||!Object.hasOwn(PLANS,row.domain)||typeof row.goal!=="string"||!row.goal.trim()||row.goal.length>1500||row.goal.includes("\x00"))throw Error("Ungültiger Planungsauftrag.");
 return ["MASCHINE OS – regelbasierter Beratungsentwurf (V93)","Ziel: "+row.goal,"Fachbereich: "+row.domain,"Vier vorbereitete Arbeitspakete (Status: geplant; nicht fachlich abgearbeitet).",...PLANS[row.domain].map(([name,task,artifact,accept],i)=>`${i+1}. ${name} · GEPLANT\nAufgabe: ${task}\nErwartetes Artefakt: ${artifact}\nAbnahmekriterium: ${accept}`),"Keine externe Ausführung, kein Modellaufruf, keine bestätigte Einsparung."].join("\n\n");
}
