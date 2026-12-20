// V140: free open-source 3D template library (build-time only, no network, no secrets).
// usage: node build-templates.mjs <publicRoot> <npmDir>
//   npmDir holds the extracted, version-pinned npm packages: three/package, lenis/package, gsap/package.
// Upstream template files are verified against their recorded sha256, patched only as listed in
// patches.mjs, and their bare module specifiers are pointed at the local vendor copies.
import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join, relative, resolve, posix, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PATCHES } from './patches.mjs';
import { renderSlots } from './slots.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const toPosix = (p) => p.split(sep).join(posix.sep);

export function applyPatches(text, patches, file) {
  let out = text;
  for (const p of patches.filter((x) => x.file === file)) {
    const found = out.split(p.find).length - 1;
    if (found !== p.count) throw new Error(`Patch mismatch in ${file}: expected ${p.count}, found ${found}: ${p.find.slice(0, 60)}`);
    out = out.split(p.find).join(p.replace);
  }
  return out;
}

// Rewrites bare three.js specifiers (the upstream import maps) to relative vendor paths.
export function rewriteSpecifiers(code, fromFile, vendorDir) {
  const rel = (target) => {
    const r = toPosix(relative(dirname(fromFile), join(vendorDir, target)));
    return r.startsWith('.') ? r : './' + r;
  };
  const map = (spec) => {
    if (spec === 'three' || spec === 'three/webgpu' || spec === './three.webgpu.min.js') return rel('three.webgpu.js');
    if (spec === 'three/tsl') return rel('three.tsl.js');
    if (spec.startsWith('three/addons/')) return rel('addons/' + spec.slice('three/addons/'.length));
    return null;
  };
  return code.replace(/(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])([^'"]+)\2/g, (all, head, quote, spec) => {
    const target = map(spec);
    return target ? head + quote + target + quote : all;
  });
}

async function readVerified(path, expected) {
  const buf = await readFile(path);
  if (expected && sha256(buf) !== expected) throw new Error('Upstream file changed, sha256 mismatch: ' + path);
  return buf;
}

async function put(path, data) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, data);
}

async function vendor(publicRoot, npmDir) {
  const three = join(npmDir, 'three/package');
  const pkg = JSON.parse(await readFile(join(three, 'package.json'), 'utf8'));
  if (pkg.version !== '0.186.1') throw new Error('three version mismatch: ' + pkg.version);
  const outThree = join(publicRoot, 'cinematic-assets/vendor/three-r186');
  await mkdir(outThree, { recursive: true });
  for (const f of ['three.webgpu.js', 'three.core.js']) await copyFile(join(three, 'build', f), join(outThree, f));
  // three.tsl.js imports the bare 'three/webgpu' specifier; point it at the sibling file.
  const tsl = await readFile(join(three, 'build/three.tsl.js'), 'utf8');
  await writeFile(join(outThree, 'three.tsl.js'), rewriteSpecifiers(tsl, join(outThree, 'three.tsl.js'), outThree));
  await copyFile(join(three, 'LICENSE'), join(outThree, 'LICENSE'));
  for (const addon of ['geometries/RoundedBoxGeometry.js', 'tsl/display/BloomNode.js']) {
    const dest = join(outThree, 'addons', addon);
    const code = await readFile(join(three, 'examples/jsm', addon), 'utf8');
    await put(dest, rewriteSpecifiers(code, dest, outThree));
  }
  const lenis = join(npmDir, 'lenis/package');
  const lenisPkg = JSON.parse(await readFile(join(lenis, 'package.json'), 'utf8'));
  if (lenisPkg.version !== '1.3.30') throw new Error('lenis version mismatch: ' + lenisPkg.version);
  const outLenis = join(publicRoot, 'cinematic-assets/vendor/lenis-1.3.30');
  await mkdir(outLenis, { recursive: true });
  await copyFile(join(lenis, 'dist/lenis.min.js'), join(outLenis, 'lenis.min.js'));
  await copyFile(join(lenis, 'LICENSE'), join(outLenis, 'LICENSE'));
  const gsap = join(npmDir, 'gsap/package');
  const gsapPkg = JSON.parse(await readFile(join(gsap, 'package.json'), 'utf8'));
  if (gsapPkg.version !== '3.15.0') throw new Error('gsap version mismatch: ' + gsapPkg.version);
  // The version the upstream templates ship with (byte-identical); the site's own GSAP 3.13.0 stays untouched.
  const outGsap = join(publicRoot, 'cinematic-assets/vendor/gsap-3.15.0');
  await mkdir(outGsap, { recursive: true });
  for (const f of ['gsap.min.js', 'ScrollTrigger.min.js', 'ScrollSmoother.min.js', 'SplitText.min.js']) await copyFile(join(gsap, 'dist', f), join(outGsap, f));
  return outThree;
}

