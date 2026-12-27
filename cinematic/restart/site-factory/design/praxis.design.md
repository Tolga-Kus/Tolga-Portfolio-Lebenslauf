# DESIGN.md — Praxis / Studio

> Machine-readable tokens: `../tokens.mjs` → `BRANCHES.praxis`. If this file and the tokens differ, the tokens win.
> Format inspired by the DESIGN.md convention (VoltAgent/awesome-design-md, MIT). Original content, no brand copied.

## 1. Atmosphäre
Hell, ruhig, vertrauenswürdig — wie ein gut gelüfteter Raum mit Pflanzen. Für Physiotherapie, Coaching, Kosmetik, Yoga, Heilpraxis.
Keine Krankenhaus-Kälte, keine Stockfotos mit Stethoskop-Lächeln.

## 2. Farben und Rollen
| Token | Hex | Rolle |
|---|---|---|
| bg | #f6f8f7 | Seitenhintergrund |
| surface | #ffffff | Karten, Formular |
| text | #13241f | Text |
| muted | #4d5f59 | Nebentext |
| accent | #1f6f5c | Hauptknopf, Links, Icons |
| accentText | #ffffff | Text auf Akzent |
| line | #d5e0dc | Rahmen, Trennlinien |
Ein Akzent, tiefes Salbeigrün. Kontrast aller Textpaare ≥ 4.5:1.

## 3. Typografie
- Eine Familie (`Avenir Next`, Segoe UI): Display 600, Text 400. Hero bis 4.8rem, Zeilenhöhe 1.1.
- Fließtext 1–1.125rem, Zeilenhöhe 1.65, max. 68 Zeichen pro Zeile.
- Zahlen tabellarisch (`font-variant-numeric: tabular-nums`) bei Preisen und Zeiten.

## 4. Layout
- Hero zweispaltig: Text + Terminbox (Kontakt sofort sichtbar). Mobil: Terminbox direkt unter dem Text.
- Leistungen als Bento: eine große Kachel (Hauptleistung) + 3–4 kleine, nicht uniform.
- Häufige Fragen als echtes `<details>`-Akkordeon.

## 5. Tiefe und Bewegung
- Weiche Ebenen: Karten mit `box-shadow: 0 1px 2px rgba(19,36,31,.06), 0 12px 32px rgba(19,36,31,.06)`, Radius 14px.
- Bewegung 700ms `cubic-bezier(.2,.8,.2,1)`, sanft; Hover hebt Karten um 2px.
- `prefers-reduced-motion`: keine Bewegung.

## 6. Pflicht-Abschnitte
Hero mit Termin · Leistungen (Bento) · Über mich/uns · Ablauf erster Termin · Preise/Kassen-Hinweis · FAQ · Kontakt + Anfahrt · Footer mit Impressum/Datenschutz-Link.

## 7. Ehrlichkeit
Keine Heilversprechen, keine erfundenen Bewertungen oder Qualifikationen. Gesundheitliche Aussagen nur aus Kundenangaben. Platzhalter sichtbar als „Beispieltext“.

## 8. Prompt-Leitfaden für Agenten
„Baue eine Seite nach `praxis.design.md`: hell, Salbeigrün als einziger Akzent, Bento-Leistungen, Terminbox im Hero, FAQ als details. Nur Token-Farben, keine externen Ressourcen.“
