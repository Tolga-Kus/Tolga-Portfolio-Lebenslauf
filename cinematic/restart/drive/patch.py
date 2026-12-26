from pathlib import Path
from html.parser import HTMLParser
import sys,re,json,shutil,wave,struct,math
src=Path(sys.argv[1]);repo=Path(sys.argv[2]);pub=repo/'public'
def edit(path,fn):
    p=src/path;s=p.read_text();p.write_text(fn(s))
def replace(s,a,b):
    if s.count(a)!=1:raise RuntimeError('Missing/ambiguous source anchor: '+a[:90])
    return s.replace(a,b)
class Media(HTMLParser):
    def __init__(self):super().__init__();self.images={}
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='section' and a.get('data-project') and a.get('data-image'):
            self.images[a['data-project']]=a['data-image']
m=Media();m.feed((pub/'frozen.html').read_text())
items=json.loads((repo/'cinematic/v20-worlds.json').read_text())
assert len(m.images)==len(items)==10
data=[]
for p in items:
    pic=m.images[p['id']];assert pic.startswith('./cinematic-assets/') and (pub/pic).is_file()
    data.append(dict(id=p['id'],name=p['name'],tag=p['tag'],intro=p['intro'],benefit=p['benefit'],image='../'+pic[2:],steps=p['steps']))
datafile=src/'src/mos-projects.js'
datafile.write_text('export default '+json.dumps(data,ensure_ascii=False)+';\n')
project='src/javascript/World/Sections/ProjectsSection.js'
def projects(s):
    s=replace(s,"import gsap from 'gsap'","import gsap from 'gsap'\nimport mosProjects from '../../../mos-projects.js'")
    a=s.index('    setList()\n');b=s.index('    setZone()\n',a)
    # Use original board structures, camera zones, collision geometry and floor layout.
    return s[:a]+'''    setList()
    {
        this.list = mosProjects.map((p,i) => {
            const canvas = document.createElement('canvas')
            canvas.width = 1024
            canvas.height = 512
            const ctx = canvas.getContext('2d')
            ctx.fillStyle = '#000'
            ctx.fillRect(0,0,1024,512)
            ctx.fillStyle = '#fff'
            ctx.font = 'bold 42px sans-serif'
            ctx.fillText('MASCHINE OS / '+String(i+1).padStart(2,'0'),46,90)
            ctx.font = 'bold 64px sans-serif'
            ctx.fillText(p.name,46,195,932)
            ctx.font = '30px sans-serif'
            ctx.fillText(p.tag.toUpperCase(),46,265,932)
            ctx.font = '26px sans-serif'
            ctx.fillText('PROJEKT ÖFFNEN',46,444,932)
            const texture = new THREE.CanvasTexture(canvas)
            return {
                name: p.name,
                imageSources: [p.image],
                floorTexture: texture,
                link: {href: '../portfolio.html#universe-'+p.id, x: -4.8, y: -3, halfExtents: {x: 3.2,y: 1.5}},
                distinctions: []
            }
        })
    }

'''+s[b:]
edit(project,projects)
# Remove third-party personal identity and awards, not the original geometry engine.
edit('src/javascript/World/Sections/IntroSection.js',lambda s:replace(s,'        this.setTitles()\n',''))
def world(s):
    a=s.index('        // Information\n        this.sections.information =');b=s.index('        // Playground',a)
    s=s[:a]+s[b:]
    s=replace(s,'        this.setEasterEggs()\n','')
    s=replace(s,'                this.startingScreen.area.activate()','                this.startingScreen.area.activate()\n                document.documentElement.dataset.driveReady = "true"')
    s=replace(s,"        this.startingScreen.area.on('interact', () =>\n        {","        this.startingScreen.area.on('interact', () =>\n        {\n            if(this.physics) return")
    s=replace(s,'            this.start()\n','            this.start()\n            document.documentElement.dataset.driveStarted = "true"\n')
    return s
edit('src/javascript/World/index.js',world)
edit('src/javascript/Application.js',lambda s:replace(replace(s,'        this.setThreejsJourney()\n',''),'        this.setTitle()\n',''))
def resources(s):
    return '\n'.join(l for l in s.split('\n') if not re.search(r"source: './models/(?:information/|projects/(?!board/)|intro/(?:b|r|u|n|o|s|i|m|creative|dev)/)",l))
edit('src/javascript/Resources.js',resources)
for folder in ['static/social','static/favicon','static/models/information','static/sounds']:
    p=src/folder
    if p.exists():shutil.rmtree(p)
p=src/'static/models/projects'
for child in p.iterdir():
    if child.name!='board':
        if child.is_dir():shutil.rmtree(child)
        else:child.unlink()
# Replace original audio assets with original synthesized sounds; do not redistribute music or samples.
p=src/'static/sounds';p.mkdir()
for name,seconds in [('engine',1.0),('click',.12)]:
    rate=22050;n=int(rate*seconds)
    with wave.open(str(p/(name+'.wav')),'wb') as f:
        f.setnchannels(1);f.setsampwidth(2);f.setframerate(rate)
        f.writeframes(b''.join(struct.pack('<h',int(32767*(.018*math.sin(2*math.pi*88*i/rate)+.007*math.sin(2*math.pi*176*i/rate) if name=='engine' else .035*math.sin(2*math.pi*260*i/rate)*math.exp(-i/rate*65)))) for i in range(n)))
edit('src/javascript/World/Sounds.js',lambda s:re.sub(r"\./sounds/[^']+\.mp3",lambda m:'./sounds/engine.wav' if '/engines/' in m[0] else './sounds/click.wav',s).replace("this.muted = typeof this.debug !== 'undefined'","this.muted = true"))
# Vite must resolve generated JS, assets and worker paths below /drive/.
edit('vite.config.js',lambda s:replace(s,"    root: 'src/',","    base: './',\n    root: 'src/',"))
(src/'src/index.html').write_text((repo/'cinematic/restart/drive/index.html').read_text())
shutil.copyfile(repo/'cinematic/restart/drive/hud.js',src/'src/mos-hud.js')
print('Original Bruno Simon 2019 engine adapted: vehicle physics, original models, ten local project stations, no original client claims or audio')
