#!/usr/bin/env bash
set -euo pipefail
root="$(pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
sha=540f13573a6da282eae942a4c67335b97cd18970
git -C "$work" init -q
git -C "$work" fetch -q --depth=1 https://github.com/brunosimon/folio-2019.git "$sha"
git -C "$work" checkout -q --detach FETCH_HEAD
test "$(git -C "$work" rev-parse HEAD)" = "$sha"
grep -q 'Permission is hereby granted' "$work/license.md"
python3 cinematic/restart/drive/patch.py "$work" "$root"
(
 cd "$work"
 npm ci --ignore-scripts --no-audit --no-fund --loglevel=error
 npm run build
)
test -s "$work/dist/index.html"
mkdir -p public/drive
cp -R "$work/dist/." public/drive/
cp "$work/license.md" public/drive/LICENSE.txt
python3 - <<'PY'
from pathlib import Path
import json
p=Path('public/index.html');s=p.read_text()
a='<a data-mos-transition href="./workspace/" class="btn-primary magnetic" data-strength="30">'
assert a in s
s=s.replace(a,'<a data-mos-transition href="./drive/" class="btn-primary magnetic" data-strength="30"><span class="btn-text">3D-FAHRT</span><span class="btn-arrow">↗</span></a>'+a,1)
s=s.replace('3D-Arbeitsplatz öffnen ↗</a>','3D-Arbeitsplatz öffnen ↗</a> · <a data-mos-transition href="./drive/">Spielwelt fahren ↗</a>',1)
p.write_text(s)
d=Path('public/drive/index.html');h=d.read_text()
h=h.replace('</head>','<link rel="stylesheet" href="../cinematic-assets/tsrow/effects.css"></head>',1)
h=h.replace('</body>','<script src="../cinematic-assets/tsrow/gsap.min.js"></script><script type="module" src="../cinematic-assets/tsrow/pixel-nav.mjs"></script></body>',1)
d.write_text(h)
Path('public/drive/source.json').write_text(json.dumps({'repository':'https://github.com/brunosimon/folio-2019','commit':'540f13573a6da282eae942a4c67335b97cd18970','license':'MIT','projects':10,'audio':'original synthetic replacements','status':'adapted preview; independent asset rights review before production'},indent=2))
print('V43: source-first Bruno Simon 2019 driving world built and connected')
PY
