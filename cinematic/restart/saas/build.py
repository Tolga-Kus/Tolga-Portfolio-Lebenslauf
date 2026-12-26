from pathlib import Path
import shutil,json
root=Path('public');src=Path('cinematic/restart/saas');out=root/'saas';out.mkdir(exist_ok=True)
s=(src/'index.html').read_text().replace('__CATALOG__',json.dumps(json.loads((src/'catalog.json').read_text()),ensure_ascii=False).replace('<','\\u003c'))
(out/'index.html').write_text(s)
for n in ['app.css','app.mjs','journey.mjs']:shutil.copyfile(src/n,out/n)
p=root/'index.html';s=p.read_text()
a='<div class="mos-hero-projects">';assert a in s
s=s.replace(a,a+'<a href="./saas/">Jarvis &amp; Unternehmensarbeitsplatz <span>↗</span></a>',1)
a='<section class="solid mos-practice mos-workspace-entry" id="arbeitswelt">';assert a in s
block='<section class="solid mos-practice" id="saas"><div class="wrap"><div class="sec-head"><span class="eyebrow">MASCHINE OS / SOFTWARE ERLEBEN</span><h2 class="h2">Ein Arbeitsbereich. <em>Zehn konkrete Werkzeuge.</em></h2><p class="lead">Testen Sie Arbeitsabläufe für Büro, Logistik, Vertrieb, E-Commerce und weitere Bereiche mit eigenen Beispieldaten. Lokal im Browser, ohne Zugriff auf echte Unternehmenssysteme.</p><div class="mos-section-actions"><a class="btn btn-primary" href="./saas/">Jarvis-Demo ausprobieren ↗</a><a class="btn btn-ghost" href="#kontakt">Unternehmenszugang anfragen ↗</a></div></div></div></section>'
s=s.replace(a,block+a,1)
a='<a class="side-contact"';assert a in s
s=s.replace(a,'<a href="./saas/">Jarvis / Unternehmensarbeitsplatz ↗</a>'+a,1)
p.write_text(s)
p=root/'workspace/desktop.html';s=p.read_text();s=s.replace('</body>','<script type="module">const a=document.createElement("a");a.className="wd-btn";a.href="../saas/";a.target="_top";a.textContent="Jarvis-Demo ↗";document.querySelector(".wd-quick")?.append(a);</script></body>',1);p.write_text(s)
# Mobile bug confirmed in V56: prevent the window and content from overflowing the grid cell into the taskbar.
p=root/'workspace/workdesk.css';s=p.read_text();s+='\n.desktop{grid-template-rows:minmax(0,1fr);min-height:0;overflow:hidden}.desktop>.window{min-height:0;min-width:0;max-height:100%;align-self:stretch}.window>.content{min-height:0;flex:1;overflow:auto;overscroll-behavior:contain}.task{flex:0 0 44px;min-height:44px}.wd-quick{flex:none}.desktop>.icons{min-height:0}@media(max-width:650px){.window>.content{padding-bottom:30px}}\n';p.write_text(s)
print('V57: 10 local SaaS tools, editable inputs, saved/exportable draft jobs, public entry points; desktop mobile layout fix')
