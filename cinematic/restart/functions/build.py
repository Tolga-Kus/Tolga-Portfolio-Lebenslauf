from pathlib import Path
from html import escape
import json,re,shutil
root=Path('public');src=Path('cinematic/restart/functions');out=root/'functions';out.mkdir(exist_ok=True)
data=json.loads((src/'catalog.json').read_text());cases=data['cases'];caps=data['capabilities'];case={c['id']:c for c in cases}
projects=json.loads(Path('cinematic/v20-worlds.json').read_text());details=json.loads(Path('cinematic/restart/business/details.json').read_text());sectors=json.loads(Path('cinematic/restart/business/sectors.json').read_text());chains=json.loads(Path('cinematic/restart/business/chains.json').read_text())
road=json.loads(Path('cinematic/restart/business/roadmap.json').read_text())
assert len(caps)==26 and len(cases)==22 and len(road['phases'])==192
e=lambda s:escape(str(s),quote=True)
labels={'historisch':'Historischer externer Einzelnachweis','test':'Bestätigter Test-/Development-Fall','lokal':'Implementierung / dokumentierter Test','entwurf':'Dokumentierter Entwurf','pilot':'Vorgeschlagener Kundenpilot','live':'Lesefunktion aktuell qualifiziert'}
def pic(key):return '../cinematic-assets/business/'+key+'.svg'
def card(c):return f'<a class="mos-fcard" href="./fall-{e(c["id"])}.html"><span class="mos-status">{e(labels[c["kind"]])}</span><h3>{e(c["title"])}</h3><p>{e(c["benefit"])}</p><strong>Fallbeispiel öffnen ↗</strong></a>'
def nav(prefix='../',back='../'):
    return '<nav id="mos-global-nav" aria-label="Portfolio-Navigation"><a data-mos-back href="'+back+'">← Zurück</a><a data-mos-home href="'+prefix+'">⌂ Home</a><a href="'+prefix+'functions/">▦ Funktionen</a></nav>'
def scripts():return '<script type="module" src="./catalog.mjs"></script><script type="module" src="../hub-assets/nav.mjs"></script>'
def shell(title,body):
    return '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+e(title)+' | MASCHINE OS</title><link rel="stylesheet" href="../business/business.css"><link rel="stylesheet" href="./catalog.css"><link rel="stylesheet" href="../hub-assets/nav.css"></head><body><header><a href="../"><strong>MASCHINE<b>OS.</b></strong></a><nav><a href="./">Funktionen</a><a href="./#praxisfaelle">Fallbeispiele</a><a href="../business/pilot.html">Pilot</a></nav></header><main>'+body+'</main><footer class="foot">MASCHINE OS · eigene Entwicklungsnachweise und ausdrücklich gekennzeichnete Pilotbeispiele · <a href="./">Funktionsübersicht</a></footer>'+nav(back='./')+scripts()+'</body></html>'
for c in cases:
    steps=[x.strip() for x in c['flow'].split('→')]
    demo=json.dumps(steps,ensure_ascii=False).replace('<','\\u003c')
    body=f'<section class="hero"><span class="kicker">{e(labels[c["kind"]])}</span><h1>{e(c["title"])}</h1><p class="lead">{e(c["benefit"])}</p><a class="action" href="#demo">Ablauf ausprobieren ↓</a><a class="action secondary" href="../business/pilot.html?projekt={e(c["project"])}">Eigenen Pilot vorbereiten ↗</a></section><section class="section"><img class="detail-image" src="{pic(c["project"])}" alt="Prozessillustration"></section><section class="section columns"><div><span class="kicker">Vorher / Problem</span><h2>Was heute Aufwand erzeugt.</h2><p>{e(c["problem"])}</p></div><div><span class="kicker">Nachher / mögliche Verbesserung</span><h2>Was sich konkret ändert.</h2><p>{e(c["flow"])}</p><p>{e(c["benefit"])}</p></div></section><section class="section" id="demo"><h2>Fall selbst durchspielen.</h2><p>Lokale Demonstration mit Beispieldaten, keine Live-Ausführung. Jeder Schritt zeigt eine mögliche Übergabe.</p><div class="mos-case-demo" data-case-demo><pre></pre><button type="button" data-next>Nächster Beispielschritt</button><button type="button" data-reset>Zurücksetzen</button><script type="application/json">{demo}</script></div></section><section class="section"><div class="mos-proof"><article><h3>Was schon funktioniert / Nachweis</h3><p>{e(c["evidence"])}</p><p class="source">{e(c["source"])}</p></article><article><h3>Grenzen und Voraussetzungen</h3><p>{e(c["limit"])}</p><h3>Messbare Vorteile</h3><p>{e(c["kpi"])}</p></article></div><a class="action" href="../business/pilot.html?projekt={e(c["project"])}">Anwendungsfall besprechen ↗</a><a class="action secondary" href="../business/{e(c["project"])}.html">Passende Dienstleistung ↗</a></section>'
    (out/f'fall-{c["id"]}.html').write_text(shell(c['title'],body))
