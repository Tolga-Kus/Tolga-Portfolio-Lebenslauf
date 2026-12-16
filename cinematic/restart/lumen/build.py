from pathlib import Path
from html import escape
import json,re,shutil
root=Path('public');src=Path('cinematic/restart/lumen');out=root/'lumen-assets';out.mkdir(exist_ok=True)
old=(root/'index.html').read_text();(root/'funnel-v52.html').write_text(old)
e=lambda x:escape(str(x),quote=True)
services=json.loads(Path('cinematic/restart/home/services.json').read_text())
s=(src/'index.html').read_text()
def sub(pattern,repl,text=s):
    result,n=re.subn(pattern,lambda m:repl,text,count=1,flags=re.S)
    assert n==1,pattern
    return result
def sec(cls,repl):
    global s
    s=sub(r'<section class="'+re.escape(cls)+r'"[^>]*>.*?</section>',repl,s)
def head(title,copy=''):
    return '<div class="sec-head"><span class="eyebrow">MASCHINE OS / Unternehmenslösungen</span><h2 class="h2" data-split>'+title+'</h2>'+('<p class="lead" data-reveal-one>'+copy+'</p>' if copy else '')+'</div>'
# Retain entire original scene, original CSS and scroll layout; replace stock business assertions.
s=s.replace('lang="en"','lang="de"')
s=sub(r'<title>.*?</title>','<title>MASCHINE OS — Software, KI und Prozessautomatisierung</title>',s)
s=re.sub(r'<meta (?:name|property)="(?:description|author|og:[^"]+)"[^>]*>','',s)
s=re.sub(r'<link[^>]+(?:fonts\.googleapis\.com|fonts\.gstatic\.com)[^>]*>','',s)
s=s.replace('<script>document.documentElement.classList.add(\'js\')</script>','')
s=s.replace('href="css/style.css"','href="./lumen-assets/style.css"').replace('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js','./lumen-assets/three/build/three.module.js').replace('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/','./lumen-assets/three/examples/jsm/')
s=s.replace('<body>','<body class="mos-lumen">',1)
s=sub(r'<header class="nav" id="nav">.*?</header>','''<header class="nav" id="nav"><a href="#top" class="brand"><svg class="brand-mark" viewBox="0 0 32 32" fill="none" aria-hidden="true"><circle cx="16" cy="16" r="11.5" stroke="#ff6a2b" stroke-width="2.4"/><circle cx="16" cy="16" r="4.2" fill="#ff6a2b"/></svg>MASCHINE OS</a><nav class="nav-links" aria-label="Hauptnavigation"><a href="#dienstleistungen">Leistungen</a><a href="#nachweise">Nachweise</a><a href="#faq">Fragen</a></nav><div class="nav-cta"><a href="#kontakt" class="btn btn-primary btn-sm magnetic">Projekt anfragen ↗</a></div></header>''',s)
sec('hero','''<section class="hero" data-gl><div class="wrap hero-inner"><div class="hero-copy"><a class="launch" href="#platform" data-hero-fade><b>MASCHINE OS</b> Software · KI · Automatisierung</a><h1 class="display">Weniger Routine. <em>Mehr Wirkung.</em></h1><p class="lead" data-hero-fade>Wir entwickeln individuelle Software und KI-gestützte Prozesse, die wiederkehrende Arbeit vereinfachen, Fehler sichtbar machen und digitale Kundenwege verbessern.</p><div class="hero-ctas" data-hero-fade><a class="btn btn-primary btn-lg magnetic" href="#dienstleistungen">Lösungen entdecken ↘</a><a class="btn btn-ghost btn-lg" href="#kontakt">Projekt besprechen</a></div></div><div class="telemetry" data-hero-fade><div><span>Projektbereiche</span><b>10</b></div><div><span>Funktionen im Register</span><b>26</b></div><div><span>Fallbeispiele &amp; Piloten</span><b>22</b></div><div><span>Historisch bestätigte Einzelaktionen</span><b>20</b></div></div><p class="mos-proof-note">Eigene Projektarbeit · Registerabruf 14.12.2026 · einschließlich Testumgebung</p></div><div class="scroll-cue" aria-hidden="true"><i></i>Weiter entdecken</div></section>''')
sec('logos','<section class="logos" data-gl aria-label="Anwendungsbereiche"><p>Ein System – für unterschiedliche Geschäftsprozesse.</p><div class="marquee"><div class="marquee-track">'+''.join('<span class="logo">'+e(v[1])+'</span>' for v in services[:6]*2)+'</div></div></section>')
sec('statement','''<section class="statement" data-gl><div class="wrap"><span class="eyebrow">Warum MASCHINE OS?</span><p class="fill-text">Wenn Informationen zwischen Postfach, Tabellen und Systemen verloren gehen, entsteht <em>unnötige Arbeit.</em> Wir verbinden die einzelnen Schritte zu einem nachvollziehbaren Prozess.</p><div class="statement-foot"><span>Von der Aufgabe über die Freigabe bis zum überprüfbaren Ergebnis.</span></div></div></section>''')
# Retain the original morph section structure and visual choreography, including rail and HUD.
stages=[('01 / Problem erkennen','Daten. <em>Ohne Umwege.</em>','Informationen aus vereinbarten Quellen zusammenführen. Abweichungen und fehlende Angaben werden sichtbar.','Eingabe','Datenabgleich'),('02 / Lösung entwickeln','Arbeit. <em>Mit System.</em>','Entwürfe, Regeln und Übergaben für den konkreten Arbeitsablauf vorbereiten.','Entwurf','Prüfplan'),('03 / Wirkung prüfen','Ergebnis. <em>Mit Nachweis.</em>','Vor externer Wirkung Freigaben definieren. Ergebnis und mögliche Fehler anhand von Testfällen dokumentieren.','Freigabe','Ergebnisbeleg')]
stagehtml=''.join(f'<div class="stage{" on" if i==0 else ""}" data-stage="{i}"><span class="num">{a}</span><h3>{b}</h3><p>{c}</p><div class="chips"><span class="chip"><i></i>{d}</span><span class="chip"><i></i>{f}</span></div><a class="btn btn-ghost" href="#dienstleistungen">Passende Lösung ansehen ↗</a></div>' for i,(a,b,c,d,f) in enumerate(stages))
sec('morph','<section class="morph" id="platform" data-gl><div class="wrap morph-inner"><div class="stages">'+stagehtml+'</div></div><div class="hud" aria-hidden="true"><span class="tag" data-hud="0" style="right:0;top:15%"><i></i>DATEN / BEISPIEL</span><span class="tag" data-hud="1" style="right:0;top:40%"><i></i>ENTWURF / BEISPIEL</span><span class="tag warm" data-hud="2" style="right:0;bottom:15%"><i></i>PRÜFUNG / BEISPIEL</span></div><div class="rail" aria-hidden="true"><span id="railNum">01</span><span class="rail-bar"><i id="railBar"></i></span><span>03</span></div></section>')
cards=''
for i,(k,title,problem,desc,cid,proof) in enumerate(services):
    photo=f'cinematic-assets/business/photos/{k}.jpg';pic=photo if (root/photo).is_file() else f'cinematic-assets/business/{k}.svg'
    cards+=f'<article class="cell spot s{3 if i<2 else 2} home-card"><a class="mos-service-art" href="./business/{k}.html"><img loading="lazy" src="./{pic}" alt="Illustration: {e(title)}"></a><div class="txt"><span class="mos-proof-note">{e(proof)}</span><h3>{e(title)}</h3><p>{e(problem)} {e(desc)}</p><div class="mos-service-links"><a href="./business/{k}.html">Leistung ↗</a><a href="./functions/fall-{cid}.html">Fallbeispiel ↗</a><a href="#kontakt" data-service="{e(title)}">Anfragen ↗</a></div></div></article>'
