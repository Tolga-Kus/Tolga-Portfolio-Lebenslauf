from pathlib import Path
from html.parser import HTMLParser
from html import escape
import json,re,shutil
root=Path('public');src=Path('cinematic/restart/tsrow');out=root/'cinematic-assets/tsrow';out.mkdir(parents=True,exist_ok=True)
class Media(HTMLParser):
    def __init__(self):super().__init__();self.images={}
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='section' and a.get('data-project') and a.get('data-image'):
            self.images[a['data-project']]=a['data-image']
m=Media();m.feed((root/'frozen.html').read_text())
items=json.loads(Path('cinematic/v20-worlds.json').read_text())
assert len(m.images)==len(items)==10
s=(src/'index.html').read_text()
s=s.replace('lang="en"','lang="de"')
# All site identity, metadata, form destinations and media belong to MASCHINE OS.
s=re.sub(r'<title>.*?</title>','<title>MASCHINE OS — Digitale Systeme</title>',s,flags=re.S)
s=re.sub(r'<meta (?:name|property)="(?:description|og:[^"]+|twitter:[^"]+)"[^>]*>','',s,flags=re.S)
s=s.replace('</title>','</title><meta name="description" content="MASCHINE OS — Software, KI und Prozessautomatisierung."><meta name="referrer" content="no-referrer">',1)
s=re.sub(r'<link[^>]+(?:apple-touch-icon|assets/logo\.png)[^>]*>','',s)
s=s.replace('href="css/styles.css"','href="./cinematic-assets/tsrow/styles.css"')
s=re.sub(r'<div class="preloader-logo">.*?</div>','<div class="preloader-logo">'+''.join(f'<span class="char">{c}</span>' for c in 'MASCHINE')+'</div>',s,count=1,flags=re.S)
s=s.replace('TSROW<sup>®</sup>','MASCHINE OS').replace('TSROW STUDIO','MASCHINE OS').replace('© 2026 TSROW INC. ALL RIGHTS RESERVED.','MASCHINE OS · Portfolio')
s=re.sub(r'<h1 class="hero-title" data-animate="chars">.*?</h1>','<h1 class="hero-title" data-animate="chars"><span class="line">maschine</span><span class="line">os</span><span class="line">digital.</span></h1>',s,count=1,flags=re.S)
s=re.sub(r'<div class="hero-tagline">.*?</div>','<div class="hero-tagline"><p data-animate="words">Intelligente Software. Automatisierte Abläufe. Digitale Erlebnisse.</p></div>',s,count=1,flags=re.S)
s=s.replace('VIEW WORK','PROJEKTE').replace('SCROLL TO EXPLORE','SCROLLEN & ENTDECKEN').replace('STRATEGY • DESIGN • DEVELOPMENT • BRANDING • MOTION • WEBGL •','KI • SOFTWARE • AUTOMATISIERUNG • LOGISTIK • WEBGL • E-COMMERCE •')
s=s.replace('PHILOSOPHY','UNSER ANSATZ').replace("WE DON'T BUILD",'WIR VERBINDEN').replace('WEBSITES.','DATEN.').replace('WE ENGINEER','WIR ENTWICKELN').replace('EXPERIENCES.','SYSTEME.')
a=s.index('<div class="about-description">');b=s.index('<div class="about-stats"',a)
s=s[:a]+'''<div class="about-description"><p data-animate="fade">MASCHINE OS verbindet Software, KI und Automatisierung, um Geschäftsprozesse nachvollziehbarer und effizienter zu machen.</p><p data-animate="fade">Erkunde konkrete Arbeitsabläufe, interaktive Demonstrationen und unser vollständiges Portfolio.</p><ul class="about-bullets" data-animate="fade"><li>Prozessanalyse und Systemintegration</li><li>Automatisierung mit Regeln und Freigaben</li><li>Digitale Produkt- und Webentwicklung</li></ul>'''+s[b:]
s=s.replace('data-count="12"','data-count="10"').replace('PROJECTS DELIVERED','PROJEKTWELTEN').replace('SELECTED WORK','PROJEKTWELTEN').replace('(2023—2025)','(01—10)')
# Retain the five-card accordion composition of the original. All ten projects are in the linked gallery and desktop.
featured=[items[i] for i in [0,1,3,6,9]]
cards=[]
for p in featured:
    k=p['id'];pic=m.images[k]
    assert (root/pic).is_file()
    cards.append(f'<div class="work-card" data-case="{escape(k)}" tabindex="0" role="button" aria-label="{escape(p["name"])}"><div class="work-card-window"><img src="{escape(pic)}" alt="{escape(p["name"])}" loading="eager"></div><div class="work-card-info"><h3>{escape(p["name"].upper())}</h3><span>{escape(p["tag"])}</span></div></div>')