# Reuse original Aether full visual system, WebGL aurora, mockup, bento layout, scroll-linked steps and magnetic buttons.
a=src/'aether';html=(a/'index.html').read_text()
def sub(pat,repl,s):
    t,n=re.subn(pat,lambda m:repl,s,count=1,flags=re.S);assert n==1,pat;return t
html=html.replace('lang="en"','lang="de"').replace('AETHER','MASCHINE OS')
html=sub(r'<title>.*?</title>','<title>MASCHINE OS — Funktionen &amp; Praxisfälle</title>',html)
html=re.sub(r'<meta (?:name|property)="(?:description|og:[^"]+)"[^>]*>','',html)
html=re.sub(r'<link[^>]+(?:fonts\.googleapis\.com|fonts\.gstatic\.com)[^>]*>','',html)
html=html.replace('href="./guide/"','href="../"').replace('>Guide<','>Home<').replace('>Product<','>Funktionen<').replace('>How it works<','>Arbeitsablauf<').replace('>Scale<','>Nachweise<').replace('Get started','Pilot vorbereiten').replace('href="#cta"','href="../business/pilot.html"')
html=html.replace('Now in open beta · v2.4','Software · KI · kontrollierte Automatisierung').replace('The memory layer','Weniger Routine.').replace('for <em>every</em> model.','Mehr <em>Wirkung.</em>')
html=sub(r'<p class="hero-sub reveal">.*?</p>','<p class="hero-sub reveal">MASCHINE OS verbindet Informationen, Entwürfe, Freigaben und überprüfbare Ergebnisse. Entdecken Sie konkrete Funktionen, echte datierte Entwicklungsnachweise und mögliche Kundenpiloten.</p>',html)
html=html.replace('Start building free','Pilot vorbereiten').replace('See how it works','Funktionen entdecken').replace('href="#how"><span>Funktionen entdecken','href="#features"><span>Funktionen entdecken')
html=sub(r'<p class="hero-note reveal">.*?</p>','<p class="hero-note reveal">Eigenes Softwareprojekt · Nachweise und Simulationen klar getrennt.</p>',html)
html=html.replace('What did we decide about pricing?','Welche Aufgabe soll vorbereitet werden?').replace('>Memory<','>Beispielquellen<').replace('>18,204<','>Demo<').replace('>6,911<','>Demo<').replace('>4,530<','>Demo<').replace('>2,088<','>Demo<').replace('1.2M links','Schematische Verbindung').replace('Answer synthesised from 4 sources','Beispiel: geprüfter Entwurf').replace('pricing-v3.md','Anforderung').replace('#launch-planning','Freigabe').replace('Q3 Strategy','Ergebnis').replace('Recall confidence','Beispielprozess').replace('>0.98<','>DEMO<')
html=html.replace('<div class="mockup reveal" aria-hidden="true">','<div class="mockup reveal" aria-hidden="true"><div class="mos-mockup-caption">Illustration / keine Live-Daten</div>')
html=sub(r'<section class="trusted".*?</section>','',html)
html=html.replace('// Capabilities','// Funktionen &amp; Nutzen').replace('One memory layer,<br><em>every</em> hard part solved.','Ein Prozess.<br><em>Klare</em> Ergebnisse.')
html=sub(r'<p class="section-sub reveal">.*?</p>','<p class="section-sub reveal">Wählen Sie ein Problem aus. Jede Funktion führt zu einem passenden Anwendungsfall mit Ablauf, Nachweis, Nutzen und Voraussetzungen.</p>',html)
bento=[('office','Büro & Kommunikation','Postfach, Termine und Antwortentwürfe vorbereiten.','mail'),('automation','Systeme verbinden','Datenübergaben und Workflow-Entwürfe strukturieren.','make'),('control','Prüfen & freigeben','Versionierte Entwürfe und nachvollziehbare Entscheidungen.','review'),('shop','E-Commerce','Produktdaten, Preise und Testzahlung kontrollieren.','shopify'),('dev','Sichere Softwareentwicklung','Codeanalyse und überprüfbare Änderungsvorschläge.','patch'),('web','Marketing & Kundenwege','Landingpages, Funnels und Content vorbereiten.','landing')]
# Preserve original card visualization markup; replace all stock claims and content, make full cards links.
cells=re.findall(r'<article class="cell[^"]*" tabindex="0">.*?</article>',html,re.S);assert len(cells)==6
for old,(key,title,desc,cid) in zip(cells,bento):
    v=old
    v=sub(r'<div class="cell-copy">.*?</div>',f'<div class="cell-copy"><h3>{e(title)}</h3><p>{e(desc)}</p><span class="mos-aether-label">Fall öffnen ↗</span></div>',v)
    v=v.replace('ranked by meaning','Beispiel: Anfrage prüfen').replace('Pricing was locked at $29 / seat','Anfrage klassifizieren').replace('Annual plans get two months free','Antwort vorbereiten').replace('Enterprise stays custom-quoted','Freigabe einholen')
    v=v.replace('<span class="lat-lt">&lt;</span><span class="lat-v" data-count="50">50</span><span class="lat-u">ms</span>','<span class="lat-v">4</span><span class="lat-u"> Schritte</span>').replace('p99 retrieval','Beispielablauf')
    v=v.replace('>GPT<','>Quelle<').replace('>Claude<','>Entwurf<').replace('>Llama<','>Review<').replace('>Local<','>Ziel<').replace('>Notion<','>Kalender<')
    v=v.replace('<article class="cell','<a class="mos-cell-link cell',1).replace(' tabindex="0">',f' href="./fall-{cid}.html">',1).replace('</article>','</a>')
    html=html.replace(old,v,1)
