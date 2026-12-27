set -eu
mkdir -p public
# The platform-only step at the end deletes tracked personal sources from public/; bring them back so a re-run works.
node cinematic/restart/platform-only/strip.mjs --restore
cat v15-parts/part-* > public/index.html
printf '%s  %s\n' a5c331c03adbe11aa6591f9267e2e9c9204395725fc24310d10141c7bd125b95 public/index.html | sha256sum -c -
python3 cinematic/build.py public/index.html
test -s public/cinematic-assets/motion.css
test -s public/cinematic-assets/motion.js


python3 cinematic/v18.py public/index.html
cp cinematic/v18.css cinematic/v18.js public/cinematic-assets/
mkdir -p public/cinematic-assets/vendor
# Vendor the version-pinned official GSAP distribution; no third-party runtime CDN.
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
npm pack gsap@3.13.0 --ignore-scripts --silent --pack-destination "$tmp"
tar -xzf "$tmp/gsap-3.13.0.tgz" -C "$tmp" package/dist/gsap.min.js package/dist/ScrollTrigger.min.js
cp "$tmp/package/dist/gsap.min.js" "$tmp/package/dist/ScrollTrigger.min.js" public/cinematic-assets/vendor/
cp cinematic/upstream/GSAP-NOTICE.txt public/cinematic-assets/vendor/
test -s public/cinematic-assets/vendor/gsap.min.js
test -s public/cinematic-assets/vendor/ScrollTrigger.min.js
node --check public/cinematic-assets/v18.js
node --check public/cinematic-assets/v17.js
test -s public/cinematic-assets/v18.css


python3 cinematic/v19.py public/index.html
cp cinematic/v19.css cinematic/v19.mjs public/cinematic-assets/
npm pack three@0.180.0 --ignore-scripts --silent --pack-destination "$tmp"
tar -xzf "$tmp/three-0.180.0.tgz" -C "$tmp" package/build/three.module.js package/build/three.core.js package/LICENSE
cp "$tmp/package/build/three.module.js" "$tmp/package/build/three.core.js" public/cinematic-assets/vendor/
cp "$tmp/package/LICENSE" public/cinematic-assets/vendor/three-LICENSE.txt
node --check public/cinematic-assets/v19.mjs
test -s public/cinematic-assets/vendor/three.module.js
test -s public/cinematic-assets/vendor/three.core.js

python3 cinematic/v20.py public/index.html
cp cinematic/v20.css cinematic/v20.mjs public/cinematic-assets/
node --check public/cinematic-assets/v20.mjs
test -s public/cinematic-assets/v20.css

