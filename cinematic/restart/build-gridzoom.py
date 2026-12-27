from pathlib import Path
from html.parser import HTMLParser
from html import escape
import json,re,shutil
root=Path('public');out=root/'gallery';out.mkdir(exist_ok=True)
source=Path('cinematic/restart/gridzoom')
items=json.loads(Path('cinematic/v20-worlds.json').read_text())
class Images(HTMLParser):
    def __init__(self):super().__init__();self.images={}
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='section' and a.get('data-project') and a.get('data-image'):
            self.images[a['data-project']]=a['data-image']
parser=Images();parser.feed((root/'frozen.html').read_text())
assert len(parser.images)==len(items)==10
pics=[]
for p in items:
    pic=parser.images[p['id']]
    assert pic.startswith('./cinematic-assets/') and (root/pic).is_file()
    pics.append('../'+pic[2:])
s=(source/'index.html').read_text()
s=s.replace('lang="en"','lang="de"').replace('<title>Grid Zoom | Codrops</title>','<title>MASCHINE OS | Projektgalerie</title>')
s=re.sub(r'<script[^>]+src="(?:https?:)?//[^"]+"[^>]*>\s*</script>','',s)
s=re.sub(r'<link[^>]+href="https://use\.typekit\.net/[^"]+"[^>]*>','',s)
s=s.replace('href="favicon.a64e97b2.ico"','href="../workspace/maschine.svg"')
s=s.replace('Grid Zoom Effect','MASCHINE OS / PROJECTS').replace('href="" class="oh"><span class="oh__inner">Article','href="../workspace/" class="oh"><span class="oh__inner">Arbeitsplatz').replace('https://tympanus.net/Development/ParanoiaSlideshow/','../portfolio.html').replace('Previous demo','Portfolio').replace('https://twitter.com/codrops','LICENSE.txt').replace('@codrops','Codrops / MIT')
# Keep original layout, image movement and GSAP bundles. All photo assets are ours.
neighbors={}
for i,(a,b) in enumerate([(11,12),(13,14),(15,16),(17,18),(19,20),(21,22),(29,30),(23,24),(25,26),(27,28)]):
    neighbors[a]=(i-1)%10;neighbors[b]=(i+1)%10
def image(m):
    n=int(m.group(1));return 'url('+pics[n-1 if n<=10 else neighbors[n]]+')'
s=re.sub(r'url\((\d+)\.[a-f0-9]+\.jpg\)',image,s)
for i,p in enumerate(items,1):
    pat=rf'(<div class="content__item" id="item-{i}">.*?<h2 class="content__item-heading oh"><span class="oh__inner">)(.*?)(</span></h2>\s*<p class="content__item-text">)(.*?)(</p>\s*)<a class="content__item-link oh"><span class="oh__inner">View more</span></a>'
    def sub(m):
        return m[1]+escape(p['name'])+m[3]+escape(p['intro']+' '+p['benefit'])+m[5]+f'<a class="content__item-link oh" href="../portfolio.html#universe-{escape(p["id"])}"><span class="oh__inner">Projekt öffnen ↗</span></a>'
    s,n=re.subn(pat,sub,s,count=1,flags=re.S);assert n==1, i
# Add keyboard support without changing the original click/zoom implementation.
s=s.replace('<button class="back">','<button class="back" aria-label="Zurück zur Projektübersicht">')
s=s.replace('</body>','<script>document.querySelectorAll(".grid--large .grid__cell-img").forEach((el,i)=>{el.tabIndex=0;el.setAttribute("role","button");el.setAttribute("aria-label",document.querySelector("#item-"+(i+1)+" h2").textContent);el.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();el.click()}})});</script></body>')
assert s.count('href="../portfolio.html#universe-')==10
assert not re.search(r'url\(\d+\.[a-f0-9]+\.jpg\)',s)
(out/'index.html').write_text(s)
for name in ['index.01b4f97a.css','index.e9a2d1b4.js','index.b5e7c14d.js']:
    shutil.copyfile(source/name,out/name)
shutil.copyfile(source/'LICENSE',out/'LICENSE.txt')
print('SOURCE-FIRST GRIDZOOM: unmodified Codrops compiled animation bundles, ten own projects, original photos removed')