html=html.replace('// How it works','// Vom Auftrag zum Ergebnis').replace('From raw knowledge<br>to grounded answers.','Vom Problem<br>zur kontrollierten Lösung.')
for a1,b1 in [('01 · Connect','01 · Eingabe'),('02 · Recall','02 · Entwurf'),('03 · Compose','03 · Prüfung'),('“auth migration owner?”','“Welche Daten fehlen?”'),('migration.md','Prüfprotokoll'),('#platform','Freigabe'),('Connect your sources','Aufgabe und Quellen definieren'),('Recall by meaning','Entwurf und Regeln vorbereiten'),('Compose grounded replies','Freigabe und Ergebnis prüfen')]:html=html.replace(a1,b1)
steps=re.findall(r'<li class="step" data-step="\d">.*?</li>',html,re.S);assert len(steps)==3
for old,desc in zip(steps,['Eingaben, Zielsystem, erlaubte Daten und Erfolgskriterien festlegen.','Informationen strukturieren, Normal- und Fehlerfälle definieren, einen Vorschlag erstellen.','Vor externer Wirkung Freigabe einholen und Rückmeldung prüfen. Ein Entwurf allein ist noch kein ausgeführter Auftrag.']):
    html=html.replace(old,sub(r'<p>.*?</p>','<p>'+desc+'</p>',old),1)
