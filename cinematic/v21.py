from pathlib import Path
import json,sys,re
from html import escape
base=Path(__file__).parent
p=Path(sys.argv[1])
s=p.read_text(encoding="utf-8")
data=json.loads((base/"v21-missions.json").read_text(encoding="utf-8"))
ids=[x["id"] for x in data]
assert len(ids)==10 and len(set(ids))==10
e=lambda x:escape(x,quote=True)
anchor='<nav aria-label="Leistungswelten">'
if s.count(anchor)!=1: raise RuntimeError("V21 map anchor changed")
hub='''<div class="f21-hub" aria-labelledby="f21-hub-title"><div class="f21-hub-visual"><canvas id="f21-map" aria-hidden="true"></canvas><div class="f21-map-fallback" aria-hidden="true">MOS<br>WORLD MAP</div><div class="f21-hub-caption">INTERAKTIVE 3D-SYSTEMKARTE / MODELL</div></div><div class="f21-hub-copy"><span class="u20-mono">MISSION CONTROL / EXPLORE</span><h3 id="f21-hub-title">Wähle deinen Arbeitsplatz.</h3><p>Erkunde die zehn Stationen über die Navigation oder direkt auf der 3D-Karte. Jede Station hat eine eigene Arbeitsprobe.</p><div id="f21-selected" aria-live="polite">01 / Wareneingang</div><div class="f21-select" role="group" aria-label="Arbeitsplatz auswählen">'''+''.join(f'<button type="button" data-f21-select="{e(x["id"])}" aria-pressed="{str(i==0).lower()}" aria-label="{e(x["station"])}">{i+1:02d}</button>' for i,x in enumerate(data))+'''</div><div class="f21-actions"><a id="f21-go" class="u20-action" href="#universe-logistik">Welt betreten ↓</a><button type="button" id="f21-launch" class="f21-button" data-f21-mission="logistik">Mission starten ↗</button></div><p class="f21-small">Du kannst jederzeit direkt zu einer Leistung springen. Alle Missionen sind lokale Simulationen.</p></div></div>'''
s=s.replace(anchor,hub+anchor,1)
s=s.replace('<a class="u20-action" href="#mos-lab">Auftrag ausprobieren ↗</a>', '<a class="u20-action" href="#u20-index">Interaktive Arbeitsplätze öffnen ↗</a>',1)
for x in data:
    ident=x["id"]
    pattern=r'(<article class="u20-world" id="universe-'+re.escape(ident)+r'".*?)(</footer></div></article>)'
    def add(m):
        return m.group(1)+f'<button type="button" class="f21-button f21-world-mission" data-f21-mission="{e(ident)}">Mission: {e(x["title"])} starten ↗</button>'+m.group(2)
    s,n=re.subn(pattern,add,s,count=1,flags=re.S)
    if n!=1: raise RuntimeError("V21 world missing "+ident)
dialog='''<dialog id="f21-dialog" class="f21-dialog" aria-labelledby="f21-dialog-title"><div class="f21-dialog-inner"><header><span class="u20-mono">MASCHINE OS / MISSION DESK</span><form method="dialog"><button class="f21-close" aria-label="Mission schließen">×</button></form></header><div class="f21-desk"><aside><div class="f21-agent" aria-hidden="true"><div></div></div><strong>JARVIS</strong><small>SIMULATION / LOKAL</small><ol id="f21-phases"><li>Eingang</li><li>Planung</li><li>Bearbeitung</li><li>Freigabe</li><li>Ergebnis</li></ol></aside><main><span class="u20-mono" id="f21-station"></span><h2 id="f21-dialog-title">Mission</h2><p id="f21-input"></p><div id="f21-log" role="log" aria-live="polite"></div><div id="f21-review" hidden><p id="f21-question"></p><button class="f21-button" id="f21-approve">Demo freigeben</button><button class="f21-button secondary" id="f21-reject">Zurückstellen</button></div><div id="f21-output" hidden><h3>Ergebnis</h3><p id="f21-result"></p><p id="f21-benefit"></p></div><div class="f21-actions"><button class="f21-button" id="f21-next">Auftrag beginnen →</button><a id="f21-back" href="#universe-logistik">Zur Leistungswelt ↓</a></div><p class="f21-small">Beispieldaten, keine externen Aktionen oder Kundenkonten. Die Demo zeigt den Ablauf, nicht eine Live-Ausführung.</p></main></div></div></dialog>'''
s=s.replace('</body>',dialog+'<script type="application/json" id="f21-data">'+json.dumps(data,ensure_ascii=False).replace("<","\\u003c")+'</script></body>',1)
s=s.replace('</head>','<link rel="stylesheet" href="./cinematic-assets/v21.css"><script type="module" src="./cinematic-assets/v21.mjs"></script></head>',1)
assert s.count('id="f21-dialog"')==1
assert s.count('class="f21-button f21-world-mission"')==10
p.write_text(s,encoding="utf-8")
print("V21: shared interactive map, 10 mission desks, original V20 stories retained")
