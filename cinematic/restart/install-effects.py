from pathlib import Path
import re,shutil
root=Path('public');out=root/'cinematic-assets/tsrow';src=Path('cinematic/restart/effects')
for f in src.iterdir():shutil.copyfile(f,out/f.name)
app=out/'app.js';j=app.read_text();anchor='function animatePageTransition(targetId, callback) {'
assert j.count(anchor)==1
j=j.replace(anchor,anchor+'\n    if(window.mosPixelTransition){window.mosPixelTransition(callback||(()=>{}));return;}')
app.write_text(j)
home=root/'index.html';s=home.read_text()
s=s.replace('</head>','<link rel="stylesheet" href="./cinematic-assets/tsrow/effects.css"></head>',1)
s=s.replace('</body>','<script type="module" src="./cinematic-assets/tsrow/pixel-nav.mjs"></script><script type="module" src="./cinematic-assets/tsrow/lusion-gallery.mjs"></script></body>',1)
# Keep all routes, anchor links and project modals working.
s=re.sub(r'<a(?=[^>]*href="\./(?:workspace/|gallery/|frozen\.html|portfolio\.html)(?:[^"]*)")', '<a data-mos-transition',s)
home.write_text(s)
# Receive transition on the gallery and workspace; GSAP is loaded locally, original engines untouched.
for folder in ['gallery','workspace']:
    p=root/folder/'index.html';h=p.read_text()
    h=h.replace('</head>','<link rel="stylesheet" href="../cinematic-assets/tsrow/effects.css"></head>',1)
    h=h.replace('</body>','<script src="../cinematic-assets/tsrow/gsap.min.js"></script><script type="module" src="../cinematic-assets/tsrow/pixel-nav.mjs"></script></body>',1)
    p.write_text(h)
assert 'pixel-nav.mjs' in s and 'lusion-gallery.mjs' in s
print('V42: original Codrops pixel overlay integrated into real navigation, original Lusion shaders attached to project images')