# Replace fabricated metrics with exact bounded documentation counts.
stats=[(len(caps),'registrierte Fähigkeiten'),(len(cases),'anklickbare Praxisfälle und Piloten'),(len(data['executions']),'historisch bestätigte Einzelaktionen im Registerfenster'),(len(road['phases']),'historische Roadmap-Phasen')]
stat='<section id="stats" class="stats"><div class="stats-inner">'+''.join(f'<div class="stat reveal"><span class="stat-num" data-count="{n}">{n}</span><span class="stat-label">{e(t)}</span></div>' for n,t in stats)+'</div><p style="text-align:center;padding:0 5vw;color:#b8bdcc">Ausführungsregister abgefragt 14.12.2026; Aktionen vom 22.10.–27.11.2026, eigener Projektbetrieb, einschließlich Testmodus. Keine aktuelle Betriebs- oder Kundenerfolgszusage.</p></section>'
html=sub(r'<section id="stats".*?</section>',stat,html)
capcards=''
for i,c in enumerate(caps,1):
    status=c['qualification'];state={'live_bestätigt':'Live-Lesefunktion qualifiziert','nur_entwurf':'Entwurf nachgewiesen','veraltet':'Historischer Nachweis · erneute Prüfung','unbewiesen':'Noch nicht aktuell nachgewiesen','gestört':'Aktuell gestört'}.get(status,status)
    capcards+=f'<a class="mos-fcard" data-function data-status="{e(status)}" href="./fall-{e(c["example"])}.html"><span class="mos-status">{e(c["kind"])} · {e(state)}</span><h3>{e(c["title"])}</h3><p>{e(c["function"])}</p><p>Letzter Erfolg im Register: {e(c["last"] or "kein Nachweis")}</p><strong>Passenden Fall ansehen ↗</strong></a>'
