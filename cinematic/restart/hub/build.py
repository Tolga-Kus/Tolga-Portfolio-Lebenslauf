from pathlib import Path
from html import escape
import json,re,shutil
root=Path('public');src=Path('cinematic/restart/hub');out=root/'hub-assets';out.mkdir(exist_ok=True)
e=lambda s:escape(str(s),quote=True)
for f in ['tokens.css','base.css','components.css','aurora.css','core.js','orb.js','Aurora-LICENSE.txt','Aurora-CREDITS.md','hub.css','hub.js','nav.css','nav.mjs']:shutil.copyfile(src/f,out/f)
# Preserve the approved TSROW experience at an equivalent root-level URL.
old=root/'index.html';(root/'experience.html').write_bytes(old.read_bytes())
projects=json.loads(Path('cinematic/v20-worlds.json').read_text())
sectors=json.loads(Path('cinematic/restart/business/sectors.json').read_text())
chains=json.loads(Path('cinematic/restart/business/chains.json').read_text())
photos=root/'cinematic-assets/business/photos'
def picture(k):
    return 'cinematic-assets/business/photos/'+k+'.jpg' if (photos/(k+'.jpg')).is_file() else 'cinematic-assets/business/'+k+'.svg'
def item(path,title,desc,icon='overview',img='',keywords=''):
    assert (root/path.split('#')[0].split('?')[0]).exists(), path
    return dict(path=path,title=title,desc=desc,icon=icon,img=img,keywords=keywords)
