#!/usr/bin/env bash
set -euo pipefail
python3 cinematic/restart/build-tsrow.py
dest=public/cinematic-assets/tsrow
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
npm pack gsap@3.12.5 lenis@1.1.18 split-type@0.3.4 three@0.128.0 --ignore-scripts --silent --pack-destination "$temp"
tar -xOf "$temp/gsap-3.12.5.tgz" package/dist/gsap.min.js > "$dest/gsap.min.js"
tar -xOf "$temp/gsap-3.12.5.tgz" package/dist/ScrollTrigger.min.js > "$dest/ScrollTrigger.min.js"
tar -xOf "$temp/lenis-1.1.18.tgz" package/dist/lenis.min.js > "$dest/lenis.min.js"
tar -xOf "$temp/split-type-0.3.4.tgz" package/umd/index.min.js > "$dest/split-type.min.js"
tar -xOf "$temp/three-0.128.0.tgz" package/build/three.min.js > "$dest/three.min.js"
cp cinematic/upstream/GSAP-NOTICE.txt cinematic/upstream/Lenis-LICENSE.txt cinematic/upstream/SplitType-NOTICE.txt cinematic/upstream/Three-r128-LICENSE.txt "$dest/"
for f in "$dest"/*.js; do test -s "$f"; node --check "$f"; done
test -s public/workspace/index.html
test -s public/gallery/index.html
test -s public/portfolio.html
echo "TSROW original frontend and all linked experiences built"