catalog=f'<section class="mos-function-wrap" id="funktionskatalog"><h2>26 Funktionen – was ist nutzbar?</h2><p>Aktueller Registerabruf vom {e(data["checked"])}. Lesefunktion, Entwurf und externer Effekt sind unterschiedliche Ergebnisse. Ein historischer Nachweis wird nicht als aktuelle Verfügbarkeit ausgegeben.</p><div class="mos-filters"><input id="function-search" type="search" aria-label="Funktion suchen" placeholder="Funktion oder Aufgabe suchen"><select id="function-status" aria-label="Nachweis filtern"><option value="">Alle Nachweisstände</option><option value="live_bestätigt">Live-Lesefunktion</option><option value="nur_entwurf">Entwurf nachgewiesen</option><option value="veraltet">Historisch / erneut prüfen</option><option value="unbewiesen">Noch nicht belegt</option><option value="gestört">Gestört</option></select></div><p id="function-count" role="status">26 / 26 Funktionen</p><div class="mos-functions">{capcards}</div></section><section class="mos-function-wrap" id="praxisfaelle"><h2>Konkrete Fallbeispiele.</h2><p>Dokumentierte Entwicklungen und abgegrenzte Pilotvorschläge mit Vorher/Nachher-Ablauf, messbaren Vorteilen und Voraussetzungen. Jede Karte ist anklickbar.</p><div class="mos-functions">{"".join(card(c) for c in cases)}</div><a class="btn btn-ghost" href="../business/phasen.html">192 Phasen mit Anwendungsbezug ↗</a></section>'
html=sub(r'<section id="cta".*?</section>',catalog+'<section id="cta" class="cta"><div class="cta-panel reveal"><div class="cta-glow"></div><p class="kicker">// Individuelle Lösung</p><h2>Welcher Prozess<br>kostet Sie Zeit?</h2><p class="cta-sub">Beschreiben Sie Ihren Anwendungsfall. Wir klären gemeinsam Daten, Aufwand, Freigaben und messbare Pilotziele.</p><a class="btn btn-primary magnetic" href="../business/pilot.html"><span>Pilotbrief erstellen</span></a><a class="btn btn-ghost" href="../portfolio.html#kontakt">Kontakt ↗</a></div></section>',html)
html=sub(r'<footer class="footer">.*?</footer>','<footer class="footer"><div class="footer-bottom"><span>MASCHINE OS · eigene Projektarbeit</span><span>Design: <a href="https://github.com/shellcat-com/formwork-aether">Formwork Aether</a> · <a href="Aether-LICENSE.txt">MIT</a></span></div></footer>',html)
html=html.replace('https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js','../cinematic-assets/tsrow/gsap.min.js').replace('https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/ScrollTrigger.min.js','../cinematic-assets/tsrow/ScrollTrigger.min.js')
html=html.replace('</head>','<link rel="stylesheet" href="./catalog.css"><link rel="stylesheet" href="../hub-assets/nav.css"></head>',1).replace('</body>',nav()+scripts()+'</body>',1)
assert all(s not in html for s in ['SOC 2','99.99%','40B+','12,000+','perfect recall','Request a key','NEBULA','under 50'])
(out/'index.html').write_text(html)
shutil.copyfile(a/'styles.css',out/'styles.css');shutil.copyfile(a/'LICENSE',out/'Aether-LICENSE.txt')
j=(a/'main.js').read_text()
for old,new in [('What did we decide about pricing?','Welche Bestellung weicht ab?'),('Summarize the Q3 planning thread','Bereite eine Antwort vor.'),('Who owns the auth migration?','Prüfe den Änderungsvorschlag.'),('Find the onboarding retention notes','Erstelle einen Workflow-Entwurf.')]:j=j.replace(old,new)
(out/'main.js').write_text(j)
# HALO full original mission-control visual layout, adapted as the Jarvis proof/flow illustration; no fabricated live telemetry.
h=src/'halo';hud=out/'control';hud.mkdir(exist_ok=True);s=(h/'index.html').read_text()
s=s.replace('lang="en"','lang="de"').replace('HALO<b>OS</b>','MASCHINE<b>OS</b>').replace('HALO OS home','MASCHINE OS Home').replace('<span class="w1">HALO</span>','<span class="w1">MASCHINE</span>')
s=sub(r'<title>.*?</title>','<title>MASCHINE OS – Kontrollcockpit / Beispiel</title>',s)
s=re.sub(r'<meta (?:name|property)="(?:description|og:[^"]+)"[^>]*>','',s);s=re.sub(r'<link[^>]+(?:fonts\.googleapis\.com|fonts\.gstatic\.com)[^>]*>','',s)
s=s.replace('href="./guide/"','href="../"').replace('>Guide<','>Funktionen<').replace('>Subsystems<','>Prüfschritte<').replace('Mission&nbsp;Log','Nachweise').replace('ORBIT · LEO','VISUALISIERUNG').replace('VEHICLE&nbsp;HALO-7 · <i>ATHENA</i>','MASCHINE OS · <i>JARVIS</i>').replace('flight&nbsp;sw&nbsp;4.18.0-orbital','BEISPIEL / KEINE LIVE-TELEMETRIE').replace('ALL&nbsp;SYSTEMS&nbsp;NOMINAL','ILLUSTRATION')
s=s.replace('Mission Control · Deep-Space Suite','Kontrollcockpit · Auftragsablauf').replace('flight software for the long dark','Vom Auftrag zum überprüfbaren Ergebnis')
s=sub(r'<p class="lede">.*?</p>','<p class="lede">Die vorhandene Plattform trennt Auftrag, Entwurf, Freigabe und Ergebnis. Die Animation in der Mitte ist eine gestalterische Illustration, kein Live-Betriebsmonitor.</p>',s)
s=s.replace('Open subsystems','Prüfschritte ansehen').replace("How it's built",'Funktionskatalog')
s=sub(r'<dl class="lead-vitals".*?</dl>','',s)
s=sub(r'<div class="tele-col".*?</div>\s*</div>\s*</div>\s*</section>', '<div class="tele-col"><div class="tele"><span class="tele-label">Nachweisregister</span><strong>20 bestätigte historische Einzelaktionen</strong></div><div class="tele"><span class="tele-label">Fähigkeiten</span><strong>26 im Register</strong></div><div class="tele"><span class="tele-label">Wichtig</span><strong>Keine Live-Telemetrie</strong></div></div></div></div></section>',s) if False else s
# Remove fictitious telemetry column without touching surrounding grid.
start=s.index('<div class="tele-col"');end=s.index('\n      </div>\n    </div>',start)
s=s[:start]+'<div class="tele-col"><div class="tele"><span class="tele-label">Historisches Registerfenster</span><strong>20 bestätigte Einzelaktionen</strong></div><div class="tele"><span class="tele-label">Fähigkeiten</span><strong>26 registriert</strong></div><div class="tele"><span class="tele-label">Darstellung</span><strong>Keine Live-Telemetrie</strong></div></div>'+s[end:]
s=s.replace('ORBITAL TRACK · LEO 412 KM','AUFTRAG / VISUALISIERUNG').replace('SWEEP 360° · 6.0 RPM','ILLUSTRATION · KEINE MESSDATEN').replace('ATHENA · V<b id="tag-vel">7.66</b>','DEMO / SIGNAL').replace('TRACK LOCK','BEISPIEL').replace('[ 01 · SUBSYSTEMS ]','[ 01 · PRÜFSCHRITTE ]').replace('Four systems, one pane of glass.','Vier Schritte zur kontrollierten Aktion.')
s=sub(r'<p class="sec-note reveal">.*?</p>','<p class="sec-note reveal">Jeder Schritt führt zu einem konkreten Fall. Keine dargestellte Animation löst eine externe Aktion aus.</p>',s)
subs=[('Auftrag','Eingaben und Ziel definieren.','research'),('Entwurf','Vorschlag nachvollziehbar vorbereiten.','review'),('Freigabe','Inhalt und Ziel vor Wirkung prüfen.','mail'),('Ergebnis','Provider-Rückmeldung oder Fehler dokumentieren.','make')]
old=re.findall(r'<article class="sub reveal".*?</article>',s,re.S);assert len(old)==4
for before,(title,desc,cid) in zip(old,subs):
    after=sub(r'<span class="sub-name">.*?</span>','<span class="sub-name">'+e(title)+'</span>',before)
    after=sub(r'<span class="sub-state">.*?</span>','<span class="sub-state">BEISPIEL</span>',after)
    after=sub(r'<canvas class="gauge"[^>]*></canvas>','',after)
    after=sub(r'<p class="sub-desc">.*?</p>','<p class="sub-desc">'+e(desc)+'</p>',after)
    after=sub(r'<dl class="sub-specs">.*?</dl>','<a class="btn btn-ghost" href="../fall-'+cid+'.html">Fall öffnen ↗</a>',after)
    s=s.replace(before,after,1)