export async function buildTemplates(publicRoot, npmDir, content) {
  const manifest = JSON.parse(await readFile(join(HERE, 'manifest.json'), 'utf8'));
  const vendorThree = await vendor(publicRoot, npmDir);
  const outRoot = join(publicRoot, 'design/vorlagen');
  for (const tpl of manifest.templates) {
    const out = join(outRoot, tpl.id);
    const patches = PATCHES[tpl.id] ?? [];
    const used = new Set();
    const notShipped = new Set(tpl.upstream.notShipped ?? []);
    for (const [file, hash] of Object.entries(tpl.upstream.files)) {
      const src = join(HERE, 'upstream', tpl.upstream.dir, file);
      const dest = join(out, file);
      let text = (await readVerified(src, hash)).toString('utf8');
      // kept verbatim in the repo as the reference for its replacement, but not served
      if (notShipped.has(file)) continue;
      const before = text;
      text = applyPatches(text, patches, file);
      if (text !== before) used.add(file);
      if (file.endsWith('.js')) text = rewriteSpecifiers(text, dest, vendorThree);
      await put(dest, text);
    }
    const unknown = patches.filter((p) => !(p.file in tpl.upstream.files));
    if (unknown.length) throw new Error('Patch for unknown file in ' + tpl.id + ': ' + unknown[0].file);
    for (const file of tpl.ownFiles) {
      const dest = join(out, file);
      let text = await readFile(join(HERE, tpl.id, file), 'utf8');
      if (file === 'index.html') text = renderSlots(text, tpl.id, content);
      if (/\.(m?js)$/.test(file)) text = rewriteSpecifiers(text, dest, vendorThree);
      await put(dest, text);
    }
    await copyFile(join(HERE, tpl.upstream.licenseFile), join(out, 'LICENSE-codrops.txt'));
    console.log(`V140 template ${tpl.id}: ${Object.keys(tpl.upstream.files).length} verified upstream files, ${used.size} patched, ${tpl.ownFiles.length} own files`);
  }
  for (const f of ['tpl.css', 'gate.mjs', 'brand-art.mjs']) await put(join(outRoot, 'shared', f), await readFile(join(HERE, 'shared', f)));
  await copyFile(join(HERE, 'THIRD_PARTY_NOTICES.txt'), join(outRoot, 'THIRD_PARTY_NOTICES.txt'));
  await put(join(outRoot, 'index.html'), renderSlots(await readFile(join(HERE, 'library.html'), 'utf8'), 'library', content, manifest));
  // One visible entry in the existing design catalogue; nothing else on the site changes.
  const designIndex = join(publicRoot, 'design/index.html');
  const html = await readFile(designIndex, 'utf8');
  const anchor = '<a class="cta" href="./logistics-experience.html">Logistik-Leitstand erleben</a>';
  if (html.split(anchor).length !== 2) throw new Error('Design catalogue anchor mismatch');
  await writeFile(designIndex, html.replace(anchor, anchor + '<a class="cta" href="./vorlagen/">Freie 3D-Schablonen (Open Source)</a>'));
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [publicRoot = 'public', npmDir] = process.argv.slice(2);
  if (!npmDir) throw new Error('usage: build-templates.mjs <publicRoot> <npmDir>');
  const content = JSON.parse(await readFile(join(HERE, '../refine/content.json'), 'utf8'));
  await buildTemplates(resolve(publicRoot), resolve(npmDir), content);
}
