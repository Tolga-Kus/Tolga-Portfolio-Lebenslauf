from pathlib import Path
from html import escape
import hashlib,json,re,shutil
root=Path('public');out=root/'business';src=Path('cinematic/restart/business')
assets=root/'cinematic-assets/business';photo_dir=assets/'photos';photo_dir.mkdir(exist_ok=True)
photo_data=json.loads((src/'photos.json').read_text())
sectors=json.loads((src/'sectors.json').read_text())
projects={p['id']:p for p in json.loads(Path('cinematic/v20-worlds.json').read_text())}
e=lambda x:escape(str(x),quote=True)
# Self-hosted, licence-verified photos (2026-12-23): no build-time network fetch. Every entry in photos.json carries
# author, licence, Commons source and download date; the files live in cinematic/restart/business/photos.
PHOTO_VARIANTS=('.jpg','-640.jpg','.webp','-640.webp','.avif','-640.avif')
def load_photo(entry):
    key,r=entry
    for suffix in PHOTO_VARIANTS:
        f=src/'photos'/(key+suffix)
        assert f.is_file() and f.stat().st_size>1024,'missing photo variant '+f.name
        shutil.copyfile(f,photo_dir/f.name)
    data=(src/'photos'/(key+'.jpg')).read_bytes()
    assert hashlib.sha256(data).hexdigest()==r['sha256'],'photo checksum mismatch '+key
    return dict(project=key,available=True,bytes=len(data),**r)
records=[load_photo(x) for x in photo_data.items()]
manifest={r['project']:r for r in records}
(photo_dir/'manifest.json').write_text(json.dumps(records,ensure_ascii=False,indent=2))
def photo(key,prefix='../'):
    r=manifest[key]
    return prefix+'cinematic-assets/business/'+('photos/'+key+'.jpg' if r['available'] else key+'.svg')
def credit(key):
    r=manifest[key]
    if not r['available']:return 'Eigene Prozessillustration.'
    origin=' (Original: <a href="'+e(r['origin'])+'">'+e(r['origin'].split('//',1)[-1].split('/',1)[0])+'</a>)' if r.get('origin') else ''
    return 'Symbolfoto, kein Kundenprojekt: <a href="'+e(r['source'])+'">'+e(r['author'])+' / Wikimedia Commons</a>'+origin+' · <a href="'+e(r['licenseUrl'])+'">'+e(r['license'])+'</a> · '+e(r['edit'])+' · abgerufen am '+e(r['downloaded'])+'.'
# New photography only in presentation areas. Preserve SVGs as distinct process diagrams.
for p in [root/'index.html',root/'cinematic-assets/tsrow/app.js',root/'gallery/index.html',root/'showcase/index.html',out/'index.html']:
    s=p.read_text()
    for key,r in manifest.items():
        if r['available']:s=s.replace('cinematic-assets/business/'+key+'.svg','cinematic-assets/business/photos/'+key+'.jpg')
    p.write_text(s)
# Reuse existing business shell and typography. No private register or PDF gets published.
sample=(out/'logistik.html').read_text()
shell1,shell2=sample.split('<main>',1);_,shell3=shell2.split('</main>',1)
def page(title,body):
    return re.sub(r'<title>.*?</title>','<title>'+e(title)+' | MASCHINE OS</title>',shell1,count=1)+'<main>'+body+'</main>'+shell3
cards=[]
for slug,title,intro,keys,case1,case2,case3,kpi,pilot,source in sectors:
    key=keys[0]
    cases=''.join('<li>'+e(x)+'</li>' for x in [case1,case2,case3])
    related=''.join(f'<a class="sector-link" href="./{k}.html"><span>{e(projects[k]["tag"])}</span><strong>{e(projects[k]["name"])}</strong><span>Projekt öffnen →</span></a>' for k in keys)
    body=f'<section class="hero"><span class="kicker">Branchenlösungen / Pilotangebot</span><h1>{e(title)}</h1><p class="lead">{e(intro)}</p><a class="action" href="./pilot.html?branche={e(slug)}">Pilot vorbereiten ↗</a><a class="action secondary" href="./#branchen">Alle Branchen</a></section><section class="section"><figure class="photo-feature"><img src="{photo(key)}" alt="{e(manifest[key]["alt"])}"><figcaption>{credit(key)}</figcaption></figure></section><section class="section columns"><div><span class="kicker">Konkrete Anwendungen</span><h2>Was wir untersuchen.</h2><ul class="case-list">{cases}</ul></div><div><span class="kicker">Erfolgskriterien</span><h2>Was wir messen.</h2><p>{e(kpi)}</p><p>{e(pilot)}</p><p class="source">{e(source)} Keine garantierten Kundenergebnisse.</p><a class="action secondary" href="./#wirtschaftlichkeit">Wirtschaftlichkeit rechnen</a></div></section><section class="section"><h2>Passende Projektwelten.</h2><div class="sector-links">{related}</div></section>'
    (out/f'branche-{slug}.html').write_text(page(title,body))
    cards.append(f'<a class="sector-card" href="./branche-{slug}.html"><img loading="lazy" src="{photo(key)}" alt=""><div><span class="kicker">Branchenpilot</span><h3>{e(title)}</h3><p>{e(intro)}</p><strong>Konkrete Anwendungen ↗</strong></div></a>')
