from pathlib import Path
import shutil,re
root=Path('public');src=Path('cinematic/restart/workdesk');out=root/'workspace'
p=out/'desktop.html';s=p.read_text()
# Keyboard input belongs to the actual desktop, not the camera controls.
s=s.replace("document.addEventListener(type,e=>parent.postMessage({type,clientX:e.clientX||0,clientY:e.clientY||0,key:e.key||''},location.origin),{passive:true})","document.addEventListener(type,e=>{if((type==='keydown'||type==='keyup')&&(e.target instanceof Element)&&e.target.closest('input,textarea,select,button,[contenteditable]'))return;parent.postMessage({type,clientX:e.clientX||0,clientY:e.clientY||0,key:e.key||''},location.origin)},{passive:true})")
s=s.replace('</head>','<link rel="stylesheet" href="./workdesk.css"></head>',1).replace('</body>','<script type="module" src="./workdesk.mjs"></script></body>',1)
p.write_text(s)
for n in ['workdesk.css','workdesk.mjs']:shutil.copyfile(src/n,out/n)
# Visible entry points are a concise secondary strip after the main services, not another home dashboard.
p=root/'index.html';s=p.read_text()
block='<section class="solid mos-practice" id="arbeitswelt"><div class="wrap"><div class="sec-head"><span class="eyebrow">Mehr erfahren / interaktive Projekte</span><h2 class="h2">Eine Software. <em>Ein Arbeitsplatz.</em></h2><p class="lead">Entdecken Sie den virtuellen Computer mit persönlichen Ordnern, Aufgaben, Projektanfragen und Lernanwendungen.</p></div><div class="mos-section-actions"><a class="btn btn-primary" href="./workspace/">3D-Arbeitsplatz betreten ↗</a><a class="btn btn-ghost" href="./workspace/desktop.html">Computer direkt öffnen ↗</a><a class="btn btn-ghost" href="./lab/studium.html">Studium &amp; Lernwebseiten ↗</a></div></div></section>'
assert '<section class="cta" id="kontakt"' in s
s=s.replace('<section class="cta" id="kontakt"',block+'<section class="cta" id="kontakt"',1);p.write_text(s)
p=out/'index.html';s=p.read_text().replace('>PROJEKTE</a>','>COMPUTER ÖFFNEN</a>').replace('<a href="../frozen.html">3D-WELT</a>','');p.write_text(s)
print('V55: local desktop folders, text files, email/request drafts, tasks, playable arcade, app launcher; visible workspace and study entry points')