groups=[
('welten','Erlebniswelten','Die gesamte Website als direkt erreichbare Anwendungen.',[
item('experience.html','Studio Experience','Das bisherige TSROW-Hauptdesign mit WebGL und Animationen.','spark',picture('web'),'TSROW startseite'),
item('workspace/','Virtueller 3D-Arbeitsplatz','Interaktiver Computer-Arbeitsplatz und persönliche Anwendungen.','cpu',picture('office')),
item('workspace/desktop.html','Software-Desktop','Projekt-Demos und persönliche Anwendungen.','overview',picture('control')),
item('drive/','Fahrbare 3D-Welt','Zehn Projektstationen in der Bruno-Simon-Engine.','ops',picture('logistik')),
item('gallery/','Zoom-Galerie','Animierte Bild- und Projektwechsel.','layers',picture('production')),
item('showcase/','System-Film','Filmische Präsentation mit Scroll-Zoom.','play',picture('dev')),
item('frozen.html','Eis-Expedition','Die bestehende filmische 3D-Welt.','spark',picture('automation')),
item('portfolio.html','Gesamtportfolio','Vorhandene ausführliche Original-Arbeitsproben.','file',picture('control'))]),
('unternehmen','Unternehmen','Lösungen, Messung und konkrete Projektanfragen.',[
item('business/','Unternehmensportfolio','Zehn Projekte und der Wirtschaftlichkeitsrechner.','overview',picture('automation')),
item('business/leistungen.html','Leistungen & Nachweise','Prozessanalyse, Pilot, Integration.','audit',picture('dev')),
item('business/pilot.html','Pilot-Konfigurator','Individuellen Projektbrief lokal erstellen.','tasks',picture('sales')),
item('business/#wirtschaftlichkeit','Wirtschaftlichkeitsrechner','Kapazitätspotenzial und Modellkosten berechnen.','cost',picture('shop')),
item('business/phasen.html','192 Roadmap-Phasen','Durchsuchbarer, historischer Phasenkatalog.','memory',picture('control')),
item('business/ketten.html','Geschäftsketten','Acht interaktive Beispielprozesse.','integrations',picture('automation')),
item('portfolio.html#kontakt','Kontakt','Direkt zum bestehenden Kontaktbereich.','chat')]),
('projekte','Alle zehn Projekte','Direkt zur jeweiligen Unternehmenslösung.',[item('business/'+p['id']+'.html',p['name'],p['benefit'],'cpu',picture(p['id']),' '.join(p.get('keywords',[]))) for p in projects]),
('branchen','Branchenwelten','Passende Anwendungen für unterschiedliche Unternehmen.',[item('business/branche-'+s[0]+'.html',s[1],s[2],'overview',picture(s[3][0])) for s in sectors]),
('ketten','Acht Geschäftsketten','Simulationen mit Freigabe und Ergebnisprotokoll.',[item('business/kette-'+c['id']+'.html',c['name'],c['headline'],'tasks',picture(c['project'])) for c in chains]),
('lab','Studium','Persönliche Lern- und Bildungsprojekte.',[
item('lab/studium.html','Engineering Learning Campus','Vier ursprüngliche Studienwebseiten und Lernanwendungen.','file',picture('dev'),'studium lernen IU software')])]
icons={'overview':'<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>','file':'<path d="M14 3H5v18h14V8zM14 3v5h5"/>','chat':'<path d="M3 4h18v13H7l-4 4z"/>','mic':'<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>','spark':'<path d="M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z"/>'}
def icon(k):return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons.get(k,icons['overview'])+'</svg>'
# A second full upstream design, with our content substituted into all sixteen slots.
sp=root/'spatial';sp.mkdir(exist_ok=True)
featured=groups[2][3]+[groups[0][3][1],groups[0][3][3],groups[0][3][5],groups[0][3][4],groups[5][3][0],groups[1][3][0]]
assert len(featured)==16
s=(src/'grid.html').read_text()
s=s.replace('lang="en"','lang="de"').replace('3D Grid Interaction with Content Preview','MASCHINE OS / Spatial Atlas').replace('July/','MASCHINE').replace('August','OS / ATLAS').replace('Please view this demo on a desktop to see the effect.','Räumliche Auswahl. Die normale Startübersicht funktioniert auch ohne Animation.')
s=re.sub(r'<link rel="icon shortcut"[^>]+>','',s);s=re.sub(r'<link rel="stylesheet" href="https://use.typekit.net/[^"]+">','',s)
s=s.replace('href="https://tympanus.net/Development/3DGridContentPreview/"','href="../"').replace('Previous demo','Startübersicht').replace('href="https://tympanus.net/codrops/?p=54253"','href="Grid-LICENSE.txt"').replace('>Article<','>MIT-Lizenz<')
for i,c in enumerate(featured,1):
    img='../'+c['img'];assert (sp/img).exists()
    pattern=rf'(<a href="#preview-{i}" class="grid__item pos-{i}" data-title=")[^"]+("><div class="grid__item-img" style="background-image:url\()[^)]*(\)"></div></a>)'
    s,n=re.subn(pattern,lambda m:m[1]+e(c['title'])+m[2]+img+m[3],s,count=1);assert n==1
    pattern=rf'(<div class="preview__item" id="preview-{i}">)(.*?)(?= <div class="preview__item" id=| </div> </div> </main>)'
    m=re.search(pattern,s,re.S);assert m
    x=m[0];x=re.sub(r'background-image:url\([^)]*\)',lambda m:'background-image:url('+img+')',x)
    x=re.sub(r'(<h2[^>]+class="preview__item-title">).*?(</h2>)',lambda m:m[1]+e(c['title'])+m[2],x)
    x=re.sub(r'<div class="preview__item-meta">.*?</div>',f'<div class="preview__item-meta"><span>MASCHINE OS</span><span>{i:02d} / 16</span></div>',x)
    x=re.sub(r'(<p class="preview__item-description">).*?(</p>)',lambda m:m[1]+e(c['desc'])+m[2],x)
    x=x.replace('<span>Back</span>','<span>Zurück</span>').replace('<button class="preview__item-info unbutton">+ Info</button>','').replace('<button class="preview__item-button">Buy Tickets</button>',f'<a class="preview__item-button" href="../{e(c["path"])}">Bereich öffnen ↗</a>')
    s=s[:m.start()]+x+s[m.end():]