s=s.replace('[ 02 · MISSION LOG ]','[ 02 · NACHWEISREGISTER ]').replace('Everything the vehicle has to say.','Datierte Einzelaktionen.')
s=sub(r'<p class="sec-note reveal">.*?</p>(?=\s*</div>\s*<div class="terminal)', '<p class="sec-note reveal">Auszug aus dem Register vom 14.12.2026, keine laufend erzeugten Ereignisse. Enthält eigene Test- und Projektaktionen, keine Kundenumsätze.</p>',s)
log=''.join(f'<li class="log-row"><span class="log-t">{e(x["date"])}</span><span class="log-tag">BELEGT</span><span class="log-msg">{e(x["action"])}</span></li>' for x in data['executions'])
s=s.replace('<ol class="log-list" id="logList" aria-live="off"></ol>','<ol class="log-list" aria-live="off">'+log+'</ol>').replace('tty · halo-os / mission.log','MASCHINE OS / Registerauszug').replace('<p class="tb-clock">T+ <span id="met">041:12:07</span></p>','<p class="tb-clock">14.12.2026</p>')
s=sub(r'<footer class="footer">.*?</footer>','<footer class="footer"><div class="foot-inner"><p class="foot-line">MASCHINE OS · grafische Illustration, keine laufende Betriebsanzeige. Originaldesign: <a href="https://github.com/shellcat-com/formwork-halo">Formwork Halo</a> · <a href="LICENSE.txt">MIT</a></p></div></footer>',s)
s=s.replace('</head>','<link rel="stylesheet" href="../../hub-assets/nav.css"></head>',1).replace('</body>',nav('../../','../')+'<script type="module" src="../../hub-assets/nav.mjs"></script></body>',1).replace('href="../" aria-label="HALO OS home"','href="../../" aria-label="Home"')
(hud/'index.html').write_text(s);shutil.copyfile(h/'styles.css',hud/'styles.css');shutil.copyfile(h/'LICENSE',hud/'LICENSE.txt')
j=(h/'main.js').read_text()
# Original canvas animation preserved; remove synthetic event and measurement generation from execution.
for old in ['sampleTelemetry(reduce ? 2 : 0.001);','seedLog();','setInterval(() => sampleTelemetry((performance.now() - t0) / 1000), 560);','setInterval(pushLog, 2600);']:j=j.replace(old,'')
(hud/'main.js').write_text(j)
# Connect both visual designs to the same canonical catalogue, not duplicate home categories.
home=root/'index.html';s=home.read_text()
assert 'class="mos-shell"' in s
# Delete redundant home tile links; preserve working old paths as secondary legacy views.
for path in ['experience.html','workspace/desktop.html','drive/','gallery/','showcase/','frozen.html','spatial/','portfolio.html','business/ketten.html']:
    pattern=rf'<a class="card g2" href="\./{re.escape(path)}"[^>]*>.*?</a>'
    s,n=re.subn(pattern,'',s,count=1,flags=re.S)
    assert n==1,path
