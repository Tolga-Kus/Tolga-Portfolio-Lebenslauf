from pathlib import Path
from html.parser import HTMLParser
from html import escape
import json,shutil,re
root=Path('public');out=root/'showcase';out.mkdir(exist_ok=True)
src=Path('cinematic/restart/showcase')
class Media(HTMLParser):
    def __init__(self):super().__init__();self.images={};self.video=None
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='section' and a.get('data-project') and a.get('data-image'):self.images[a['data-project']]=a['data-image']
        if tag=='video' and 'u20-texture-video' in a.get('class',''):self.video=a.get('src')
m=Media();m.feed((root/'frozen.html').read_text());m.feed((root/'portfolio.html').read_text())
items=json.loads(Path('cinematic/v20-worlds.json').read_text())
assert len(m.images)==len(items)==10
if not m.video:
    match=re.search(r'<video[^>]*src="(\./cinematic-assets/[^"]+)"',(root/'portfolio.html').read_text())
    assert match
    m.video=match[1]
assert (root/m.video).is_file()
def rel(p):
    assert p.startswith('./cinematic-assets/') and (root/p).is_file()
    return '../'+escape(p[2:],quote=True)
images=[];chapters=[]
for i,p in enumerate(items):
    images.append(f'<img class="{"active" if i==0 else ""}" src="{rel(m.images[p["id"]])}" alt="{escape(p["name"])}" loading="{"eager" if i==0 else "lazy"}">')
    chapters.append(f'<article data-project="{escape(p["id"])}"><span class="eyebrow">{i+1:02d} / 10 — {escape(p["tag"])}</span><h2>{escape(p["name"])}</h2><p>{escape(p["intro"])}</p><p class="benefit">{escape(p["benefit"])}</p><a class="button secondary" data-mos-transition href="../portfolio.html#universe-{escape(p["id"])}">ARBEITSPROBE ÖFFNEN ↗</a></article>')
html=(src/'index.html').read_text().replace('__VIDEO__',rel(m.video)).replace('__POSTER__',rel(m.images[items[0]['id']])).replace('__IMAGES__',''.join(images)).replace('__CHAPTERS__',''.join(chapters))
(out/'index.html').write_text(html)
for name in ['showcase.css','showcase.mjs','LICENSE.txt']:shutil.copyfile(src/name,out/name)
home=root/'index.html';s=home.read_text()
a='<a data-mos-transition href="./drive/" class="btn-primary magnetic" data-strength="30">'
assert a in s
s=s.replace(a,'<a data-mos-transition href="./showcase/" class="btn-primary magnetic" data-strength="30"><span class="btn-text">SYSTEM-FILM</span><span class="btn-arrow">↗</span></a>'+a,1)
home.write_text(s)
print('V44: existing portfolio video and ten own project visuals linked to pinned mask reveal and scroll-synced product showcase')