s=s.replace('</head>','<style>body{--color-bg:#10111b;--color-text:#f2efff;--color-title:#35334a;--color-link:#c8ff00;--color-link-hover:#fff;--cursor-text:#fff;--cursor-stroke:#c8ff00}.preview__item-title{font-size:clamp(24px,6vw,82px);font-family:system-ui;letter-spacing:-.05em}.preview__item-button{background:#c8ff00;color:#12180a;text-decoration:none}.preview__item-imgwrap{aspect-ratio:16/10;max-height:42vh}.grid__item:focus-visible,.preview__item-back:focus-visible,.preview__item-button:focus-visible{outline:2px solid #c8ff00;outline-offset:3px}.atlas-mobile{display:none}@media(max-width:850px),(prefers-reduced-motion:reduce){body,html,main{height:auto;overflow:auto}.content{display:none!important}.atlas-mobile{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;padding:18px 18px 100px}.atlas-mobile a{background:#222431;padding:10px;color:#fff;text-decoration:none;border:1px solid #555}.atlas-mobile img{width:100%;aspect-ratio:16/10;object-fit:cover;display:block;margin-bottom:8px}.frame{position:relative!important;height:auto!important;display:block!important;pointer-events:auto}.frame a{display:inline-block;margin:8px}.cursor{display:none!important}}</style></head>',1)
mobile='<div class="atlas-mobile">'+''.join(f'<a href="../{e(c["path"])}"><img src="../{e(c["img"])}" alt="">{e(c["title"])}</a>' for c in featured)+'</div>'
s=s.replace('</main>',mobile+'</main>',1)
# Don't start original animations on mobile or reduced motion; links remain native.
s=s.replace('<script src="index.cad48f07.js"></script>','<script>if(matchMedia("(min-width:851px) and (prefers-reduced-motion:no-preference)").matches){const s=document.createElement("script");s.src="index.cad48f07.js";document.body.append(s)}else{document.body.classList.remove("loading")}</script>')
assert 'Buy Tickets' not in s and s.count('class="preview__item-button"')==16
(sp/'index.html').write_text(s)
for n in ['index.320bd6f3.css','index.cad48f07.js','arrow.2103f144.svg','Grid-LICENSE.txt']:shutil.copyfile(src/n,sp/n)
groups[0][3].append(item('spatial/','Spatial Atlas','16 räumliche Projektvorschauen mit originaler Codrops-Animation.','layers',picture('control'),'3D Grid Content Preview'))
cards=[]
for key,title,desc,entries in groups:
    html=''
    for i,c in enumerate(entries,1):
        art=f'<img src="./{e(c["img"])}" alt="" loading="lazy">' if c['img'] else icon(c['icon'])
        html+=f'<a class="card g2" href="./{e(c["path"])}" data-search="{e(c["keywords"])}"><div class="th">{art}</div><div class="cp"><b>{e(c["title"])}</b><span>↗</span></div><small>{e(c["desc"])}</small></a>'
    cards.append(f'<section class="mos-group" data-category="{key}" id="{key}"><h2>{e(title)}</h2><p>{e(desc)}</p><div class="grid">{html}</div></section>')