# Each existing project gets a second, contextual image with original Codrops expansion animation.
for key,r in manifest.items():
    p=out/(key+'.html');s=p.read_text()
    insert=f'<section class="section photo-story"><span class="kicker">Praxisumfeld / Illustration</span><div class="type-feature" data-expand-1><span class="anim">PRAXIS</span><div class="type__expand-img"><img src="{photo(key)}" alt="{e(r["alt"])}"></div><span class="anim">WIRKUNG.</span></div><div class="type-caption">{credit(key)}</div><a class="action secondary" href="./pilot.html?projekt={e(key)}">Eigenen Pilotfall vorbereiten ↗</a></section>'
    s=s.replace('<section class="section"><img class="detail-image"',insert+'<section class="section"><img class="detail-image"',1)
    p.write_text(s)
p=out/'index.html';s=p.read_text();block='<section class="section" id="branchen"><span class="kicker">Branchen / 06 konkrete Einstiege</span><h2>Für Ihren Arbeitsalltag.</h2><p>Wählen Sie Ihren Geschäftsbereich statt eine Technologie. Die Beispiele führen zu den passenden Projektwelten und messbaren Pilotzielen.</p><div class="sector-grid">'+''.join(cards)+'</div><a class="action" href="./pilot.html">Eigenen Pilot vorbereiten ↗</a></section>'
s=s.replace('<section class="section" id="wirtschaftlichkeit">',block+'<section class="section" id="wirtschaftlichkeit">',1);p.write_text(s)
opts=''.join('<option value="'+e(x[0])+'">'+e(x[1])+'</option>' for x in sectors)
propts=''.join('<option value="'+e(k)+'">'+e(v['name'])+'</option>' for k,v in projects.items())
body='<section class="hero"><span class="kicker">Pilot-Konfigurator / lokal und unverbindlich</span><h1>Ihr Prozess.<br>Ein klarer Auftrag.</h1><p class="lead">Bereiten Sie einen strukturierten Projektbrief vor. Keine Daten werden automatisch gesendet oder gespeichert.</p></section><section class="section"><form id="pilot-form" method="dialog"><div class="pilot-fields"><label>Branche<select name="branche"><option value="">Bitte wählen</option>'+opts+'</select></label><label>Projektbereich<select name="projekt"><option value="">Bitte wählen</option>'+propts+'</select></label><label>Vorgänge pro Monat<input name="volumen" type="number" min="0" placeholder="z. B. 500"></label><label>Heutige Minuten pro Vorgang<input name="minuten" type="number" min="0" step=".1" placeholder="z. B. 12"></label><label>Ausgangsproblem<textarea name="problem" maxlength="1600" placeholder="Was kostet Zeit oder verursacht Fehler?"></textarea></label><label>Gewünschtes Ergebnis<textarea name="ziel" maxlength="1600" placeholder="Was soll sich konkret ändern?"></textarea></label></div><p>Bitte keine personenbezogenen Daten, Passwörter oder vertraulichen Kundendaten eingeben.</p><fieldset style="min-inline-size:0"><legend>Wirtschaftlichkeitsrechnung übernehmen (optional)</legend><p class="source">Laden Sie die JSON-Datei aus dem <a href="./#wirtschaftlichkeit">Wirtschaftlichkeitsrechner</a> von Ihrem Gerät. Prüfen Sie die Annahmen vor der Übernahme. Die Datei wird nur lokal gelesen; kein Versand.</p><label for="pilot-roi-file">Kalkulationsdatei auswählen</label><input id="pilot-roi-file" type="file" accept=".json,application/json" style="max-width:100%"><p id="pilot-roi-status" role="status"></p><p id="pilot-roi-review" style="white-space:pre-wrap;overflow-wrap:anywhere"></p><button type="button" id="pilot-roi-apply" class="action" disabled>Kalkulation übernehmen</button><button type="button" id="pilot-roi-remove" class="action secondary" disabled>Kalkulation entfernen</button><p id="pilot-roi-applied" style="white-space:pre-wrap;overflow-wrap:anywhere"></p></fieldset><fieldset style="min-inline-size:0"><legend>QR-Webkonzept übernehmen (optional)</legend><p class="source">Wählen Sie den lokalen QR-Quellnachweis aus dem Web Studio. Das Konzept wird als getrennte, unveröffentlichte Referenz geprüft; Branche, Projektbereich und Messwerte bleiben Ihre eigenen Angaben. Keine Zieladresse, keine Kostenannahme, kein Versand.</p><label for="pilot-qr-file">QR-Quellnachweis auswählen</label><input id="pilot-qr-file" type="file" accept=".json,application/json" style="max-width:100%"><p id="pilot-qr-status" role="status"></p><p id="pilot-qr-review" style="white-space:pre-wrap;overflow-wrap:anywhere"></p><button id="pilot-qr-apply" type="button" class="action" disabled>QR-Konzept übernehmen</button><button id="pilot-qr-remove" type="button" class="action secondary" disabled>QR-Konzept entfernen</button><p id="pilot-qr-applied" style="white-space:pre-wrap;overflow-wrap:anywhere"></p></fieldset><fieldset id="pilot-scope" style="min-inline-size:0" hidden><legend>Konkrete Pilotprüfungen vorschlagen (optional)</legend><p class="source">Wählen Sie nur die Tests, die Sie ins Pilotgespräch aufnehmen möchten. Keine Prüfung wurde durchgeführt oder abgenommen.</p><div id="pilot-scope-options"></div><p id="pilot-scope-status" role="status" aria-live="polite"></p></fieldset><button class="action" type="submit">Projektbrief erstellen</button></form><p id="brief-status" role="status"></p><section id="pilot-result" hidden><h2>Ihr Projektbrief</h2><textarea id="brief" readonly aria-label="Projektbrief"></textarea><div><button id="brief-copy" class="action" type="button" disabled>Text kopieren</button><button id="brief-download" class="action secondary" type="button" disabled>Als Textdatei speichern</button><button id="brief-report" class="action secondary" type="button" disabled>Kundenbrief herunterladen (HTML / Druck)</button><p id="brief-report-status" role="status" aria-live="polite"></p><button id="brief-crm-transfer" class="action" type="button" disabled>Als CRM-Vorgang vorbereiten ↗</button><p class="source">Nur Branche, Projekt und Modellannahmen werden zur lokalen Prüfung übertragen. QR-Konzept bleibt im Projektbrief; keine Freitexte, Unternehmens- oder Kontaktdaten; kein Verkaufspreis, keine automatische CRM-Speicherung.</p><a class="action secondary" href="../portfolio.html#kontakt">Kontakt aufnehmen ↗</a></div></section></section>'
(out/'pilot.html').write_text(page('Pilot vorbereiten',body))
# One visible credits page for all imagery, also linked from all affected experiences.
credits=''.join('<li>'+e(projects[k]['name'])+' – '+credit(k)+'</li>' for k in manifest)
(out/'bildquellen.html').write_text(page('Bildquellen','<section class="hero"><h1>Bildquellen.</h1><p>Alle Fotografien dienen als illustrative Symbolbilder. Sie belegen weder Kundenbeziehungen noch realisierte Projekte.</p></section><section class="section"><ul class="case-list">'+credits+'</ul></section>'))
for p in out.glob('*.html'):
    s=p.read_text().replace('<a href="./phasen.html">192 Phasen</a>','<a href="./#branchen">Branchen</a><a href="./phasen.html">192 Phasen</a><a href="./pilot.html">Pilot</a>')
    s=s.replace('</footer>',' · <a href="./bildquellen.html">Bildquellen</a> · <a href="./Codrops-Expansion-LICENSE.txt">ImageExpansionTypography / MIT</a></footer>',1)
    s=s.replace('</body>','<script type="module" src="./enterprise.mjs"></script></body>',1)
    p.write_text(s)
for p in [root/'index.html',root/'gallery/index.html',root/'showcase/index.html']:
    s=p.read_text();prefix='./' if p.parent==root else '../'
    s=s.replace('</body>','<a class="mos-photo-credits" href="'+prefix+'business/bildquellen.html">Symbolbilder / Bildquellen</a><style>.mos-photo-credits{display:block;position:relative;z-index:3;padding:10px 18px;font:11px system-ui;color:inherit;text-decoration:underline}</style></body>',1)
    p.write_text(s)
for name in ['expand.mjs','enterprise.mjs','pilot-crm-transfer.mjs','pilot-qr-reference.mjs','pilot-client-report.mjs','pilot-scope.mjs','pilot-observations.mjs','Codrops-Expansion-LICENSE.txt']:shutil.copyfile(src/name,out/name)
print('V46: self-hosted photos',sum(r['available'] for r in records),'of',len(records),'; six industry pages, local pilot brief, credited media, ten project image reveals',flush=True)
