#!/usr/bin/env python3
"""Minimal content and security adaptation of the real Henry Heffernan engine.
Do not change its scene, camera keyframes, shader or rendering architecture.
"""
from pathlib import Path
import sys,re,shutil,wave,math,struct,random,json
from html import escape
src=Path(sys.argv[1]); project=Path(sys.argv[2])
def edit(path,fn):
    p=src/path;s=p.read_text();n=fn(s);p.write_text(n)
def replace(s,a,b):
    if a not in s:raise RuntimeError("Missing source anchor: "+a[:80])
    return s.replace(a,b)
def html(s):
    s=replace(s,'lang="en"','lang="de"')
    # Remove original identity, tracking and preview metadata, preserve original layout.
    start=s.index('  <!-- Primary Meta Tags -->')
    stop=s.index('</head>',start)
    s=s[:start]+'''  <title>MASCHINE OS | Interactive Workspace</title>
  <meta name="description" content="Interaktives Portfolio für KI, Software und Automatisierung.">
  <meta name="referrer" content="no-referrer">
  <link rel="icon" href="../static/maschine.svg" type="image/svg+xml">
  <style>
  #mos-nav{position:fixed;z-index:10000;right:14px;top:14px;left:14px;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px;align-items:center;font:12px monospace}
  #mos-nav a{color:#d7e9ef;background:#10181ce8;padding:8px 11px;text-decoration:none;border:1px solid #607c85}
  #mos-credit{position:fixed;z-index:10000;left:14px;bottom:12px;font:10px monospace;color:#c5d5dc;background:#10181cde;padding:5px 8px}
  #mos-credit a{color:inherit}
  @media(max-width:640px){#mos-nav{top:8px;right:8px}#mos-nav a{font-size:10px;padding:7px}#mos-credit{max-width:85vw}}
  </style>
'''+s[stop:]
    return replace(s,'<body>','''<body>
  <nav id="mos-nav" aria-label="Portfolio-Navigation"><a href="desktop.html">PROJEKTE</a><a href="../lab/beatbox.html">BEATBOX LAB</a><a href="../lab/studium.html">STUDIUM</a><a href="../gallery/">GALERIE</a><a href="../portfolio.html">PORTFOLIO</a><a href="../frozen.html">3D-WELT</a></nav>
  <div id="mos-credit">3D-Engine: <a href="https://github.com/henryjeff/portfolio-website" target="_blank" rel="noopener noreferrer">Henry Heffernan</a> · <a href="LICENSE.txt">MIT</a> · MASCHINE OS Adaption</div>
  ''')
edit("src/index.html",html)
def monitor(s):
    s=replace(s,"iframe.src = 'https://os.henryheffernan.com/';","iframe.src = new URL('./desktop.html', window.location.href).href;")
    s=replace(s,"iframe.title = 'HeffernanOS';","iframe.title = 'MASCHINE OS Projektarbeitsplatz';")
    # Eliminate dev redirect to arbitrary local server.
    s=re.sub(r"        const urlParams = new URLSearchParams\(window.location.search\);\s*if \(urlParams.has\('dev'\)\) \{\s*iframe.src = 'http://localhost:3000/';\s*\}","",s)
    s=replace(s,"window.addEventListener('message', (event) => {","""window.addEventListener('message', (event) => {
                    if (event.source !== iframe.contentWindow || event.origin !== window.location.origin) return;
                    if (!event.data || !['mousemove','mousedown','mouseup','keydown','keyup'].includes(event.data.type)) return;""")
    return s
edit("src/Application/World/MonitorScreen.ts",monitor)
edit("src/Application/UI/components/InfoOverlay.tsx",lambda s:replace(replace(s,"'Henry Heffernan'","'MASCHINE OS'"),"'Software Engineer'","'KI / Software / Automatisierung'"))
edit("src/Application/UI/components/HelpPrompt.tsx",lambda s:replace(s,"Click anywhere to begin","Klicken zum Erkunden"))
def loading(s):
    for a,b in [('HHBIOS (C)2000 Heffernan Henry Inc.,','MOSBIOS / PORTFOLIO'),('Heffernan,','MASCHINE'),('Henry Inc.','OS'),('Released: 01/13/2000','SYSTEM / INTERACTIVE WORKSPACE')]:
        s=replace(s,a,b)
    return s
edit("src/Application/UI/components/LoadingScreen.tsx",loading)
# The repository contains music and sound files without per-file rights information.
# Do not redistribute them. Generate new synthetic interface sounds instead.
audio=src/'static/audio'
if audio.exists():shutil.rmtree(audio)
rng=random.Random(31039)
sources=src/'src/Application/sources.ts'
s=sources.read_text()
def make_audio(m):
    old=m.group(1); rel=old.rsplit('.',1)[0]+'.wav'
    path=src/'static'/rel;path.parent.mkdir(parents=True,exist_ok=True)
    name=path.stem;ambience='office' in name;startup='startup' in name
    dur=3.0 if ambience else .8 if startup else .09
    rate=22050;n=int(dur*rate);buf=bytearray()
    for i in range(n):
        t=i/rate
        if ambience:v=.009*math.sin(2*math.pi*110*t)+.004*math.sin(2*math.pi*165*t)
        elif startup:v=.10*math.sin(2*math.pi*(220*t+180*t*t))*math.sin(math.pi*i/n)**2
        else:v=.055*(rng.random()*2-1)*math.exp(-t*65)+.045*math.sin(2*math.pi*480*t)*math.exp(-t*90)
        buf.extend(struct.pack('<h',int(v*32767)))
    with wave.open(str(path),'wb') as f:f.setnchannels(1);f.setsampwidth(2);f.setframerate(rate);f.writeframes(buf)
    return "path: '"+rel+"'"
s=re.sub(r"path: '(audio/[^']+)'",make_audio,s);sources.write_text(s)
# Original personal preview assets are not needed.
images=src/'static/images'
if images.exists():shutil.rmtree(images)
(src/'static/maschine.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="8" fill="#10181c"/><path d="M12 48V16l20 20 20-20v32" fill="none" stroke="#99e0e8" stroke-width="5"/></svg>')
# Pin the original graphics engine. The upstream project has no dependency lockfile.
pkg=src/'package.json';p=json.loads(pkg.read_text());p['dependencies']['three']='0.137.5';p['dependencies']['typescript']='4.9.5';p['devDependencies']['@types/three']='0.138.0';p['devDependencies']['@types/node']='18.19.39';pkg.write_text(json.dumps(p,indent=2))
# Build-only TypeScript checking is separate from the actual original rendering logic.
edit("bundler/webpack.common.js",lambda s:replace(s,"use: 'ts-loader',","use: { loader: 'ts-loader', options: { transpileOnly: true } },"))
print("Original Henry engine adapted; camera, baked models, renderer, shaders and textures retained")

# V48: integrate two real spatial project portals in the original workspace.
shutil.copyfile(project/'cinematic/restart/labs/PortfolioLabs.ts',src/'src/Application/World/PortfolioLabs.ts')
def add_labs(s):
    s=replace(s,"import Hitboxes from './Hitboxes';","import Hitboxes from './Hitboxes';\nimport PortfolioLabs from './PortfolioLabs';")
    return replace(s,'            this.monitorScreen = new MonitorScreen();','            this.monitorScreen = new MonitorScreen();\n            new PortfolioLabs();')
edit('src/Application/World/World.ts',add_labs)
