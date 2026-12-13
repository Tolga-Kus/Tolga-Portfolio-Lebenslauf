from pathlib import Path
import sys
p=Path(sys.argv[1])
s=p.read_text(encoding="utf-8")
base=Path(__file__).parent
anchor='<section class="v18-manifesto"'
if s.count(anchor)!=1 or s.count('</head>')!=1:
    raise RuntimeError("V19 insertion anchors changed")
s=s.replace(anchor,(base/'v19.html').read_text(encoding="utf-8")+anchor,1)
s=s.replace('</head>','<link rel="stylesheet" href="./cinematic-assets/v19.css"><script type="module" src="./cinematic-assets/v19.mjs"></script></head>',1)
p.write_text(s,encoding="utf-8")
assert s.count('id="mos-world"')==1
print("V19 digital world: six cinematic chapters, six interactive scenarios, impact calculator")