# V23 upstream MIT modules and corresponding attribution, all served locally.
mkdir -p public/cinematic-assets/upstream
cp cinematic/upstream/*.mjs cinematic/upstream/*.txt cinematic/upstream/*.md public/cinematic-assets/upstream/
for f in public/cinematic-assets/upstream/*.mjs; do node --check "$f"; done

# V25: visible studio-first redesign, with full original portfolio retained.
python3 cinematic/v25.py public/index.html
cp cinematic/v25.css cinematic/v25.mjs public/cinematic-assets/
node --check public/cinematic-assets/v25.mjs

# V26: genuine interactive flow field in studio About section.
cp cinematic/v26-flow.mjs cinematic/v26-fluid.mjs public/cinematic-assets/
node --check public/cinematic-assets/v26-fluid.mjs
node cinematic/v26-flow.test.mjs
python3 - <<'PY26'
from pathlib import Path
p=Path('public/index.html'); s=p.read_text(); assert s.count('id="studio-fluid-canvas"')==1
s=s.replace('</head>','<script type="module" src="./cinematic-assets/v26-fluid.mjs"></script></head>',1); p.write_text(s)
PY26

cp cinematic/v27.mjs public/cinematic-assets/
node --check public/cinematic-assets/v27.mjs
python3 - <<'PY27'
from pathlib import Path
from html.parser import HTMLParser
s=Path('public/index.html').read_text()
assert s.count('id="studio-case"')==1
assert s.count('class="studio-project studio-reveal"')==10
assert s.count('class="u20-step"')==40
assert '__STUDIO_FILM__' not in s
assert 'id="studio-menu"' in s and 'id="studio-fluid-canvas"' in s
assert 'id="kontakt"' in s
print('V27 studio structure acceptance passed')
PY27

# V28 replaces the homepage with a clean standalone shell; legacy remains available.
python3 cinematic/v28.py
cp cinematic/v28.css cinematic/v28.mjs public/cinematic-assets/
cp cinematic/upstream/lusion-scroll-shaders.mjs cinematic/upstream/Lusion-LICENSE.txt public/cinematic-assets/upstream/
node --check public/cinematic-assets/v28.mjs
node --check public/cinematic-assets/upstream/lusion-scroll-shaders.mjs

cp cinematic/v29-physics.mjs cinematic/v29-scenes.mjs cinematic/v29-motion.mjs public/cinematic-assets/
for f in public/cinematic-assets/v29-*.mjs; do node --check "$f"; done
node cinematic/v29-physics.test.mjs

cp cinematic/v30-screenpaint.mjs public/cinematic-assets/
node --check public/cinematic-assets/v30-screenpaint.mjs

# V31 replaces only the public root; legacy and V30 studio remain available.
python3 cinematic/v31.py
cp cinematic/v31.css cinematic/v31.mjs cinematic/v31-math.mjs public/cinematic-assets/
node --check public/cinematic-assets/v31.mjs
node cinematic/v31-math.test.mjs

cp cinematic/v32-frost.mjs public/cinematic-assets/
node --check public/cinematic-assets/v32-frost.mjs

cp cinematic/v33-transition.mjs cinematic/v33-particles.mjs public/cinematic-assets/
node --check public/cinematic-assets/v33-transition.mjs
node --check public/cinematic-assets/v33-particles.mjs

# V34: actual photographic snow PBR textures and real HDR lighting; download is required for this build.
python3 cinematic/download-assets.py --profile web --out public/cinematic-assets/real
# HDR loader from the same pinned Three.js package already used above.
tar -xzf "$tmp/three-0.180.0.tgz" -C "$tmp" package/examples/jsm/loaders/HDRLoader.js
sed "s/from 'three'/from '.\\/three.module.js'/" "$tmp/package/examples/jsm/loaders/HDRLoader.js" > public/cinematic-assets/vendor/HDRLoader.mjs
node --check public/cinematic-assets/vendor/HDRLoader.mjs

# V36: publish verified, original Blender-generated model only when present.
cp cinematic/v36-model.mjs public/cinematic-assets/
node --check public/cinematic-assets/v36-model.mjs
tar -xzf "$tmp/three-0.180.0.tgz" -C "$tmp" package/examples/jsm/loaders/GLTFLoader.js package/examples/jsm/utils/BufferGeometryUtils.js
sed -e "s/from 'three'/from '.\\/three.module.js'/" -e "s#../utils/BufferGeometryUtils.js#./BufferGeometryUtils.mjs#" "$tmp/package/examples/jsm/loaders/GLTFLoader.js" > public/cinematic-assets/vendor/GLTFLoader.mjs
sed "s/from 'three'/from '.\\/three.module.js'/" "$tmp/package/examples/jsm/utils/BufferGeometryUtils.js" > public/cinematic-assets/vendor/BufferGeometryUtils.mjs
node --check public/cinematic-assets/vendor/GLTFLoader.mjs
node --check public/cinematic-assets/vendor/BufferGeometryUtils.mjs
if [ -s cinematic/models/ice-dome.glb ]; then
  mkdir -p public/cinematic-assets/models
  cp cinematic/models/ice-dome.glb cinematic/models/ice-dome.png cinematic/models/manifest.json public/cinematic-assets/models/
  python3 - <<'PY36'
from pathlib import Path
import hashlib,json
m=Path('public/cinematic-assets/models'); info=json.loads((m/'manifest.json').read_text()); f=m/'ice-dome.glb'
assert hashlib.sha256(f.read_bytes()).hexdigest()==info['sha256']
p=Path('public/index.html'); s=p.read_text(); assert '<html lang="de">' in s
s=s.replace('<html lang="de">','<html lang="de" data-ice-model="./cinematic-assets/models/ice-dome.glb">',1);p.write_text(s)
print('V36 original Blender model verified and published', f.stat().st_size)
PY36
fi

# V38: ten original animated project sculptures, forty interactive simulation steps.
cp cinematic/v38-projects.mjs cinematic/v38-project-ui.mjs public/cinematic-assets/
node --check public/cinematic-assets/v38-projects.mjs
node --check public/cinematic-assets/v38-project-ui.mjs

python3 cinematic/restart/business/media.py

# V39 source-first restart: build the real original licensed workspace.
bash cinematic/restart/build-henry.sh

# V40 original MIT Codrops GridZoom layout and zoom runtime; own portfolio images.
python3 cinematic/restart/build-gridzoom.py

# V41: full licensed TSROW frontend as the new root, retain all existing experiences.
bash cinematic/restart/build-tsrow.sh

# V42: original pixel overlay and official Lusion shader in the existing main frontend.
python3 cinematic/restart/install-effects.py
for f in public/cinematic-assets/tsrow/*.mjs; do node --check "$f"; done
node --check public/cinematic-assets/tsrow/app.js

# V43: complete licensed original driving engine, linked to the accepted studio.
bash cinematic/restart/drive/build.sh

# V44: cinematic product tour using owned portfolio media and adapted MIT scroll timeline.
python3 cinematic/restart/showcase/build.py
node --check public/showcase/showcase.mjs

# V45: business portfolio, project graphics, 192-phase catalogue and licensed animation modules.
tar -xzf "$tmp/gsap-3.13.0.tgz" -C "$tmp" package/dist/Flip.min.js
cp "$tmp/package/dist/Flip.min.js" public/cinematic-assets/vendor/
python3 cinematic/restart/business/build.py
node --check public/business/business.mjs
node --check public/business/roi.mjs
node --test cinematic/restart/business/roi.test.mjs
node --check public/business/flip.mjs
node --check public/business/grid-motion.mjs

# V46: industry entry points, locally sourced photo assets, pilot configurator, WebKit scroll fix.
python3 -m pip install --quiet --disable-pip-version-check Pillow==11.3.0 || true
python3 cinematic/restart/business/expand.py
node --check public/business/enterprise.mjs
node --check public/business/expand.mjs

# V47: business chains and evidence-based service packages.
python3 cinematic/restart/business/chains.py
node --check public/business/chains.mjs

# V48: personal creative and learning projects in the existing original workspace.
python3 cinematic/restart/labs/build.py
node --check public/lab/beatbox.mjs

# V49: complete Aurora hub design, original Codrops Spatial Atlas, unified native navigation.
python3 cinematic/restart/hub/build.py
node --check public/hub-assets/hub.js
node --check public/hub-assets/nav.mjs

# V51: proof-first function catalogue and original Aether/Halo frontends.
python3 cinematic/restart/functions/build.py
node --check public/functions/main.js
node --check public/functions/control/main.js
node --check public/functions/catalog.mjs

# V52: canonical service funnel homepage and unified sidebar.
python3 cinematic/restart/home/build.py
node --check public/home-assets/sidebar.mjs
node --check public/home-assets/home.mjs

# V53: pinned Lumen complete source, local dependencies, no CDN dependency.
mkdir -p public/lumen-assets/three
npm pack three@0.170.0 --pack-destination "$tmp" --silent
mkdir -p "$tmp/lumen-three"
tar -xzf "$tmp/three-0.170.0.tgz" -C "$tmp/lumen-three"
cp -R "$tmp/lumen-three/package/build" "$tmp/lumen-three/package/examples" public/lumen-assets/three/
cp "$tmp/lumen-three/package/LICENSE" public/lumen-assets/three/LICENSE.txt
tar -xzf "$tmp/gsap-3.13.0.tgz" -C "$tmp" package/dist/SplitText.min.js package/dist/gsap.min.js package/dist/ScrollTrigger.min.js
cp "$tmp/package/dist/"{SplitText,gsap,ScrollTrigger}.min.js public/lumen-assets/
cp cinematic/upstream/GSAP-NOTICE.txt public/lumen-assets/
python3 cinematic/restart/lumen/build.py
node --check public/lumen-assets/main.js
node --check public/lumen-assets/load-scene.mjs

# V54: original Lumen refinement, purposeful project visuals and functional local examples.
PYTHONDONTWRITEBYTECODE=1 python3 cinematic/restart/refine/quickstart_test.py
python3 cinematic/restart/refine/build.py
node --check public/lumen-assets/refine.mjs

# V55: functional personal computer applications inside the original 3D workspace.
python3 cinematic/restart/workdesk/build.py
node --check public/workspace/workdesk.mjs

# V57: customer-facing SaaS demo, no owner gateway exposure.
python3 cinematic/restart/saas/build.py
node --check public/saas/app.mjs

# V61: visitor-facing opt-in browser AI, isolated worker and public navigation.
python3 cinematic/restart/visitor-ai/build.py
node --check public/visitor-ai/chat.mjs
node --check public/visitor-ai/worker.mjs
node --check public/saas/journey.mjs

node --check public/visitor-ai/advisor.mjs

node --check public/visitor-ai/cloud.mjs
node --test cinematic/restart/visitor-ai/gateway.test.mjs cinematic/restart/visitor-ai/customer-model.test.mjs

node --check public/visitor-ai/knowledge.mjs
node --test cinematic/restart/visitor-ai/knowledge.test.mjs

node --check public/visitor-ai/voice.mjs
node --test cinematic/restart/visitor-ai/voice.test.mjs

# V66: self-hosted PDF text parser, no runtime CDN for document extraction.
mkdir -p "$tmp/pdfjs" public/visitor-ai/pdfjs
npm pack pdfjs-dist@4.10.38 --ignore-scripts --silent --pack-destination "$tmp"
tar -xzf "$tmp/pdfjs-dist-4.10.38.tgz" -C "$tmp/pdfjs" package/legacy/build/pdf.mjs package/legacy/build/pdf.worker.mjs package/cmaps package/standard_fonts package/LICENSE
cp "$tmp/pdfjs/package/legacy/build/pdf.mjs" "$tmp/pdfjs/package/legacy/build/pdf.worker.mjs" public/visitor-ai/pdfjs/
cp -R "$tmp/pdfjs/package/cmaps" "$tmp/pdfjs/package/standard_fonts" public/visitor-ai/pdfjs/
cp "$tmp/pdfjs/package/LICENSE" public/visitor-ai/pdfjs/LICENSE
node --check public/visitor-ai/documents.mjs
node --test cinematic/restart/visitor-ai/documents.test.mjs

# V67: pinned self-hosted browser OCR assets, loaded only when requested.
mkdir -p "$tmp/ocr-js" "$tmp/ocr-core" "$tmp/ocr-eng" "$tmp/ocr-deu" public/visitor-ai/ocr/core public/visitor-ai/ocr/lang
npm pack tesseract.js@6.0.1 tesseract.js-core@6.0.0 @tesseract.js-data/eng@1.0.0 @tesseract.js-data/deu@1.0.0 --ignore-scripts --silent --pack-destination "$tmp"
tar -xzf "$tmp/tesseract.js-6.0.1.tgz" -C "$tmp/ocr-js"
tar -xzf "$tmp/tesseract.js-core-6.0.0.tgz" -C "$tmp/ocr-core"
tar -xzf "$tmp/tesseract.js-data-eng-1.0.0.tgz" -C "$tmp/ocr-eng"
tar -xzf "$tmp/tesseract.js-data-deu-1.0.0.tgz" -C "$tmp/ocr-deu"
cp "$tmp/ocr-js/package/dist/"{tesseract.min.js,worker.min.js} public/visitor-ai/ocr/
cp "$tmp/ocr-core/package/"*.wasm* public/visitor-ai/ocr/core/
cp "$tmp/ocr-eng/package/4.0.0_best_int/eng.traineddata.gz" "$tmp/ocr-deu/package/4.0.0_best_int/deu.traineddata.gz" public/visitor-ai/ocr/lang/
for d in ocr-js ocr-core ocr-eng ocr-deu; do
  find "$tmp/$d/package" -maxdepth 1 -iname 'license*' -type f -exec cp {} "public/visitor-ai/ocr/$d-LICENSE.txt" \;
done
node --check public/visitor-ai/vision.mjs
node --test cinematic/restart/visitor-ai/vision.test.mjs

node --check public/visitor-ai/memory.mjs
node --test cinematic/restart/visitor-ai/memory.test.mjs

node --check public/visitor-ai/agents.mjs
node --test cinematic/restart/visitor-ai/agents.test.mjs

node --check public/visitor-ai/workspace.mjs
node --test cinematic/restart/visitor-ai/workspace.test.mjs cinematic/restart/visitor-ai/site-command.test.mjs cinematic/restart/visitor-ai/direct-tools.test.mjs cinematic/restart/visitor-ai/direct-website.test.mjs cinematic/restart/visitor-ai/direct-crm.test.mjs cinematic/restart/visitor-ai/direct-automation.test.mjs

# V72 customer pilot: separate static portal; identity service stays disabled by default.
mkdir -p public/customer
cp cinematic/restart/customer/index.html cinematic/restart/customer/account.mjs cinematic/restart/customer/workspace.mjs cinematic/restart/customer/files.mjs cinematic/restart/customer/office.mjs cinematic/restart/customer/office.css cinematic/restart/customer/comms.mjs cinematic/restart/customer/jarvis.mjs cinematic/restart/customer/knowledge.mjs cinematic/restart/customer/model-chat.mjs cinematic/restart/customer/coordinator.mjs cinematic/restart/customer/agent-queue.mjs public/customer/
cp cinematic/restart/customer/native-jarvis-ui.mjs cinematic/restart/customer/native-website-handoff.mjs public/customer/
node --test cinematic/restart/customer/native-website-handoff.test.mjs cinematic/restart/customer/native-readiness.test.mjs cinematic/restart/customer/jarvis-v2-service.test.mjs cinematic/restart/customer/jarvis-v2-landing-validator.test.mjs
node --check public/customer/native-website-handoff.mjs
node --check public/customer/account.mjs
node --check public/customer/agent-queue.mjs
node --test cinematic/restart/customer/account.test.mjs cinematic/restart/customer/workspace.test.mjs cinematic/restart/customer/files.test.mjs cinematic/restart/customer/office.test.mjs cinematic/restart/customer/comms.test.mjs cinematic/restart/customer/jarvis.test.mjs cinematic/restart/customer/knowledge.test.mjs cinematic/restart/customer/model-chat.test.mjs cinematic/restart/customer/coordinator.test.mjs cinematic/restart/customer/agent-queue.test.mjs
python3 - <<'PY72'
from pathlib import Path
p=Path('public/index.html'); s=p.read_text(); a='<a class="side-contact"'; assert a in s
s=s.replace(a,'<a href="./customer/">Unternehmensanmeldung ↗</a>'+a,1);p.write_text(s)
p=Path('public/saas/index.html');s=p.read_text();assert '</body>' in s
s=s.replace('</body>','<p style="padding:1rem;text-align:center"><a href="../customer/">Unternehmenszugang (Einladungs-Pilot)</a></p></body>',1);p.write_text(s)
PY72
python3 - <<'PY73'
from pathlib import Path
p=Path('public/workspace/desktop.html');s=p.read_text();assert '</body>' in s
s=s.replace('</body>','<script type="module" src="./customer-entry.mjs"></script></body>',1);p.write_text(s)
PY73
cp cinematic/restart/customer/customer-entry.mjs public/workspace/

# V110: working browser tools using the same calculation core as customer gateway.
node cinematic/restart/programs/build.mjs public/programs
node --test cinematic/restart/programs/programs.test.mjs
node --check public/programs/programs.mjs
python3 - <<'PY110'
from pathlib import Path
for name in ['index.html','customer/index.html','saas/index.html']:
 p=Path('public')/name; s=p.read_text(); assert '</body>' in s
 href='./programs/' if name=='index.html' else '../programs/'
 if name=='index.html':
  anchor='<a class="side-contact"'; assert anchor in s; s=s.replace(anchor,f'<a href="{href}">Programme ausprobieren ↗</a>'+anchor,1)
 else:
  s=s.replace('</body>',f'<footer style="padding:1rem;text-align:center"><a href="{href}">Programme ohne Anmeldung ausprobieren ↗</a></footer></body>',1)
 p.write_text(s)
PY110

# V111 command guide: browser-local routing to existing customer tools.
cp cinematic/restart/customer/command-guide.mjs public/customer/
node --check public/customer/command-guide.mjs
node --test cinematic/restart/customer/command-guide.test.mjs

# V116: product quality verification in existing customer portal
cp cinematic/restart/customer/product-quality.mjs public/customer/
node --check public/customer/product-quality.mjs
node --test cinematic/restart/customer/product-quality.test.mjs

# V124: shared public design catalogue and portfolio service stories.
node cinematic/restart/programs/portfolio-design.mjs public
node --test cinematic/restart/programs/portfolio-design.test.mjs
test -s public/design/index.html
test -s public/design/vorlage-barber.html
test -s public/design/leistung-logistik.html

# V125: existing local Three.js vendor + original spatial explorer.
node --check public/design/spatial-studio.mjs
node --check public/design/spatial-catalog.mjs
test -s public/design/spatial-studio.html
test -s public/cinematic-assets/vendor/three.module.js

# V140: free open-source 3D template library (MIT upstream pinned by commit + pinned npm vendors).
# Lazy-loaded per template page under design/vorlagen/; nothing is added to the homepage bundle.
tplnpm="$tmp/3d-templates"
mkdir -p "$tplnpm"
npm pack three@0.186.1 lenis@1.3.30 gsap@3.15.0 --ignore-scripts --silent --pack-destination "$tplnpm" >/dev/null
# Supply-chain pin (review #77): the tarballs must match the integrity recorded here, not only the version.
node -e '
const {createHash}=require("crypto"),{readFileSync}=require("fs"),dir=process.argv[1]
const want={"three-0.186.1.tgz":"sha512-blFeqb49wRCSGUGj7gtpfnSGHy2lwDk94RhUmS1c/hTby70kvChbWpkJ4Pm1390LqzzvTmzgXKHPEafJwCb8jA==",
 "lenis-1.3.30.tgz":"sha512-RrYCD1E2Nzyy5dk70yxDCz7DMTLvAixy/dk4XA4XNJD4rHrDzmNVM5xsMydDVUJb78dDCnKHOyX5fPBYZkMLMw==",
 "gsap-3.15.0.tgz":"sha512-dMW4CWBTUK1AEEDeZc1g4xpPGIrSf9fJF960qbTZmN/QwZIWY5wgliS6JWl9/25fpTGJrMRtSjGtOmPnfjZB+A=="}
for(const [f,w] of Object.entries(want)){const got="sha512-"+createHash("sha512").update(readFileSync(dir+"/"+f)).digest("base64");if(got!==w){console.error("integrity mismatch "+f);process.exit(1)}}
' "$tplnpm"
for pkg in three-0.186.1 lenis-1.3.30 gsap-3.15.0; do
 mkdir -p "$tplnpm/${pkg%%-*}" && tar -xzf "$tplnpm/$pkg.tgz" -C "$tplnpm/${pkg%%-*}"
done
node cinematic/restart/templates/build-templates.mjs public "$tplnpm"
rm -rf "$tplnpm"
node --test cinematic/restart/templates/templates.test.mjs
for f in public/design/vorlagen/*/entry.mjs public/design/vorlagen/*/js/*.js public/design/vorlagen/shared/*.mjs; do node --check "$f"; done

# Link every existing service and industry page to a matching optional 3D experience.
node cinematic/restart/world-navigation/link-worlds.mjs public

# V130: unified Jarvis menu route validation after all generated pages exist.
node cinematic/restart/visitor-ai/menu-build.mjs public


# Immersive media studio: existing website and desktop entry, no replacement of current workspace.
test -s public/design/immersive-media.html
python3 - <<'PYMEDIA'
from pathlib import Path
for name,href in [('index.html','./design/immersive-media.html'),('workspace/index.html','../design/immersive-media.html'),('workspace/desktop.html','../design/immersive-media.html')]:
    p=Path('public')/name
    s=p.read_text()
    assert '</body>' in s
    if 'data-mos-immersive-media' not in s:
        s=s.replace('</body>','<p data-mos-immersive-media style="position:relative;padding:16px;text-align:center"><a style="color:inherit" href="'+href+'">Erlebnisstudio: Scroll-Spirale und virtueller Laptop</a></p></body>',1)
        p.write_text(s)
PYMEDIA

node --check public/design/immersive-detail.mjs
node --check public/design/immersive-detail-ui.mjs
node cinematic/restart/immersive/details.test.mjs

# Site factory (#694): branch DESIGN.md + tokens -> quality-gated example sites, linked from the homepage.
node cinematic/restart/site-factory/build.mjs public/site-factory
node --test cinematic/restart/site-factory/site-factory.test.mjs
# Universe template (SaaS master template, owner 23.12.2026): homepage look + cursor crew as a parameterised template,
# auto-filled from a company profile / already-fetched website HTML / Trend-Radar signals; writes unpublished demos.
node --test cinematic/restart/universe-template/universe-template.test.mjs
node cinematic/restart/universe-template/demo.mjs --samples --out public/demo
test -s public/demo/index.html && grep -q 'noindex' public/demo/beispiel-friseur/index.html
python3 - <<'PYSF'
from pathlib import Path
p=Path('public/index.html'); s=p.read_text(); a='<a class="side-contact"'; assert a in s
s=s.replace(a,'<a href="./site-factory/">Website-Fabrik ↗</a>'+a,1);p.write_text(s)
PYSF

# Visual dashboard menu, built-in local programs remain separate from native owner data.
node --check public/design/visual-dashboards.mjs
test -s public/design/visual-dashboards.html
python3 - <<'PYDASH'
from pathlib import Path
p=Path('public/index.html'); s=p.read_text(); a='<a class="side-contact"'; assert a in s
s=s.replace(a,'<a href="./design/visual-dashboards.html">Visual Dashboards ↗</a>'+a,1);p.write_text(s)
PYDASH

# Built-in original artwork: verify bytes, write public WebP files.
python3 - <<'PYNEON'
from pathlib import Path
import base64
files = [["01-kommandozentrum.webp",192910],["02-webseiten-fabrik.webp",248608],["03-funnel-fabrik.webp",188268],["04-jarvis.webp",209262],["05-plattform.webp",211492],["06-medien-fabrik.webp",258474],["07-3d-buero.webp",234300],["08-kundenreise.webp",200546]]
out=Path('public/neon-assets');out.mkdir(exist_ok=True)
for name,size in files:
 data=base64.b64decode((Path('cinematic/restart/immersive/assets')/(name+'.b64')).read_text().strip(),validate=True)
 assert len(data)==size and data[:4]==b'RIFF' and data[8:12]==b'WEBP', name
 (out/name).write_bytes(data)
PYNEON
node --check public/design/original-worlds.mjs
node cinematic/restart/immersive/original-worlds.test.mjs

# #745 P0 Design Engine: pinned, self-hosted templates/effects, Design-DNA registry and the Frontend-Studio showroom.
node --test cinematic/restart/design-engine/design-engine.test.mjs cinematic/restart/design-engine/composer/composer.test.mjs cinematic/restart/design-engine/composer/private-renderer.test.mjs cinematic/restart/design-engine/composer/p2.test.mjs
node cinematic/restart/design-engine/registry.mjs --check
node cinematic/restart/design-engine/install.mjs public

# Menu redesign (owner 19.12.2026): visual menu with pictures and one-line "what you get" per entry, overview page,
# customer portfolio and photo/how-to upgrades on business sub-pages. Self-hosted assets only; runs before the
# platform-only strip so that step still verifies no personal page is linked.
node --test cinematic/restart/menu/menu.test.mjs
node cinematic/restart/menu/install.mjs public
test -s public/uebersicht.html
test -s public/business/kundenprojekte.html

# Premium business photos (2026-12-23): self-hosted, licence-verified (photos.json), AVIF/WebP/JPEG 640+1280.
python3 cinematic/restart/business/responsive_photos_test.py
python3 cinematic/restart/business/responsive_photos.py public

# Platform-only publish (owner 18.12.2026): this site is the MASCHINE OS business platform. The personal portfolio
# (3D office, virtual desktop, studies, original portfolio, project worlds) is removed from the output with every link
# to it; the step fails the build if any reference survives.
node --test cinematic/restart/platform-only/strip.test.mjs
node cinematic/restart/platform-only/strip.mjs public
node --test cinematic/restart/crew/install.test.mjs
node cinematic/restart/crew/install.mjs public

# Platform scroll (owner 23.12.2026): every platform page scrolls like the Frontend-Studio (pinned Lenis, native
# fallback for reduced motion/touch/own engines/strict CSP) with a reading-progress line in the platform accent.
node --test cinematic/restart/scroll/install.test.mjs
node cinematic/restart/scroll/install.mjs public
node --check public/brand/scroll/platform-scroll.mjs

# Platform skin (owner 23.12.2026: every page in the homepage design): one shared layer with the homepage tokens,
# universe background, glass header, wordmark footer and licence-verified photos (skin/photos.json), applied by
# the build to every platform page. Customer demo sites, pinned templates and CSP-restricted pages are left alone.
node --test cinematic/restart/skin/install.test.mjs cinematic/restart/universe-template/universe-template.test.mjs
node cinematic/restart/skin/install.mjs public
node --check public/brand/skin/universe.mjs

# #694 deployment attestation: the commit Render built (RENDER_GIT_COMMIT), or null outside Render. Auto-Ship
# reports a platform merge as shipped only when this file and the API /health both name a commit containing it.
node -e 'const c=process.env.RENDER_GIT_COMMIT||"";process.stdout.write(JSON.stringify({commit:/^[a-f0-9]{40}$/.test(c)?c:null})+"\n")' > public/version.json
