# MASCHINE OS / Visual production kit

Goal: first-class, coherent experiences, not a collection of decorative effects.

## Installation on the owner's Mac
Run `bash cinematic/setup-mac.sh` from the portfolio checkout. Existing tools are preserved. Downloads go into `.studio-assets/` and `.studio-tools/`. No paid tools or APIs are required for this stage. Download sizes depend on source assets and browser binaries. Blender runs on the Mac; the static hosting build does not install Blender.

## Real asset pipeline
- Poly Haven Snow Field HDRI (CC0), Snow 02 PBR albedo/normal/roughness/displacement.
- Additional studio-only winter lighting environments: Snowy Field, Alps Field, Frozen Lake.
- Asset manifest records the original URL, license, byte count and SHA-256; verify source MD5/size when available.
- Web uses a small 1K asset profile; studio uses 2K.
- Three.js and GSAP are already pinned and locally vendored by build.sh. Official Lusion scroll shaders, Codrops, Bruno Simon and Henry Heffernan modules retain their licenses.
- Blender: model original snow terrain, cut and fracture ice blocks, bake normal/roughness maps, export GLB. Do not copy proprietary reference models or footage.
- glTF Transform: optimize exported assets. FFmpeg: encode original films and mobile fallback. Playwright Chromium/WebKit: browser QA.

## Fusion backlog (not delivered by installing software)
1. Igloo: single coherent landscape, custom ice geometry, cinematic scene transitions.
2. Lusion: kinetic typography, real-time postprocessing and fluid interaction.
3. Messenger/Abeto: walkable world, interactive missions.
4. Henry Heffernan: modeled workspace and usable computer.
5. Bruno Simon: driving physics.
6. Apple: camera choreography and device presentation.
7. Active Theory: immersive scene interactions.
8. REJOUICE: editorial film and project presentation.
9. Oryzo: photorealistic product studies.
10. Prometheus Fuels: technology narratives.
11. Terminal Industries: logistics visualizations.
12. Shopify Editions: feature storytelling.
13. Codrops: licensed reusable effects.
14. Olivier Larose: scroll and navigation patterns, independently implemented where no reuse license.

## Acceptance gate
Do not claim pixel identity or 60 FPS based on build results. Record real desktop/mobile screenshots at 0%, 25%, 50%, 75%, 100%, pointer interaction, browser errors and frame-time percentiles. Validate navigation, all ten projects, reduced motion and keyboard support. Approve visual quality before merging preview into production.