sec('features solid edge','<section class="features solid edge" id="dienstleistungen"><div class="wrap">'+head('Was wir für Sie <em>entwickeln.</em>','Zehn Dienstleistungen. Jede führt zu einer eigenen Projektseite und einem konkreten Fallbeispiel.')+'<div class="bento" data-reveal>'+cards+'</div></div></section>')
# Original tilt mockup structure used for a real clickable selection of evidence rather than fake telemetry.
sec('console solid','''<section class="console solid" id="nachweise"><div class="wrap">'''+head('Nicht nur Versprechen. <em>Nachweise.</em>','Dokumentierte Entwicklungen und eigene Testaktionen – keine erfundenen Kundenreferenzen.')+'''<div class="mock-stage"><div class="mock" id="mock"><div class="mock-bar"><i></i><i></i><i></i><span class="mock-url">MASCHINE OS / ENTWICKLUNGSNACHWEISE</span></div><div class="mock-body"><aside class="mock-side"><div class="ws"><i></i>MASCHINE OS</div><a class="act" href="./functions/">Funktionen</a><a href="./functions/#praxisfaelle">Praxisfälle</a><a href="./functions/control/">Kontrollcockpit</a><a href="./business/phasen.html">192 Phasen</a></aside><div class="mock-main"><div class="mock-h"><h4>Eigene Projektarbeit <span>datierte Nachweise</span></h4></div><div class="kpis"><div class="kpi"><span>Shopify</span><b>3 Aktionen</b><em>Development-Shop</em></div><div class="kpi"><span>Make</span><b>4 Webhooks</b><em>Bestätigte Trigger</em></div><div class="kpi"><span>Repository</span><b>319 Dateien</b><em>Dokumentierter Test</em></div></div><div class="mos-evidence"><a href="./functions/fall-shopify.html"><strong>11.11.2026 · Shopify</strong><span>Produktanlage und Preisänderung ↗</span></a><a href="./functions/fall-make.html"><strong>26.11.2026 · Make</strong><span>Webhook-Übergabe ↗</span></a><a href="./functions/fall-patch.html"><strong>10.12.2026 · Codeanalyse</strong><span>Diff gespeichert, nicht angewendet ↗</span></a></div></div></div><div class="mock-fade"></div></div><div class="float f1" data-speed="1.4"><div><b>Nachvollziehbarer Entwurf</b><span>Prüfung vor Ausführung</span></div></div><div class="float f2" data-speed="-1.2"><div><b>Kontrollierte Übergabe</b><span>Ergebnis dokumentieren</span></div></div></div><p class="mos-proof-note">Darstellung der eigenen Entwicklungsnachweise; kein Live-Dashboard und keine garantierte Kundeneinsparung.</p></div></section>''')
sec('stats solid alt','<section class="stats solid alt"><div class="giant" aria-hidden="true" data-speed="0.6">MOS</div><div class="wrap stat-grid" data-reveal>'+''.join(f'<div><b><span data-count="{n}">{n}</span></b><p>{e(t)}</p></div>' for n,t in [(26,'Funktionen im Register'),(22,'Fallbeispiele und Piloten'),(192,'historische Roadmap-Phasen'),(20,'historisch bestätigte Einzelaktionen')])+'</div></section>')
sec('steps solid','<section class="steps solid"><div class="wrap">'+head('Vom Problem <em>zum Pilotprojekt.</em>')+'<div class="stack">'+''.join(f'<article class="stack-card"><div><span class="idx">Schritt {i+1:02d}</span><h3>{title}</h3><p>{desc}</p><a class="btn btn-ghost" href="{link}">Vertiefen ↗</a></div><div class="visual"><img src="./cinematic-assets/business/{key}.svg" alt="Illustrative Prozessgrafik"></div></article>' for i,(title,desc,link,key) in enumerate([('Aufwand <em>verstehen.</em>','Vorhandene Systeme, Eingaben und manuelle Arbeit analysieren.','./functions/fall-wareneingang.html','logistik'),('Lösung <em>testen.</em>','Einen abgegrenzten Ablauf mit vereinbarten Testdaten und Prüfkriterien aufbauen.','./business/pilot.html','automation'),('Ergebnis <em>bewerten.</em>','Nutzen anhand der Ausgangsmessung bewerten; Integration erst nach Abnahme.','./business/leistungen.html','control')]))+'</div></div></section>')
sec('voices solid alt','')
sec('pricing solid','<section class="pricing solid" id="wirtschaftlichkeit"><div class="wrap">'+head('Was bringt es <em>wirtschaftlich?</em>','Beispielrechnung: 900 Belege pro Monat × 3 Minuten weniger manuelle Arbeit. Keine gemessene Kundeneinsparung.')+'<div class="plans" data-reveal"><article class="plan"><h3>Kapazität</h3><div class="price"><b>45 Std.</b></div><p>Rechnerisch gewonnene Zeit pro Monat.</p></article><article class="plan featured"><h3>Kapazitätswert</h3><div class="price"><b>1.320 €</b></div><p>45 × 32 € Vollkosten minus 120 € angenommene laufende Kosten.</p><a class="btn btn-primary" href="./business/#wirtschaftlichkeit">Mit eigenen Zahlen rechnen ↗</a></article><article class="plan"><h3>Ihr Prozess</h3><p>Messung, Testdaten und Abnahmekriterien gemeinsam definieren.</p><a class="btn btn-ghost" href="./business/pilot.html">Pilot vorbereiten ↗</a></article></div></div></section>')
qas=[('Müssen wir unsere vorhandene Software ersetzen?','Nicht grundsätzlich. Verfügbare Schnittstellen und Daten werden im Pilot geprüft.'),('Was ist bereits nachgewiesen?','Der Funktionskatalog trennt aktuelle Registerqualifikation, historische Einzelaktionen, Entwürfe und vorgeschlagene Piloten.'),('Was kostet ein Projekt?','Der Preis richtet sich nach dem vereinbarten Umfang, den Systemen und der Abnahme.'),('Werden meine Daten automatisch weitergegeben?','Datenzugriff, Freigaben und Zielsysteme werden vor dem Projekt vereinbart. Bitte keine vertraulichen Daten in das Kontaktformular eintragen.')]
sec('faq solid alt','<section class="faq solid alt" id="faq"><div class="wrap faq-grid">'+head('Ihre Fragen. <em>Klare Antworten.</em>')+'<div class="qas">'+''.join(f'<div class="qa{" open" if i==0 else ""}"><button aria-expanded="{"true" if i==0 else "false"}">{e(q)}<span class="pm"></span></button><div class="ans"><div><p>{e(a)}</p></div></div></div>' for i,(q,a) in enumerate(qas))+'</div></div></section>')
form=re.search(r'<form id="home-contact-form".*?</form>',old,re.S).group(0)
sec('cta','<section class="cta" id="kontakt" data-gl><div class="wrap cta-inner"><span class="eyebrow">Ihr nächster Schritt</span><h2 data-split>Welcher Prozess <em>kostet Sie Zeit?</em></h2><p class="lead" data-reveal-one">Beschreiben Sie Ihr Anliegen. Wir klären den möglichen Leistungsumfang und sinnvolle Pilotziele.</p><div class="mos-contact-grid"><div><p>Tolga Kus · MASCHINE OS</p><p><a href="mailto:kustolga46@gmail.com">Direkt per E-Mail kontaktieren ↗</a></p><p><a href="./business/pilot.html">Ausführlichen Projektbrief vorbereiten ↗</a></p></div>'+form+'</div></div></section>')
s=sub(r'<footer class="footer">.*?</footer>','<footer class="footer"><div class="wrap"><p>MASCHINE OS · eigene Projektarbeit · <a href="./overview.html">Gesamtübersicht</a> · <a href="./business/bildquellen.html">Bildquellen</a> · <a href="./lumen-assets/LICENSE.txt">Lumen / MIT</a></p><p>Design: <a href="https://github.com/MiddleSugar7000/lumen-saas-landing-page-template">Vantle / Lumen</a></p></div><div class="wordmark" aria-hidden="true">MASCHINE OS</div></footer>',s)
s=sub(r'<aside class="promo".*?</aside>','',s)
# Sidebar from V52; native routes and contact form remain. Keep old fallback independently accessible.
sidebar=re.search(r'<button id="mos-menu-toggle".*?</aside>',old,re.S).group(0)
s=s.replace('<body class="mos-lumen">','<body class="mos-lumen">'+sidebar,1)
s=s.replace('</head>','<link rel="stylesheet" href="./home-assets/home.css"><link rel="stylesheet" href="./lumen-assets/adapt.css"></head>',1)
for n in ['gsap','ScrollTrigger','SplitText']:s=s.replace('https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/'+n+'.min.js','./lumen-assets/'+n+'.min.js')
s=re.sub(r'<script src="https://cdn.jsdelivr.net/npm/lenis[^"]+"></script>','',s)
s=s.replace('<script type="module" src="js/scene.js"></script>','<script type="module" src="./lumen-assets/load-scene.mjs"></script>').replace('src="js/main.js"','src="./lumen-assets/main.js"')
s=s.replace('</body>','<i class="home-progress" aria-hidden="true"></i><a class="btn btn-primary home-float" href="#kontakt">Kontakt ↗</a><script type="module" src="./home-assets/sidebar.mjs"></script><script type="module" src="./home-assets/home.mjs"></script></body>',1)
assert all(x not in s for x in ['18,000 GPUs','99.995%','SOC 2','2,400+ AI','images.unsplash.com','beatbox','frozen.html'])
# Carry the task-first launcher into the FINAL Lumen homepage, not only V52.
mission=re.search(r'<section class="home-section mission-launch" id="arbeitszentrale".*?</section>',old,re.S)
assert mission is not None, 'V52 mission launchpad missing'
mission_html=mission.group(0).replace('class="home-section mission-launch"','class="mission-launch solid"',1)
mission_anchor='<section class="features solid edge" id="dienstleistungen">'
assert s.count(mission_anchor)==1 and 'id="arbeitszentrale"' not in s
s=s.replace(mission_anchor,mission_html+mission_anchor,1)
nav_anchor='<a href="#dienstleistungen">Leistungen</a>'
assert s.count(nav_anchor)==1
s=s.replace(nav_anchor,'<a href="#arbeitszentrale">Programme</a>'+nav_anchor,1)
(root/'index.html').write_text(s)
for a,b in [('css/style.css','style.css'),('js/scene.js','scene.js'),('LICENSE','LICENSE.txt'),('adapt.css','adapt.css'),('load-scene.mjs','load-scene.mjs')]:shutil.copyfile(src/a,out/b)
j=(src/'js/main.js').read_text()
# Remove original fake counters, sales claims, testimonials, pricing and simulated telemetry.
a=j.index('  /* ---------- Live hero counter');b=j.index('  /* ---------- FAQ');j=j[:a]+j[b:]
a=j.index('  /* ---------- Spend counter');b=j.index('  /* ---------- Morph section');j=j[:a]+j[b:]
a=j.index('    const so = { v: 0 };');b=j.index('    /* Console:',a);j=j[:a]+j[b:]
# Native scrolling avoids conflicts with the persistent sidebar and touch devices.
a=j.index('  let lenis = null;');b=j.index('  /**',a);j=j[:a]+'  let lenis = null;\n'+j[b:]
j=j.replace("nav.classList.toggle('hide', y > 600 && y > lastY + 4);","nav.classList.remove('hide');")
j=j.replace("const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;","const reduce = matchMedia('(prefers-reduced-motion: reduce), (max-width: 760px)').matches;")
j=j.replace("    document.fonts.ready.then(init);","    document.fonts.ready.then(init);")
j=j.replace("  document.fonts.ready.then(init);","  document.fonts.ready.then(()=>{try{init();document.documentElement.dataset.lumenMotion='ready'}catch(e){document.documentElement.dataset.lumenMotion='fallback';console.warn('Motion fallback',e)}});")
j=j.replace("      showStage(0);\n      return;","      document.documentElement.classList.add('mos-static');\n      return;")
(out/'main.js').write_text(j)
# Sidebar desktop mode on main page only, no collision with original body styles.
p=root/'home-assets/sidebar.mjs';x=p.read_text().replace("document.body.classList.contains('mos-home')","document.body.classList.contains('mos-home')||document.body.classList.contains('mos-lumen')");p.write_text(x)
# No legacy orb script required; only contact and scroll functionality.
p=root/'home-assets/home.mjs';x=p.read_text().replace("progress.style.width=","if(progress)progress.style.width=");p.write_text(x)
print('V53: original Lumen frontend and full WebGL scene, adapted 10 services, evidence, pricing example, sidebar and contact; native fallback')
