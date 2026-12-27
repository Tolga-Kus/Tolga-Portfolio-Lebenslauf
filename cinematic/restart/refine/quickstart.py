"""One goal-first entry on the public homepage; no execution or network."""
from html import escape

GOALS = (
    ("Zeit und Kosten berechnen", "Eigene Zahlen eingeben, Modellrechnung zum möglichen Prozessnutzen erhalten.", "./business/#wirtschaftlichkeit"),
    ("QR-Code erstellen", "Kontaktpunkt gestalten und als Druck-SVG oder Projektdatei herunterladen.", "./programs/touchpoint-studio.html"),
    ("Website entwerfen", "Responsive Seite aus Angaben erstellen, Vorschau prüfen und HTML exportieren.", "./programs/website-builder.html"),
    ("Schicht und Retouren organisieren", "Aufgaben und Retouren erfassen, Abweichungen prüfen und Bericht herunterladen.", "./programs/logistics-workbench.html"),
)
CTA = '<a class="btn btn-primary btn-lg magnetic" href="#dienstleistungen">Leistungen entdecken ↓</a>'
NEW_CTA = '<a class="btn btn-primary btn-lg magnetic" href="#direkt-starten">Jetzt Aufgabe erledigen ↓</a>'
BEFORE = '<section class="logos" data-gl aria-label="Anwendungsbereiche">'

def add_quickstart(html):
    """Precisely replace the old hero CTA and add one section before the known logo strip."""
    if html.count(CTA) != 1 or html.count(BEFORE) != 1 or 'id="direkt-starten"' in html:
        raise ValueError("Unexpected homepage structure; quickstart not inserted")
    cards = ''.join(
        '<li><a href="'+escape(href, quote=True)+'"><strong>'+escape(title)+'</strong><span>'
        +escape(outcome)+'</span><span class="mos-goal-link" aria-hidden="true">Öffnen ↗</span></a></li>'
        for title, outcome, href in GOALS
    )
    section = (
        '<section class="mos-quickstart solid" id="direkt-starten" aria-labelledby="mos-quickstart-title">'
        '<div class="wrap"><span class="eyebrow">Direkt starten</span>'
        '<h2 id="mos-quickstart-title">Was möchten Sie jetzt erledigen?</h2>'
        '<p>Diese Werkzeuge mit nicht vertraulichen Testdaten selbst nutzen. Kein Versand, keine Veröffentlichung oder ERP-Buchung.</p>'
        '<ul class="mos-quickstart-grid">'+cards+'</ul></div></section>'
    )
    return html.replace(CTA, NEW_CTA, 1).replace(BEFORE, section + BEFORE, 1)
