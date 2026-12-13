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
 chapters.append(f'''<section class="chapter project" id="world-{e(key)}" data-chapter="{i}" data-image="{e(pic)}" aria-labelledby="world-title-{i}"><div class="chapter-copy"><span class="code">{i:02d} / 10 — {e(item["tag"])}</span><h2 id="world-title-{i}">{e(item["name"])}</h2><p>{e(item["intro"])}</p><p class="benefit">{e(item["benefit"])}</p><a class="action" href="./portfolio.html#universe-{e(key)}">Projektwelt öffnen <span>↗</span></a></div><img class="static-project" src="{e(pic)}" alt="Projektvisualisierung" loading="lazy"></section>''')
 nav.append(f'<a href="#world-{e(key)}" data-stop="{i}"><span>{i:02d}</span> {e(item["name"])}</a>')
(root/"studio.html").write_text(studio)
# V30 navigation uses relative root anchors; preserve its internal routes on studio.html.
template=(base/"v31.html").read_text()
html=template.replace("__CHAPTERS__","".join(chapters)).replace("__NAV__","".join(nav))
p.write_text(html)
assert html.count('class="chapter project"')==10 and html.count('data-stop=')==12
assert "__CHAPTERS__" not in html and 'id="ice-world"' in html
assert 'id="u21-explore"' in legacy and legacy.count('class="u20-step"')==40
print("V31: continuous frozen world homepage, 10 project stations, studio and full portfolio preserved")
