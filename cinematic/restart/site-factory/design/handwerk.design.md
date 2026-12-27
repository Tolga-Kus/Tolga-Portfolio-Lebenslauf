# DESIGN.md — Handwerk

> Machine-readable tokens: `../tokens.mjs` → `BRANCHES.handwerk`. If this file and the tokens differ, the tokens win.
> Format inspired by the DESIGN.md convention (VoltAgent/awesome-design-md, MIT). Original content, no brand copied.

## 1. Atmosphäre
Werkstatt-Plakat: klar, kräftig, direkt. Für Elektriker, Schreiner, Dachdecker, Maler, SHK.
Swiss/Brutal-Anleihen: harte Kanten, große Ziffern, sichtbares Raster. Keine Glanz-Effekte, keine Baustellen-Clipart.

## 2. Farben und Rollen
| Token | Hex | Rolle |
|---|---|---|
| bg | #f2efe8 | Papier-Hintergrund |
| surface | #fffdf8 | Flächen, Formular |
| text | #1d1a16 | Text |
| muted | #5b544a | Nebentext |
| accent | #c2410c | Signal-Orange: Hauptknopf, Nummern, Markierungen |
| accentText | #ffffff | Text auf Akzent |
| line | #d9d1c3 | Rasterlinien |
Kontrast aller Textpaare ≥ 4.5:1.

## 3. Typografie
- Display: `Arial Black` / Helvetica Neue, Versalien erlaubt, Hero bis 6.2rem, Zeilenhöhe .95.
- Text: Helvetica Neue 1–1.125rem, Zeilenhöhe 1.55.
- Große nummerierte Schritte (01, 02, 03) in Akzentfarbe.

## 4. Layout
- Sichtbares Raster mit 1px-Linien; Inhalte stoßen an Linien statt in schwebenden Karten.
- Hero: Riesen-Headline über volle Breite, darunter Leistungszeile + Notdienst-Telefon (falls vorhanden).
- Referenzen als Vorher/Nachher-Paare mit Ort und Jahr (nur echte Projekte).

## 5. Tiefe und Bewegung
- Flach, Radius 0. Tiefe nur über harte Versatz-Schatten bei Knöpfen (`4px 4px 0 #1d1a16`).
- Bewegung 600ms `cubic-bezier(.3,.7,.2,1)`, kurz und mechanisch; Knopf drückt beim Klick ein.
- `prefers-reduced-motion`: keine Bewegung.

## 6. Pflicht-Abschnitte
Hero · Leistungen · Ablauf (Anfrage → Termin → Angebot → Ausführung) · Referenzen · Einsatzgebiet · Anfrage mit Foto-Hinweis · Footer mit Impressum-Link.

## 7. Ehrlichkeit
Keine erfundenen Referenzen, Zertifikate, Meistertitel oder Garantien. Nur Angaben des Kunden. Platzhalter sichtbar als „Beispieltext“.

## 8. Prompt-Leitfaden für Agenten
„Baue eine Seite nach `handwerk.design.md`: Papier-Hintergrund, Signal-Orange, harte Kanten, sichtbares Raster, große nummerierte Schritte. Nur Token-Farben, keine externen Ressourcen.“
