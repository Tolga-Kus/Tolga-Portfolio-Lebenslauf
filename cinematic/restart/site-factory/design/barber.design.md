# DESIGN.md — Barber Studio

> Machine-readable tokens: `../tokens.mjs` → `BRANCHES.barber`. If this file and the tokens differ, the tokens win.
> Format inspired by the DESIGN.md convention (VoltAgent/awesome-design-md, MIT). Original content, no brand copied.

## 1. Atmosphäre
Dunkles Atelier nach Ladenschluss: warmes Licht auf Messing, Leder, Holz. Ruhig, handwerklich, selbstbewusst.
Kein Neon, kein Glitzer, keine Stock-Klischees (Schnurrbart-Icons, Rasiermesser-Clipart).

## 2. Farben und Rollen
| Token | Hex | Rolle |
|---|---|---|
| bg | #0f0d0b | Seitenhintergrund |
| surface | #1b1814 | Karten, Formular, Preisliste |
| text | #f3ece2 | Fließtext, Überschriften |
| muted | #b9ad9c | Nebentext, Bildunterschriften |
| accent | #c9a35b | EIN Hauptknopf pro Ansicht, feine Linien, Ziffern |
| accentText | #0f0d0b | Text auf Akzentfläche |
| line | #3a332b | Trennlinien (1px) |
Akzent sparsam: höchstens ~5 % der Fläche. Kontrast aller Textpaare ≥ 4.5:1 (geprüft in `quality.mjs`).

## 3. Typografie
- Display: Serif (`Iowan Old Style`, Palatino, Georgia) — groß, eng gesetzt (`letter-spacing:-.02em`), Hero bis 6rem.
- Text: Humanist Sans (`Avenir Next`, Segoe UI) 1–1.125rem, Zeilenhöhe 1.6.
- Kleine Labels in Versalien mit `letter-spacing:.18em`, Akzentfarbe, nummeriert („01 / STUDIO“).
- Keine Webfonts von außen; nur lokale Systemschriften.

## 4. Layout
- Editorial: asymmetrisches 12er-Raster, Hero-Text links 7 Spalten, Bild rechts angeschnitten.
- Großzügiger Rhythmus: Abschnittsabstand `clamp(4rem,3rem + 5vw,9rem)`; innen engere Gruppen.
- Preisliste als Tabelle mit gepunkteter Führungslinie, nicht als Karten-Raster.

## 5. Tiefe und Bewegung
- Tiefe über Licht: weiche radiale Aufhellung hinter dem Hero, sonst flach. Radius 2px.
- Bewegung 900ms `cubic-bezier(.16,1,.3,1)`, nur `transform`/`opacity`. Einblenden beim Scrollen einmalig.
- `prefers-reduced-motion`: alles sofort sichtbar, keine Bewegung.

## 6. Pflicht-Abschnitte
Hero (mit App-Einzug optional) · Leistungen + Preise · Galerie/Studio · Ablauf (Termin in 3 Schritten) · Öffnungszeiten + Adresse · Anfrage/Termin · Footer mit Impressum-Link.

## 7. Ehrlichkeit
Keine erfundenen Bewertungen, Kundenzahlen, Auszeichnungen. Platzhalter sichtbar als „Beispieltext“. Fotos nur mit Lizenz, als Symbolfoto gekennzeichnet, bis echte Fotos des Kunden vorliegen.

## 8. Prompt-Leitfaden für Agenten
„Baue eine Seite nach `barber.design.md`: dunkles Atelier, Serif-Display, ein goldener Akzent, editoriales asymmetrisches Raster, Preisliste als Tabelle. Nur Farben aus den Tokens. Keine externen Ressourcen.“
