from pathlib import Path
from html import escape
from html.parser import HTMLParser
import json,re,sys
p=Path(sys.argv[1]); s=p.read_text(encoding="utf-8"); base=Path(__file__).parent
items=json.loads((base/"v20-worlds.json").read_text(encoding="utf-8"))
class Media(HTMLParser):
    def __init__(self): super().__init__(); self.id=None; self.images={}; self.videos=[]
    def handle_starttag(self,tag,attrs):
        d=dict(attrs)
        if tag=="article" and d.get("id","").startswith("universe-"): self.id=d["id"][9:]
        if tag in ("video","source") and d.get("src","").startswith("./cinematic-assets/") and d["src"].endswith((".mp4",".webm")): self.videos.append(d["src"])
        if self.id and tag=="img" and d.get("src","").startswith("./cinematic-assets/"): self.images.setdefault(self.id,d["src"])
    def handle_endtag(self,tag):
        if tag=="article": self.id=None
m=Media();m.feed(s)
assert len(m.images)==len(items), m.images.keys()
assert m.videos, "Portfolio film missing"
e=lambda x:escape(str(x),quote=True)
cards=[]
order=["control","logistik","dev","web","shop","production","automation","office","sales","social"]
for n,key in enumerate(order,1):
    item=next(x for x in items if x["id"]==key)
    cards.append(f'''<a class="studio-project studio-reveal" href="#universe-{e(key)}"><figure><img src="{e(m.images[key])}" alt="" loading="lazy" decoding="async"><span class="studio-card-no">{n:02d} / 10</span><span class="studio-card-open" aria-hidden="true">↗</span><span class="studio-media-note">VISUALISIERUNG</span></figure><div class="studio-card-title"><h3>{e(item["name"])}</h3><span>{e(item["tag"])}</span></div><p>{e(item["intro"])}</p></a>''')
opening=(base/"v25.html").read_text(encoding="utf-8").replace("__PROJECTS__","".join(cards)).replace("__STUDIO_FILM__",e(m.videos[0]))
anchor='<main id="main">'
assert s.count(anchor)==1
s=s.replace(anchor,anchor+opening,1)
# Keep original navigation and content, but use a coherent studio navigation.
old=re.search(r'<header class="nav">.*?</header>',s,re.S)
assert old
nav='<header class="nav studio-nav"><div class="studio-nav-inner"><a class="studio-brand" href="#studio-home" aria-label="MASCHINE OS Start"><span class="studio-mark" aria-hidden="true">✳</span> MASCHINE<span>OS</span></a><nav aria-label="Hauptnavigation"><a href="#studio-work">Projekte</a><a href="#studio-about">Über uns</a><a href="#studio-fluid">Lab</a><a href="#u20">Systemtour</a></nav><button class="studio-menu-toggle" type="button" aria-expanded="false" aria-controls="studio-menu">Menü <span aria-hidden="true">☰</span></button><a class="studio-contact" href="#kontakt">Kontakt ↗</a></div></header>'
s=s[:old.start()]+nav+s[old.end():]
s=s.replace('<h1 id="u20-title">','<h2 id="u20-title">',1).replace('In Bewegung.</em></h1>','In Bewegung.</em></h2>',1)
s=s.replace('</head>','<link rel="stylesheet" href="./cinematic-assets/v25.css"><script type="module" src="./cinematic-assets/v25.mjs"></script><script type="module" src="./cinematic-assets/v27.mjs"></script></head>',1)
p.write_text(s,encoding="utf-8")
assert s.count('id="studio-home"')==1 and s.count('class="studio-project studio-reveal"')==10
assert s.count('class="u20-step"')==40 and 'id="kontakt"' in s
print("V25 Studio: new first viewport, 10 project entries, original portfolio and demos retained")
