from pathlib import Path
from html.parser import HTMLParser
from html import escape
import json,re
root=Path("public"); p=root/"index.html"; old=p.read_text(); base=Path(__file__).parent
class Media(HTMLParser):
 def __init__(self): super().__init__(); self.key=None; self.images={}; self.video=None
 def handle_starttag(self,tag,attrs):
  d=dict(attrs); src=d.get("src","")
  if tag=="article" and d.get("id","").startswith("universe-"): self.key=d["id"][9:]
  if self.key and tag=="img" and src.startswith("./cinematic-assets/"): self.images.setdefault(self.key,src)
  if tag in ("video","source") and src.startswith("./cinematic-assets/") and src.endswith((".mp4",".webm")) and not self.video:self.video=src
 def handle_endtag(self,tag):
  if tag=="article":self.key=None
m=Media();m.feed(old)
items=json.loads((base/"v20-worlds.json").read_text())
assert len(m.images)==10 and m.video
e=lambda s:escape(str(s),quote=True)
cards=[]
for i,item in enumerate(items):
 key=item["id"]; src=m.images[key]
 cards.append(f'''<article class="project"><a class="project-link" href="./portfolio.html#universe-{e(key)}"><figure class="gpu-image"><img src="{e(src)}" alt="" loading="lazy" decoding="async"></figure><div class="project-meta"><div><p>{e(item["tag"])} / {i+1:02d}</p><h3>{e(item["name"])}</h3></div><span aria-hidden="true">↗</span></div><p class="project-description">{e(item["intro"])}</p></a></article>''')
# Keep the entire earlier portfolio and every existing simulation at a stable URL.
(root/"portfolio.html").write_text(old,encoding="utf-8")
template=(base/"v28.html").read_text(encoding="utf-8")
html=template.replace("__PROJECTS__","".join(cards)).replace("__VIDEO__",e(m.video))
assert "__PROJECTS__" not in html and "__VIDEO__" not in html
p.write_text(html,encoding="utf-8")
assert html.count('class="project-link"')==10 and html.count('id="mos-canvas"')==1
assert '<script type="module" src="./cinematic-assets/v28.mjs">' in html
print("V28: replaced root frontend, 10 project links, full portfolio archived at portfolio.html")
