from pathlib import Path
from html.parser import HTMLParser
from html import escape
import json
root=Path("public"); p=root/"index.html"; studio=p.read_text(); base=Path(__file__).parent
legacy=(root/"portfolio.html").read_text()
class Media(HTMLParser):
 def __init__(self):super().__init__();self.key=None;self.images={}
 def handle_starttag(self,tag,attrs):
  d=dict(attrs);src=d.get("src","")
  if tag=="article" and d.get("id","").startswith("universe-"):self.key=d["id"][9:]
  if self.key and tag=="img" and src.startswith("./cinematic-assets/"):self.images.setdefault(self.key,src)
 def handle_endtag(self,tag):
  if tag=="article":self.key=None
m=Media();m.feed(legacy)
items=json.loads((base/"v20-worlds.json").read_text())
assert len(m.images)==len(items)==10
e=lambda s:escape(str(s),quote=True)
chapters=[];nav=[]

for i,item in enumerate(items,1):
 key=item["id"];pic=m.images[key]; assert (root/pic).is_file()
 steps=item["steps"]; assert len(steps)==4
 buttons="".join(f'<button type="button" data-demo-step="{k}" aria-pressed="{str(k==0).lower()}" aria-label="{e(step[0])}">{k+1:02d}</button>' for k,step in enumerate(steps))
 panels="".join(f'<div data-demo-panel="{k}"{" hidden" if k else ""}><strong>{e(step[0])} — {e(step[1])}</strong><p>{e(step[2])}</p></div>' for k,step in enumerate(steps))
 demo=f'<div class="project-demo"><span class="demo-label">INTERAKTIVE SIMULATION / 04 SCHRITTE</span><div class="demo-controls" role="group" aria-label="Simulationsschritt">{buttons}</div><div class="demo-panels" aria-live="polite">{panels}</div></div>'
 chapters.append(f'''<section class="chapter project" id="world-{e(key)}" data-chapter="{i}" data-project="{e(key)}" data-image="{e(pic)}" aria-labelledby="world-title-{i}"><div class="chapter-copy"><span class="code">{i:02d} / 10 — {e(item["tag"])}</span><h2 id="world-title-{i}">{e(item["name"])}</h2><p>{e(item["intro"])}</p><p class="benefit">{e(item["benefit"])}</p>{demo}<a class="action" href="./portfolio.html#universe-{e(key)}">Projektwelt öffnen <span>↗</span></a></div><img class="static-project" src="{e(pic)}" alt="Projektvisualisierung" loading="lazy"></section>''')
 nav.append(f'<a href="#world-{e(key)}" data-stop="{i}"><span>{i:02d}</span> {e(item["name"])}</a>')
(root/"studio.html").write_text(studio)
# V30 navigation uses relative root anchors; preserve its internal routes on studio.html.
template=(base/"v31.html").read_text()
html=template.replace("__CHAPTERS__","".join(chapters)).replace("__NAV__","".join(nav))
p.write_text(html)
assert html.count('class="chapter project"')==10 and html.count('data-stop=')==12
assert html.count('data-demo-step=')==40 and html.count('data-demo-panel=')==40
assert "__CHAPTERS__" not in html and 'id="ice-world"' in html
assert 'id="u21-explore"' in legacy and legacy.count('class="u20-step"')==40
print("V31: continuous frozen world homepage, 10 project stations, studio and full portfolio preserved")