s=s.replace('<a href="./experience.html">Studio Experience ↗</a>','<a href="./functions/">Funktionen &amp; Praxisfälle ↗</a>')
s=s.replace('Die gesamte Website als direkt erreichbare Anwendungen.','Virtueller Arbeitsplatz und die wichtigsten Bereiche.')
s=s.replace('Erlebniswelten','Arbeitswelt').replace('Interaktiver Computer-Arbeitsplatz und persönliche Anwendungen.','Interaktiver Computer-Arbeitsplatz mit integrierten Anwendungen.')
s=s.replace('Entdecken Sie interaktive Arbeitswelten, Unternehmenslösungen, Softwareprojekte und Lernanwendungen. Alles direkt anklickbar – ohne Umwege.','Entdecken Sie, welche Arbeit MASCHINE OS erleichtert, welche Funktionen belegt sind und wie ein eigener Pilot aussehen kann.')
anchor='<section class="mos-group" data-category="unternehmen" id="unternehmen"><h2>Unternehmen</h2>'
assert anchor in s
s=s.replace(anchor,anchor,1)
# Insert function catalogue as first tile, plus direct case index in the enterprise group.
pos=s.index('<div class="grid">',s.index(anchor))+len('<div class="grid">')
extra='<a class="card g2" href="./functions/" data-search="Funktionen Vorteile Probleme Nachweis"><div class="th"><img src="./cinematic-assets/business/control.svg" alt=""></div><div class="cp"><b>26 Funktionen &amp; Praxisfälle</b><span>↗</span></div><small>Was schon funktioniert, was vorbereitet wird und welchen Nutzen es hat.</small></a><a class="card g2" href="./functions/#praxisfaelle" data-search="Fallbeispiele Vorher Nachher"><div class="th"><img src="./cinematic-assets/business/automation.svg" alt=""></div><div class="cp"><b>22 Fallbeispiele</b><span>↗</span></div><small>Konkrete Probleme, Lösungen, Nachweise und Piloten.</small></a>'
s=s[:pos]+extra+s[pos:]
count=s.count('class="card g2"');s=re.sub(r'\d+ Bereiche gefunden',f'{count} Bereiche gefunden',s);s=re.sub(r'\d+ direkte Einstiege',f'{count} direkte Einstiege',s)
home.write_text(s)
# Remove ice links from served navigation; legacy URL redirects. Do not delete source archive.
for p in [root/'experience.html',root/'workspace/index.html',root/'studio.html',root/'showcase/index.html',root/'gallery/index.html']:
    if p.is_file():
        s=p.read_text();s=re.sub(r'<a\b[^>]*href="(?:\./|\.\./)frozen\.html"[^>]*>.*?</a>','',s,flags=re.S);p.write_text(s)
(root/'frozen.html').write_text('<!doctype html><html lang="de"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=./"><title>MASCHINE OS</title></head><body><a href="./">Zur Startübersicht</a></body></html>')
# Link every existing project and industry example, retaining specific text; use expandable, labeled project-specific pilot scope.
byproj={p['id']:[c for c in cases if c['project']==p['id']] for p in projects}
business=root/'business'
for p in projects:
    k=p['id'];f=business/(k+'.html');s=f.read_text();d=details[k]
    def ex(m):
        v=m[1];return '<li><details class="mos-example"><summary>'+v+'</summary><p>Ausgangspunkt: '+e(d['problem'])+'</p><p>Beispielablauf: '+e(v)+' → Prüfung anhand vereinbarter Testdaten → Ergebnis und Freigabe dokumentieren.</p><p>Messung: '+e(d['kpi'])+'</p><p>Pilotgrenze: '+e(d['pilot'])+'</p><a href="./pilot.html?projekt='+k+'">Eigenen Anwendungsfall vorbereiten ↗</a></details></li>'
    s=re.sub(r'(<ul class="case-list">)(.*?)(</ul>)',lambda m:m[1]+re.sub(r'<li>(.*?)</li>',ex,m[2],flags=re.S)+m[3],s,count=1,flags=re.S)
    related=byproj[k] or [case['review']]
    s=s.replace('</main>','<section class="section"><h2>Funktionen und dokumentierte Fälle.</h2><div class="mos-functions">'+''.join(card(c).replace('href="./fall-','href="../functions/fall-') for c in related)+'</div><a class="action secondary" href="../functions/">Alle 26 Funktionen ↗</a></section></main>',1);f.write_text(s)