a=s.index('<div class="work-gallery-track"');b=s.index('<!-- Button moved outside wrapper -->',a)
s=s[:a]+'<div class="work-gallery-track" data-speed="-0.05">'+''.join(cards)+'</div></div>\n'+s[b:]
s=s.replace('href="works.html"','href="./gallery/"').replace('VIEW ALL WORKS','ALLE 10 PROJEKTE')
s=s.replace('A moment of restraint to let the work breathe.','Erlebe unsere Projekte aus einer anderen Perspektive.')
s=s.replace('METHODOLOGY','VORGEHEN')
process=[('DISCOVERY','ANALYSE','Wir erfassen Anforderungen, Datenflüsse und konkrete Probleme.'),('STRATEGY','KONZEPT','Wir definieren Zielbild, Regeln, Schnittstellen und Akzeptanzkriterien.'),('DESIGN','PROTOTYP','Wir erstellen eine überprüfbare Demonstration für den jeweiligen Anwendungsfall.'),('ENGINEERING','UMSETZUNG','Wir entwickeln, testen und dokumentieren die Lösung mit nachvollziehbaren Freigaben.')]
for old,new,desc in process:
    pat=r'(<h3 class="step-title">)'+old+r'(</h3>.*?<p class="step-description">).*?(</p>)'
    s,n=re.subn(pat,lambda m:m[1]+new+m[2]+desc+m[3],s,count=1,flags=re.S);assert n==1
s=s.replace('ALL KINDS OF TECH SERVICES','SOFTWARE & AUTOMATISIERUNG').replace('End-to-end engineering, intelligent automation, and digital infrastructure built for scale and impact.','Individuelle Systeme für konkrete Aufgaben — von der Prozessanalyse bis zur digitalen Umsetzung.')
services=[('LOGISTIK',['Wareneingang und Bestandsprüfung','WMS-/ERP-Schnittstellen','Abweichungen und Prüfprozesse']),('BÜRO',['E-Mail- und Dokumentenprozesse','Datenstrukturierung','Freigaben und Nachverfolgung']),('KI & SOFTWARE',['Individuelle Anwendungen','Agenten und Coding-Workflows','Tests und Qualitätssicherung']),('E-COMMERCE',['Produktdaten und Shop-Prozesse','Automatisierte Workflows','Auswertung und Fehlerpfade']),('MEDIEN',['Content-Workflows','Digitale Produktpräsentation','Social-Media-Planung']),('WEB & FUNNEL',['Interaktive Websites','Landingpages und Demos','Digitale Kundenreisen'])]
a=s.index('<div class="services-list">');b=s.index('<div class="services-cta">',a)
# Original markup has services-list and services-layout closing tags.
s=s[:a]+'<div class="services-list">'+''.join('<div class="service-category"><h3 class="category-title">'+escape(k)+'</h3><ul class="category-items">'+''.join('<li>'+escape(x)+'</li>' for x in v)+'</ul></div>' for k,v in services)+'</div></div>'+s[b:]
s=re.sub(r'<button class="btn-primary btn-open-form magnetic"[^>]*>.*?</button>','<a class="btn-primary magnetic" data-strength="40" href="./portfolio.html#kontakt"><span class="btn-text">PROJEKT BESPRECHEN</span><span class="btn-arrow">→</span></a>',s,flags=re.S)
# Replace third-party testimonial with a clearly labelled experience entry; no fabricated endorsement.
s=re.sub(r'<blockquote class="testimonial-quote"[^>]*>.*?</div>\s*</div>', '<blockquote class="testimonial-quote" data-animate="words">Ein System. Viele Arbeitswelten.</blockquote><div class="testimonial-author"><span class="author-name">MASCHINE OS / INTERAKTIVE DEMOS</span><span class="author-role"><a href="./workspace/">3D-Arbeitsplatz öffnen ↗</a> · <a href="./gallery/">Zoom-Galerie ↗</a> · <a href="./frozen.html">3D-Expedition ↗</a></span></div></div>',s,count=1,flags=re.S)
s=s.replace("LET'S BUILD<br>SOMETHING<br>LEGENDARY.",'GEMEINSAM<br>NEUE WEGE<br>GESTALTEN.')
s=s.replace('mailto:tsrowstudio@gmail.com','./portfolio.html#kontakt').replace('tsrowstudio@gmail.com','KONTAKT AUFNEHMEN')
s=s.replace('https://instagram.com/TSROWStudio','./workspace/').replace('<span>Instagram</span>','<span>3D-Arbeitsplatz</span>').replace('https://x.com/TSROW_Studio','./gallery/').replace('<span>𝕏</span>','<span>Zoom-Galerie</span>')
s=s.replace('100% REMOTE','SOFTWARE & KI').replace('WORLDWIDE CLIENTS','PROZESSAUTOMATISIERUNG')
s=s.replace('<a href="#">PRIVACY</a>','<a href="./portfolio.html#kontakt">Kontakt</a>').replace('<a href="#">TERMS</a>','<a href="./cinematic-assets/tsrow/LICENSE.txt">Designquelle / MIT</a>')
s=s.replace('<span>WORK</span>','<span>PROJEKTE</span>').replace('<span>STUDIO</span>','<span>SYSTEM</span>').replace('<span>SERVICES</span>','<span>LEISTUNGEN</span>').replace('<span>CONTACT</span>','<span>KONTAKT</span>')
# Remove inherited contact form completely, including its access key.
a=s.index('<div class="modal-overlay" id="contact-modal">');b=s.index('<!-- SCRIPTS -->',a)
s=s[:a]+s[b:]
s=re.sub(r'<script src="https://[^"]+"></script>','',s)
s=s.replace('src="js/background.js"','src="./cinematic-assets/tsrow/background.js"').replace('src="js/app.js"','src="./cinematic-assets/tsrow/app.js"')
s=s.replace('<script src="./cinematic-assets/tsrow/background.js">','<script src="./cinematic-assets/tsrow/gsap.min.js"></script><script src="./cinematic-assets/tsrow/ScrollTrigger.min.js"></script><script src="./cinematic-assets/tsrow/lenis.min.js"></script><script src="./cinematic-assets/tsrow/split-type.min.js"></script><script src="./cinematic-assets/tsrow/three.min.js"></script><script src="./cinematic-assets/tsrow/background.js">',1)
s=s.replace('<a href="#work" class="btn-primary magnetic" data-strength="40">','<a href="#work" class="btn-primary magnetic" data-strength="40">',1)
# External experience links bypass the original in-page navigation interceptor.
s=s.replace('</div>\n                    <div class="hero-scroll-hint">','<a href="./workspace/" class="btn-primary magnetic" data-strength="30"><span class="btn-text">3D-ARBEITSPLATZ</span><span class="btn-arrow">↗</span></a></div>\n                    <div class="hero-scroll-hint">',1)
s=s.replace('</body>','<noscript><style>.preloader{display:none!important}.hero-title,.section-title{visibility:visible!important;opacity:1!important}</style><p><a href="./portfolio.html">Vollständiges Portfolio</a></p></noscript></body>')
assert 'web3forms' not in s and 'tsrowstudio@gmail.com' not in s and 'access_key' not in s and '®' not in s
assert s.count('data-case=')==5 and './workspace/' in s and './gallery/' in s and './portfolio.html#kontakt' in s
j=(src/'app.js').read_text()
cases={}
for p in items:
    cases[p['id']]=dict(title=escape(p['name']),category=escape(p['tag']),subtitle='Interaktive Projekt-Demonstration',image=m.images[p['id']],challenge=escape(p['intro']),approach=' · '.join(escape(x[0]+': '+x[2]) for x in p['steps']),stats=[dict(value='04',label='SIMULATIONSSCHRITTE')],results=[escape(p['benefit'])],tech=['MASCHINE OS','Projektbezogene Integration'],disciplines=['Prozessanalyse','Software','Automatisierung'],liveUrl='./portfolio.html#universe-'+p['id'])
