"""V18: editorial art direction and an immersive opening, preserving portfolio content."""
from pathlib import Path
from html.parser import HTMLParser
from html import escape
import re,sys
target=Path(sys.argv[1])
html=target.read_text(encoding="utf-8")
assets=target.parent/"cinematic-assets"
class Media(HTMLParser):
    def __init__(self):
        super().__init__();self.images=[];self.videos=[];self.in_video=False
    def handle_starttag(self,tag,attrs):
        d=dict(attrs);src=d.get("src","")
        if tag=="img" and src.startswith("./cinematic-assets/"):
            self.images.append((src,d.get("alt","")))
        if tag=="video": self.in_video=True
        if tag=="video" or (tag=="source" and self.in_video):
            if src.startswith("./cinematic-assets/"): self.videos.append(src)
    def handle_endtag(self,tag):
        if tag=="video":self.in_video=False
m=Media();m.feed(html)
images=list(dict.fromkeys(x[0] for x in m.images))
if not images or not m.videos:raise RuntimeError("V18 media missing")
hero=images[0]
second=next((x for x in images[1:] if x!=hero),hero)
third=next((x for x in images[2:] if x not in (hero,second)),second)
video=m.videos[0]
for path in (hero,second,third,video):
    if not (target.parent/path).is_file():raise RuntimeError("Missing local media: "+path)
opening=r"""
<div id="v18" class="v18">
 <section class="v18-hero" aria-labelledby="v18-title">
  <div class="v18-stage">
   <div class="v18-media"><img class="v18-hero-image" src="__HERO__" alt="" fetchpriority="high"><canvas class="v18-gl" aria-hidden="true"></canvas></div>
   <div class="v18-shade"></div>
   <div class="v18-top"><span>MASCHINE® OS / PORTFOLIO</span><a href="#demo">Arbeitsproben ↗</a></div>
   <div class="v18-hero-copy"><p class="v18-index">01 — DIGITAL OPERATIONS / AI &amp; AUTOMATION</p><h1 id="v18-title"><span><b>Arbeit.</b></span><span><b>Neu gedacht.</b></span></h1><p class="v18-description">Software, KI und Prozesse. Ein Systemansatz, der aus komplexen Abläufen klare Entscheidungen macht.</p><a class="v18-link" href="#v18-story">Entdecken <span aria-hidden="true">↓</span></a></div>
   <div class="v18-bottom"><span>DESIGNED FOR REAL WORK</span><span>SCROLL TO EXPLORE ↓</span></div>
  </div>
 </section>
 <section class="v18-manifesto" id="v18-story"><span class="v18-index">02 / THE IDEA</span><h2>Weniger Reibung.<br><em>Mehr Wirkung.</em></h2><p>MASCHINE OS verbindet Daten, Aufgaben und verantwortliche Entscheidungen. Für Logistik, Backoffice, E-Commerce und individuelle Softwareprojekte.</p></section>
 <section class="v18-film" aria-labelledby="v18-film-title"><div class="v18-film-stick"><div class="v18-film-frame"><video src="__VIDEO__" poster="__HERO__" muted playsinline preload="metadata" controls aria-label="MASCHINE OS Portfolio-Film"></video></div><div class="v18-film-text"><span class="v18-index">03 / IN MOTION</span><h2 id="v18-film-title">Ein System.<br>In Bewegung.</h2><p>Portfolio-Film · Scrollsequenz</p></div></div></section>
 <section class="v18-work" aria-label="Ausgewählte Anwendungsfelder">
  <div class="v18-work-title"><span class="v18-index">04 / SELECTED APPLICATIONS</span><h2>Für echte<br>Arbeit gebaut.</h2></div>
  <article class="v18-project"><figure><img src="__SECOND__" alt="" loading="lazy"></figure><div><span class="v18-index">01 / OPERATIONS</span><h3>Logistik.</h3><p>Lieferdaten, Abweichungen und Bestandsprüfungen in nachvollziehbare Prozesse überführen.</p><a href="#demo">Arbeitsproben ansehen ↗</a></div></article>
  <article class="v18-project reverse"><figure><img src="__THIRD__" alt="" loading="lazy"></figure><div><span class="v18-index">02 / INTELLIGENCE</span><h3>KI &amp; Software.</h3><p>Informationen strukturieren, Aufgaben koordinieren und Entscheidungen kontrolliert vorbereiten.</p><a href="#demo">Arbeitsproben ansehen ↗</a></div></article>
 </section>
 <section class="v18-end"><span class="v18-index">05 / THE SYSTEM</span><h2>Von der Idee<br>zur Umsetzung.</h2><a class="v18-link" href="#v18-details">Das vollständige Portfolio <span aria-hidden="true">↓</span></a></section>
</div>
"""
for key,value in {"__HERO__":hero,"__SECOND__":second,"__THIRD__":third,"__VIDEO__":video}.items():
    opening=opening.replace(key,escape(value,quote=True))
# Locate the original hero by class, keep its original contents and identifiers.
match=re.search(r'<section\b[^>]*\bclass=["\'][^"\']*\bhero\b[^"\']*["\'][^>]*>',html)
if not match:raise RuntimeError("Original hero anchor not found")
start=match.start()
end=html.find("</section>",start)
if end<0:raise RuntimeError("Original hero end missing")
old=html[start:end+len("</section>")]
old=re.sub(r"<h1(?=[\s>])","<h2",old,count=1)
old=old.replace("</h1>","</h2>",1)
html=html[:start]+opening+'<div id="v18-details"></div>'+old+html[end+len("</section>"):]
html=html.replace("</head>",'<link rel="stylesheet" href="./cinematic-assets/v18.css"><script defer src="./cinematic-assets/vendor/gsap.min.js"></script><script defer src="./cinematic-assets/vendor/ScrollTrigger.min.js"></script><script defer src="./cinematic-assets/v18.js"></script></head>',1)
target.write_text(html,encoding="utf-8")
assert html.count('id="v18-title"')==1
print("V18: new editorial opening, full-bleed media, existing portfolio preserved")
