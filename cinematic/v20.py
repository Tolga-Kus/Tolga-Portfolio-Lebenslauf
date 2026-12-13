from pathlib import Path
from html.parser import HTMLParser
from html import escape
import json,sys
p=Path(sys.argv[1]); base=Path(__file__).parent
s=p.read_text(encoding="utf-8")
class Media(HTMLParser):
    def __init__(self): super().__init__(); self.images=[]; self.videos=[]; self.in_video=False
    def handle_starttag(self,tag,attrs):
        d=dict(attrs); src=d.get("src","")
        if tag=="img" and src.startswith("./cinematic-assets/"): self.images.append((src,d.get("alt","")))
        if tag=="video": self.in_video=True
        if tag=="video" or (tag=="source" and self.in_video):
            if src.startswith("./cinematic-assets/"): self.videos.append(src)
    def handle_endtag(self,tag):
        if tag=="video": self.in_video=False
m=Media();m.feed(s)
images=list(dict.fromkeys(x[0] for x in m.images))
if not images or not m.videos: raise RuntimeError("V20: existing portfolio media unavailable")
def media_for(words,i):
    for src,alt in m.images:
        if alt and any(w in alt.lower() for w in words): return src
    return images[i%len(images)]
items=json.loads((base/"v20-worlds.json").read_text(encoding="utf-8"))
e=lambda x:escape(str(x),quote=True)
nav=[]; worlds=[]
for i,item in enumerate(items):
    next_id=items[i+1]["id"] if i+1<len(items) else None
    next_link=f'<a class="u20-action" href="#universe-{e(next_id)}">Nächste Welt ↓</a>' if next_id else '<a class="u20-action" href="#mos-lab">Zur Simulation ↓</a>'
    ident=e(item["id"]); n=f"{i+1:02d}"; pic=e(media_for(item["keywords"],i))
    nav.append(f'<a href="#universe-{ident}"><span>{n}</span><strong>{e(item["name"])}</strong><i aria-hidden="true">↗</i></a>')
    steps="".join(f'<div class="u20-step" data-step="{j}"><span class="u20-mono">{j+1:02d} / {e(step[0])}</span><h3>{e(step[1])}</h3><p>{e(step[2])}</p></div>' for j,step in enumerate(item["steps"]))
    worlds.append(f'''<article class="u20-world" id="universe-{ident}" data-world="{ident}" aria-labelledby="u20-title-{ident}">
    <div class="u20-world-stage"><img src="{pic}" alt="" loading="lazy"><div class="u20-world-shade"></div>
    <div class="u20-world-head"><span class="u20-mono">MASCHINE OS / WORLD {n}</span><a href="#u20-index">Alle Welten ↗</a></div>
    <div class="u20-world-visual"><div class="u20-crystal" aria-hidden="true"></div><div class="u20-work-screen"><div class="u20-windowbar"><span>● ● ●</span><span>{e(item["name"])} / ARBEITSPROBE</span></div><div class="u20-screen-body"><div class="u20-screen-label">PROZESS / BEISPIEL</div><strong>{e(item["steps"][0][1])}</strong><p>{e(item["steps"][0][2])}</p><div class="u20-screen-flow" aria-hidden="true"><i></i><i></i><i></i><i></i></div></div></div></div>
    <div class="u20-world-bottom"><span class="u20-mono">SCROLL / {n}</span><div class="u20-world-meter"><i></i></div><span class="u20-counter">01 / 04</span></div></div>
    <div class="u20-world-copy"><header><span class="u20-mono">{n} / {e(item["tag"])}</span><h2 id="u20-title-{ident}">{e(item["name"])}</h2><p>{e(item["intro"])}</p><small>{e(item["proof"])}</small></header>{steps}<footer><h3>Dein Unternehmensnutzen.</h3><p>{e(item["benefit"])}</p><a class="u20-action" href="{e(item["link"])}">Arbeitsprobe öffnen ↗</a>{next_link}</footer></div></article>''')
opening=(base/"v20.html").read_text(encoding="utf-8").replace("__POSTER__",e(images[0])).replace("__VIDEO__",e(m.videos[0])).replace("__NAV__","".join(nav)).replace("__WORLDS__","".join(worlds))
anchor='<section class="v18-hero"'
if s.count(anchor)!=1 or s.count("</head>")!=1: raise RuntimeError("V20 anchors changed")
s=s.replace(anchor,opening+anchor,1)
# Original content remains in document; legacy first heading becomes a subsection.
s=s.replace('<h1 id="v18-title">','<h2 id="v18-title">',1).replace('<span><b>Neu gedacht.</b></span></h1>','<span><b>Neu gedacht.</b></span></h2>',1)
s=s.replace("</head>",'<link rel="stylesheet" href="./cinematic-assets/v20.css"><script type="module" src="./cinematic-assets/v20.mjs"></script></head>',1)
p.write_text(s,encoding="utf-8")
assert s.count('id="u20"')==1
assert s.count('class="u20-world"')==10
assert s.count('class="u20-step"')==40
print("V20: 10 selectable worlds, 40 scroll chapters, laptop media transition; legacy portfolio retained")
