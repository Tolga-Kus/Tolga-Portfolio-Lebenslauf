from pathlib import Path
import shutil
root=Path('public');out=root/'lab';out.mkdir(exist_ok=True)
src=Path('cinematic/restart/labs')
for name in ['beatbox.html','studium.html','labs.css','beatbox.mjs']:shutil.copyfile(src/name,out/name)
p=root/'index.html';s=p.read_text()
a='<a data-mos-transition href="./workspace/" class="btn-primary magnetic" data-strength="30">'
assert a in s
# Keep existing hero buttons. Add personal project links to the lower experience navigation.
block='<section aria-label="Persönliche Projekte" style="padding:48px 6vw;background:#101b22;color:#eef6f6"><div style="font:12px monospace;color:#c8ff00">CREATIVE & LEARNING LABS</div><h2 style="font-size:clamp(26px,4vw,60px);margin:15px 0">Beatbox &amp; Softwareentwicklung.</h2><p>Eigene Bildungs-, Kreativ- und Lernprojekte – direkt aus dem virtuellen Arbeitsplatz erreichbar.</p><div style="display:flex;flex-wrap:wrap;gap:14px"><a class="btn-primary" href="./lab/beatbox.html"><span class="btn-text">BEATBOX FUTURE LAB</span><span class="btn-arrow">↗</span></a><a class="btn-primary" href="./lab/studium.html"><span class="btn-text">ENGINEERING CAMPUS</span><span class="btn-arrow">↗</span></a></div></section>'
assert '</main>' in s
p.write_text(s.replace('</main>',block+'</main>',1))
desktop=root/'workspace/desktop.html';assert 'data-lab' in desktop.read_text() or 'dataset.lab' in desktop.read_text()
print('V48: two spatial workspace portals, two desktop apps, original Beatbox and four learning routes, local rhythm demo')
