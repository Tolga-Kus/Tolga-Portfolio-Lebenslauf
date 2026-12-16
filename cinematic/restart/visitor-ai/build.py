from pathlib import Path
import shutil, os
root=Path('public')
src=Path('cinematic/restart/visitor-ai')
out=root/'visitor-ai'
out.mkdir(exist_ok=True)
for name in ['chat.mjs','worker.mjs','advisor.mjs','advisor-data.json','cloud.mjs','knowledge.mjs','knowledge-data.json','voice.mjs','documents.mjs','vision.mjs','memory.mjs','agents.mjs','workspace.mjs','site-command.mjs','direct-tools.mjs','direct-website.mjs','direct-crm.mjs','direct-automation.mjs','workspace.css','README.md']:
    shutil.copyfile(src/name,out/name)
targets=[root/'index.html']
for folder in ['saas','business','functions','lab','showcase']:
    targets.extend((root/folder).glob('*.html'))
targets.append(root/'workspace'/'index.html')
count=0
for page in targets:
    if not page.is_file(): continue
    s=page.read_text()
    if '</body>' not in s or 'data-mos-visitor-ai' in s: continue
    url=os.path.relpath(out/'chat.mjs',page.parent)
    page.write_text(s.replace('</body>',f'<script type="module" data-mos-visitor-ai src="{url}"></script></body>',1))
    count+=1
assert count>=2, 'Missing visitor assistant entry points'
print(f'V71: public visitor AI on {count} pages')

# Central workspace reuses the same assistant, not a second implementation.
jarvis=root/'jarvis'
jarvis.mkdir(exist_ok=True)
shutil.copyfile(src/'workspace.html',jarvis/'index.html')
p=root/'index.html';s=p.read_text()
a='<div class="mos-hero-projects">';assert a in s
s=s.replace(a,a+'<a href="./jarvis/">JARVIS KI öffnen <span>↗</span></a>',1)
a='<section class="solid mos-practice" id="saas">';assert a in s
s=s.replace(a,'<section class="solid mos-practice" id="jarvis-ai"><div class="wrap"><div class="sec-head"><span class="eyebrow">MASCHINE OS / JARVIS AI</span><h2 class="h2">Fragen. Wissen. <em>Arbeiten.</em></h2><p class="lead">Ein KI-Arbeitsplatz für Gespräche, Dokumente, Bilder, Unternehmensberatung und lokale Aufträge. Öffentliche Wissenssuche und lokale Werkzeuge sind ohne Modellstart nutzbar.</p><div class="mos-section-actions"><a class="btn btn-primary" href="./jarvis/">JARVIS öffnen ↗</a><a class="btn btn-ghost" href="./jarvis/?mode=knowledge">Leistungen durchsuchen ↗</a></div></div></div></section>'+a,1)
a='<a class="side-contact"';assert a in s
s=s.replace(a,'<a href="./jarvis/">JARVIS KI-Arbeitsplatz ↗</a>'+a,1)
p.write_text(s)
p=root/'saas'/'index.html';s=p.read_text()
s=s.replace('</body>','<a class="jarvis-workspace-link" href="../jarvis/">JARVIS KI-Arbeitsplatz öffnen ↗</a><style>.jarvis-workspace-link{display:block;padding:18px;text-align:center;color:inherit}</style></body>',1);p.write_text(s)
p=root/'workspace'/'desktop.html';s=p.read_text()
s=s.replace('</body>','<script type="module">const a=document.createElement("a");a.className="wd-btn";a.href="../jarvis/";a.target="_top";a.textContent="JARVIS KI ↗";document.querySelector(".wd-quick")?.append(a);</script></body>',1);p.write_text(s)
print('V70: unified full-page Jarvis workspace and direct entry points')
