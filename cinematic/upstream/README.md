# Third-party source provenance
- Qualification notice repair (2026-12-16): the existing unmodified npm vendor files in `cinematic-assets/tsrow` now ship Lenis 1.1.18 (MIT), SplitType 0.3.4 (ISC declared by package.json, npm gitHead `36af092f7061ef9b6ea33261b688a3fe04b890fb`; no upstream LICENSE file), Three.js r128 (MIT), and GSAP 3.12.5 notices. Existing GSAP 3.13.0 vendor/Lumen outputs also ship `GSAP-NOTICE.txt`. Versions and file selection remain pinned in `build.sh` and `restart/build-tsrow.sh`; no additional third-party runtime code or assets imported. GSAP uses its custom Standard License, not MIT. Original headers remain intact. Workspace/drive model and texture rights remain subject to the production review described in `../restart/REFERENCES.md`.
- Codrops MagneticButtons (MIT): https://github.com/codrops/MagneticButtons — original utils.js unchanged, original demo1/buttonCtrl.js retained as reference text; magnetic.mjs adapts its distance and interpolation algorithm to scoped CTAs and reduced motion. Copyright and license in Codrops-LICENSE.txt.
- Bruno Simon folio-2025 (MIT): https://github.com/brunosimon/folio-2025 — Events.js unchanged; Keyboard.js adapted for focused canvas, repeated keys and cleanup. License in Bruno-LICENSE.txt.
- Three.js r180 (MIT): https://github.com/mrdoob/three.js/blob/r180/examples/jsm/objects/Reflector.js — exact Reflector source except local import path. License in Three-LICENSE.txt.
No models, images, music, brand assets or compiled proprietary websites copied.

- Henry Heffernan portfolio-website (MIT): https://github.com/henryjeff/portfolio-website/tree/master/src/Application/Shaders/screen — original fragment shader, vertex shader adapted for local 3D monitor projection; Henry-LICENSE.txt. No iframe, models or personal media copied.
- Three.js Water r180: https://github.com/mrdoob/three.js/blob/r180/examples/jsm/objects/Water.js — local import and explicit resource disposal added; original procedural normal texture generated in our code.
- Optical displacement: original MASCHINE OS implementation of SVG filter-based hover; no third-party assets. Design reference https://github.com/codrops/SVGImageHover.

- Lusion WebGL-Scroll-Sync (MIT): https://github.com/lusionltd/WebGL-Scroll-Sync — original vertex and fragment shaders integrated in the root frontend. Lusion-LICENSE.txt.
- V29 collision study and V30 screen-space flow distortion: original implementations, no copied private Lusion models or production bundle. ScreenPaint uses the existing MASCHINE OS flow solver, not Lusion's proprietary solver.