a=j.index('const CASE_STUDIES =');b=j.index('const caseModal =',a)
j=j[:a]+'const CASE_STUDIES = '+json.dumps(cases,ensure_ascii=False)+';\n'+j[b:]
a=j.index('// Form submission (Web3Forms or mailto fallback)');b=j.index('// Close any modal on Escape',a)
j=j[:a]+j[b:]
# External routes must not be swallowed by original anchor interceptor.
j=j.replace("link.addEventListener('click', (e) => {\n        e.preventDefault();","link.addEventListener('click', (e) => {\n        if(href && !href.startsWith('#')) return;\n        e.preventDefault();")
j=j.replace("el.style.cursor = 'pointer';","el.style.cursor = 'pointer';\n    el.addEventListener('keydown', e => { if(e.key==='Enter'||e.key===' '){e.preventDefault();el.click()} });")
j=j.replace('VIEW LIVE →','PROJEKT ÖFFNEN →')
# Keep original animation code and styles, except for minimal accessibility and branding changes.
(out/'app.js').write_text(j)
shutil.copyfile(src/'background.js',out/'background.js')
shutil.copyfile(src/'styles.css',out/'styles.css')
with (out/'styles.css').open('a') as f:f.write('\n.hero-cta{display:flex;flex-wrap:wrap;gap:12px}.preloader-logo{font-size:clamp(2rem,8vw,7rem)}.work-card:focus-visible{outline:2px solid #c8ff00;outline-offset:3px}.hero-title .line{overflow-wrap:anywhere}@media(prefers-reduced-motion:reduce){.cursor{display:none!important}body{cursor:auto!important}}\n')
shutil.copyfile(src/'LICENSE',out/'LICENSE.txt')
(root/'index.html').write_text(s)
print('SOURCE-FIRST TSROW: original entire frontend, animation engine, WebGL and layout; five featured cards and ten local cases; workspace/gallery/portfolio connected')
