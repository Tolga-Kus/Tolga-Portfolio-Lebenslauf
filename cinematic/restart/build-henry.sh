#!/usr/bin/env bash
# Source-first build: original full engine, pinned revision; no fabricated lookalike.
set -euo pipefail
root="$(pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
sha=c53c5a50183655eb83d70048403a5084f5d1214c
git -C "$work" init -q
git -C "$work" fetch --quiet --depth=1 https://github.com/henryjeff/portfolio-website.git "$sha"
git -C "$work" checkout -q --detach FETCH_HEAD
test "$(git -C "$work" rev-parse HEAD)" = "$sha"
grep -q 'Permission is hereby granted' "$work/LICENSE.md"
python3 "$root/cinematic/restart/patch-henry.py" "$work" "$root"
(
 cd "$work"
 npm install --ignore-scripts --legacy-peer-deps --no-audit --no-fund --loglevel=error
 npm run build
)
test -s "$work/public/index.html"
test -s "$work/public/models/Computer/computer_setup.glb"
test -s "$work/public/models/World/environment.glb"
test -s "$work/public/models/Decor/decor.glb"
mkdir -p "$root/public/workspace"
cp -R "$work/public/." "$root/public/workspace/"
cp "$work/LICENSE.md" "$root/public/workspace/LICENSE.txt"
python3 - <<'PY'
from pathlib import Path
import json
root=Path('public');out=root/'workspace'
data=json.loads(Path('cinematic/v20-worlds.json').read_text())
assert len(data)==10 and all(len(p['steps'])==4 for p in data)
html=Path('cinematic/restart/desktop.html').read_text()
(out/'desktop.html').write_text(html.replace('__PROJECTS__',json.dumps(data,ensure_ascii=False).replace('<','\\u003c')))
(root/'frozen.html').write_bytes((root/'index.html').read_bytes())
# Preserve old home and portfolio; new preview root opens the full original engine.
(root/'index.html').write_text('<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="0;url=./workspace/"><title>MASCHINE OS Workspace</title></head><body><a href="./workspace/">Interaktiven Arbeitsplatz öffnen</a> · <a href="./portfolio.html">Portfolio</a></body></html>')
(out/'source.json').write_text(json.dumps({'repository':'https://github.com/henryjeff/portfolio-website','commit':'c53c5a50183655eb83d70048403a5084f5d1214c','license':'MIT','adaptation':'Local MASCHINE OS desktop, identity, attribution, synthetic sounds and message security; original camera/renderer/models retained','projects':10,'simulation_steps':40},indent=2))
print('SOURCE-FIRST WORKSPACE BUILT: original engine, 3 original GLB scenes, 10 local projects, 40 steps')
PY
