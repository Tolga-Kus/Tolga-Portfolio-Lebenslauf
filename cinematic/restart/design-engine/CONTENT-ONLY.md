# Verbindliche Qualitätsregel: Inhaltsänderung ist keine Neugestaltung

**Entscheidung des Owners, 20.12.2026:** Die installierten zwölf Branchenvorlagen
sollen vollständig und mit ihren ursprünglichen Animationen erhalten bleiben.
Nur unsinnige, unprofessionelle oder unpassende Inhalte dürfen redaktionell
korrigiert werden. Der vereinfachte Renderer aus PR #101 war für die
Vorlagengalerie deshalb eine Regression.

- Die gepinnten MIT-Quellvorlagen in `vendor/` sind unverändert und bleiben die
  Referenz. CSS, Schriftarten, Bilder, Navigation, Abschnittsreihenfolge,
  Layout-Markup, data-8b-Motion-Attribute und Originalruntime bleiben
  unverändert. Keine automatische Entfernung vollständiger Abschnitte.
- Die redaktionellen Änderungen stehen mit erwartetem Originaltext und Ersatz
  in `composer/native-copy.mjs`. Bei einem geänderten Original muss der Build
  abbrechen; niemals positionsblind überschreiben. Die Beispieltexte bleiben
  in der Originalsprache, damit die Typografie und die Wortmarken passen.
- Die veröffentlichten vollständigen Vorlagen unter `templates/` und
  `branchen/` nutzen dieselbe geprüfte Textbasis. Die Abschnittsgalerie zeigt
  dieselbe Version. Beispielpreise, Platzhalter, Team, Orte und Referenzen
  sind ausdrücklich fiktiv; keine Buchung oder echte Kundenanfrage in einer
  Branchenvorschau, aber die Formularstruktur und die native Bewegung bleiben.
- Freigegebene echte Kundendaten (Leistungen, Preise, Standort, Qualifikationen,
  Bilder und rechtliche Angaben) sind Voraussetzung für eine Kundenwebsite;
  keine erfundenen Erfolge oder Garantien. Bestehende individuelle Angebote
  behalten ihre separate Intake-, Ablauf- und Freigabelogik.
- Regressionstest vergleicht **alle Originalabschnitte, Tagfolge, sämtliche
  CSS-Blöcke und die exakte Originalruntime** auf jeder der zwölf Seiten.
  Browserprüfung zusätzlich auf Desktop und Mobilgeräten.

## Jarvis-Entwurf: native Layoutvorschau

Die Jarvis-Übergabe erhält einen eigenen Originaldesign-Modus mit genau
denselben 12 gepinnten vollständigen Vorlagen. Nur explizit geprüfte
Überschrift-, Unterzeile-, Kontaktaufruf-, Prosa- und FAQ-Slots werden aus dem
Jarvis-Brief gefüllt, sofern vollständige Texte in die jeweilige Slot-Größe
passen. FAQ-Frage und Antwort werden immer zusammen übernommen. Der Bericht
listet zugeordnete und noch offene Entwurfsfelder auf; keine Kürzungen oder
erfundenen Kundendaten. Alle anderen Inhalte bleiben gekennzeichnete
Vorlagenbeispiele.
Die separate Inhaltsansicht zeigt weiterhin den vollständigen Entwurf
(Problem, Lösung, Vorteile, Ablauf, FAQ). Kein Inhalt wird als bestätigt
ausgegeben. Der Originaldesign-Modus ist keine veröffentlichungsfähige
Kundenseite; die bestehende Angebots-/Intake-Pipeline bleibt unberührt.

### Vollständiger Kundenbrief pro Originaldesign

Der native Vorschaumodus erstellt einen JSON-Kundenbrief für alle
Originalabschnitte, Text-Slots, registrierten Fotos, Platzhalter und
branchenspezifischen Fakten. Originaltext, redaktionelles Beispiel und
Jarvis-Vorschlag sind getrennt. Ergänzende Prüfpunkte decken Kontaktdaten,
rechtliche Angaben, Medienrechte, Metadaten, Layout und Owner-Freigabe ab.
Das Briefing ist an den Vorlagen-Commit und die exakten Slot-Identitäten
gebunden. Kurze Designfragmente und Credits bleiben gesperrt.

Im Frontend-Studio kann der Brief exportiert und lokal erneut geprüft
werden. Nur value und evidence bearbeiten; angegebenen Nachweis
(owner_statement oder source_url mit reference) nicht mit verifiziertem
Nachweis verwechseln. Die reine Prüfung verändert weder die Vorschau noch den gespeicherten
Entwurf. Anschließend lassen sich gültige Textwerte per ausdrücklicher
Übernahme in derselben Originalvorlage anzeigen und wieder zurücksetzen.
Die Übernahme ist nur lokal; sie markiert keine Angaben als verifiziert.
Vorschau-Sicherheitshinweise bleiben gesperrt. Fakten, Medien, Kontakte
und Freigabedaten werden dabei nicht automatisch eingebaut.
Keine Freigabe, kein Versand, kein Deploy.
Serverseitige Faktenprüfung und authentifizierte Freigabekette fehlen noch.

### Eigene Medien im Originaldesign

Alle 265 registrierten Fotopositionen sind mit exakter Originaldatei
und bisheriger Bildbeschreibung im Kundenbrief verankert. Optional
kann ein eigenes lokales PNG-, JPEG- oder WebP-Bild in der Vorschau an
einer solchen Position eingesetzt werden; Beschreibung ist Pflicht.
Die Originalabmessungen, CSS, Animationen und Abschnittsstruktur bleiben
unverändert, alte srcset-Verweise werden für ersetzte Bilder entfernt.
Keine externen Bild-URLs, kein Upload, kein Speichern oder Veröffentlichen;
Datei und Bildrechte werden nicht als bestätigt ausgegeben. Grenzen:
2 MB pro Bild, 12 MB gesamt, 16 Megapixel je Bild im Browser. Das ist
keine dauerhafte Medienbibliothek; beim Design-/Entwurfswechsel
wird die lokale Bildauswahl verworfen.