tabs='<button type="button" data-category="all" aria-pressed="true">Alle</button>'+''.join(f'<button type="button" data-category="{k}" aria-pressed="false">{e(t)}</button>' for k,t,_,_ in groups)
count=sum(len(x[3]) for x in groups)
html=f'''<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="description" content="MASCHINE OS – alle Projekte, 3D-Welten und Unternehmenslösungen auf einem Bildschirm."><title>MASCHINE OS — Home</title><link rel="icon" href="./workspace/maschine.svg"><link rel="stylesheet" href="./hub-assets/tokens.css"><link rel="stylesheet" href="./hub-assets/base.css"><link rel="stylesheet" href="./hub-assets/components.css"><link rel="stylesheet" href="./hub-assets/aurora.css"><link rel="stylesheet" href="./hub-assets/hub.css"></head><body data-page="mos-hub"><main class="mos-shell"><header class="mos-top"><a class="mos-brand" href="./">MASCHINE<em>OS.</em></a><small>PORTFOLIO / DIGITAL EXPERIENCE</small><a class="mos-chip" href="./portfolio.html#kontakt">Kontakt ↗</a></header><section class="hubtop"><div class="intro"><span class="mos-kicker">01 / HOME SCREEN</span><h1>Ein System.<br><em>Alle Welten.</em></h1><p class="lead">Entdecken Sie interaktive Arbeitswelten, Unternehmenslösungen, Softwareprojekte und Lernanwendungen. Alles direkt anklickbar – ohne Umwege.</p><div class="mos-quick"><a href="./business/">Für Unternehmen ↗</a><a href="./workspace/">3D-Arbeitsplatz ↗</a><a href="./experience.html">Studio Experience ↗</a></div></div><div class="orb hub-orb" aria-hidden="true"><canvas id="orb"></canvas></div></section><div class="mos-toolbar"><input type="search" id="mos-search" placeholder="Projekt, Branche oder Anwendung suchen …" aria-label="Alle Bereiche durchsuchen"><button id="mos-clear" type="button">Alle anzeigen</button><div class="mos-tabs" aria-label="Bereiche filtern">{tabs}</div></div><p class="mos-count" id="mos-count" role="status">{count} Bereiche gefunden</p><p id="mos-empty" class="mos-empty" hidden>Keine passenden Bereiche. Wählen Sie eine andere Kategorie oder löschen Sie den Suchbegriff.</p>{''.join(cards)}<footer class="mos-foot">MASCHINE OS · {count} direkte Einstiege · Portfolio und Simulationen, kein Live-Betriebsdashboard. Designgrundlage: <a href="https://github.com/fls-dev/JARVIS_Admin_Dashboard">JARVIS Aurora / fls-dev</a> · <a href="./hub-assets/Aurora-LICENSE.txt">MIT</a> · <a href="./spatial/Grid-LICENSE.txt">Codrops Spatial Atlas / MIT</a> · <a href="./business/bildquellen.html">Bildquellen</a></footer></main><script src="./hub-assets/core.js"></script><script src="./hub-assets/orb.js"></script><script src="./hub-assets/hub.js"></script></body></html>'''
assert 'beatbox' not in html.lower()
assert 'beatbox' not in (sp/'index.html').read_text().lower()
old.write_text(html)
# Native navigation links work even if JS or WebGL fails. Relative fallback avoids external history.
navicons={'back':'<path d="M19 12H5m7-7-7 7 7 7"/>','home':'<path d="M3 11l9-8 9 8v9h-6v-6H9v6H3z"/>','menu':icons['overview']}
def dockicon(k):return '<svg viewBox="0 0 24 24" aria-hidden="true">'+navicons[k]+'</svg>'
pages=[root/'experience.html',root/'portfolio.html',root/'studio.html',root/'frozen.html',root/'workspace/index.html',root/'workspace/desktop.html',root/'drive/index.html',root/'showcase/index.html',root/'gallery/index.html',sp/'index.html']+list((root/'business').glob('*.html'))+list((root/'lab').glob('*.html'))
n=0
for p in pages:
    if not p.is_file():continue
    rel=p.relative_to(root);prefix='../'* (len(rel.parts)-1) or './'
    parent=prefix
    if rel.parts[0]=='business' and p.name!='index.html':parent='./'
    if rel.parts[0]=='lab':parent='../workspace/desktop.html?lab=beatbox' if p.name=='beatbox.html' else '../workspace/'
    if rel.parts[0]=='workspace' and p.name=='desktop.html':parent='./'
    nav=f'<nav id="mos-global-nav" aria-label="Globale Portfolio-Navigation"><a data-mos-back href="{parent}">{dockicon("back")}Zurück</a><a data-mos-home href="{prefix}">{dockicon("home")}Home</a><a href="{prefix}#projekte">{dockicon("menu")}Übersicht</a></nav>'
    s=p.read_text()
    if '</head>' not in s or '</body>' not in s:raise RuntimeError('Missing shell '+str(p))
    s=s.replace('</head>',f'<link rel="stylesheet" href="{prefix}hub-assets/nav.css"></head>',1)
    at=s.rfind('</body>');s=s[:at]+nav+f'<script type="module" src="{prefix}hub-assets/nav.mjs"></script>'+s[at:]
    p.write_text(s);n+=1
assert n>=35 and count>=40
print('V49: Aurora home with',count,'direct links;',n,'pages with global Home/Back/Overview; original TSROW preserved, original Codrops 16-item spatial atlas')