for sector in sectors:
    slug,title,intro,keys,c1,c2,c3,kpi,pilot,source=sector
    f=business/f'branche-{slug}.html';s=f.read_text()
    def ex(m):
        v=m[1];return '<li><details class="mos-example"><summary>'+v+'</summary><p>Beispiel für '+e(title)+': '+v+' → Testdaten prüfen → Ergebnis dokumentieren.</p><p>Messung: '+e(kpi)+'</p><p>Pilotgrenze: '+e(pilot)+'</p><a href="./pilot.html?branche='+slug+'">Branchenpilot vorbereiten ↗</a></details></li>'
    s=re.sub(r'(<ul class="case-list">)(.*?)(</ul>)',lambda m:m[1]+re.sub(r'<li>(.*?)</li>',ex,m[2],flags=re.S)+m[3],s,count=1,flags=re.S);f.write_text(s)
# All 192 phases get a matching, explicitly illustrative business-context disclosure.
mapping={1:'review',2:'mail',3:'content',4:'mail',5:'workflow',6:'shopify',7:'quality',8:'coding'}
f=business/'phasen.html';s=f.read_text();i=0
def phase(m):
    global i
    row=road['phases'][i];i+=1;c=case[mapping[row['chapter']]]
    # Use phase-specific problem/function/benefit, not a fictional implemented customer story.
    return m[0].replace('</article>','<details class="mos-example"><summary>Fallbeispiel &amp; Anwendung</summary><p>Beispielsituation: '+e(row['problem'])+'.</p><p>Vorgeschlagener Ablauf: '+e(row['function'])+' → mit Testdaten und Ergebnisprüfung abnehmen.</p><p>Erwarteter Nutzen: '+e(row['benefit'])+'.</p><p>Historischer Phasenstatus: '+e(row['status'])+'. Kein eigener Live-Nachweis für diesen Beispielprozess.</p><a href="../functions/fall-'+c['id']+'.html">Verwandten dokumentierten Fall ansehen ↗</a></details></article>')
s=re.sub(r'<article class="phase"[^>]*>.*?</article>',phase,s,flags=re.S);assert i==192;f.write_text(s)
for f in business.glob('*.html'):
    s=f.read_text().replace('</head>','<link rel="stylesheet" href="../functions/catalog.css"></head>',1)
    if f.name=='index.html':
        s=s.replace('<section class="hero">','<section class="hero">',1).replace('<a class="action" href="#loesungen">','<a class="action" href="../functions/">26 Funktionen &amp; 22 Fallbeispiele ↗</a><a class="action secondary" href="#loesungen">',1)
        s=s.replace('</main>','<section class="section"><h2>Kontrollcockpit.</h2><p>Visualisierte Auftrags- und Freigabelogik mit datiertem Registerauszug.</p><a class="action secondary" href="../functions/control/">Kontrollcockpit ansehen ↗</a></section></main>',1)
    s=s.replace('<a href="./phasen.html">192 Phasen</a>','<a href="../functions/">Funktionen</a><a href="./phasen.html">192 Phasen</a>',1);f.write_text(s)
for name in ['catalog.css','catalog.mjs']:shutil.copyfile(src/name,out/name)
assert len(list(out.glob('fall-*.html')))==22 and count>=30
print('V51: streamlined home',count,'entries; 26 register functions, 22 standalone clickable cases, 48 expanded project/sector examples, 192 phase disclosures; two MIT Formwork designs; ice route removed')
