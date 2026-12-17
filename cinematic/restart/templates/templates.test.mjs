// V140 template library tests: provenance, licences, patches, entry size rules, content slots and,
// when the site has been built (cwd = repo root), the generated pages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyPatches, rewriteSpecifiers } from './build-templates.mjs';
import { PATCHES } from './patches.mjs';
import { renderSlots, KARUSSELL_SERVICES } from './slots.mjs';
import { chooseMode } from './shared/gate.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(await readFile(join(HERE, 'manifest.json'), 'utf8'));
const content = JSON.parse(await readFile(join(HERE, '../refine/content.json'), 'utf8'));
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const PERMISSIVE = new Set(['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'CC0-1.0', 'Unlicense']);
const built = join(process.cwd(), 'public/design/vorlagen');
const isBuilt = await stat(built).then(() => true, () => false);

test('every template is pinned to a commit and a permissive licence', async () => {
  assert.equal(manifest.templates.length >= 3, true);
  for (const t of manifest.templates) {
    assert.match(t.upstream.commit, /^[0-9a-f]{40}$/, t.id);
    assert.ok(PERMISSIVE.has(t.upstream.license), t.id + ' licence ' + t.upstream.license);
    assert.ok(['lite', 'product', 'experience'].includes(t.profile), t.id);
    const licence = await readFile(join(HERE, t.upstream.licenseFile), 'utf8');
    assert.match(licence, /Permission is hereby granted, free of charge/);
    assert.match(licence, /Codrops/);
    assert.ok(t.droppedAssets.length > 0 && t.fallback && t.status, t.id);
  }
});

test('upstream files in the repo are byte-identical to the recorded hashes', async () => {
  for (const t of manifest.templates) {
    const dir = join(HERE, 'upstream', t.upstream.dir);
    const onDisk = [];
    const walk = async (d, prefix = '') => { for (const entry of await readdir(d, { withFileTypes: true })) entry.isDirectory() ? await walk(join(d, entry.name), prefix + entry.name + '/') : onDisk.push(prefix + entry.name); };
    await walk(dir);
    assert.deepEqual(onDisk.sort(), Object.keys(t.upstream.files).sort(), t.id + ': unlisted upstream file');
    for (const [file, hash] of Object.entries(t.upstream.files)) assert.equal(sha256(await readFile(join(dir, file))), hash, t.id + '/' + file);
  }
});

test('third-party notices name every repository, commit and library', async () => {
  const notices = await readFile(join(HERE, 'THIRD_PARTY_NOTICES.txt'), 'utf8');
  for (const t of manifest.templates) {
    assert.ok(notices.includes(t.upstream.repo), t.upstream.repo);
    assert.ok(notices.includes(t.upstream.commit), t.upstream.commit);
  }
  for (const lib of ['three@0.186.1', 'lenis@1.3.30', 'gsap@3.15.0']) assert.ok(notices.includes(lib), lib);
  assert.equal((notices.match(/Permission is hereby granted/g) || []).length, 5);
});

test('every documented patch applies exactly as often as declared', async () => {
  for (const t of manifest.templates) {
    for (const file of new Set((PATCHES[t.id] ?? []).map((p) => p.file))) {
      assert.ok(file in t.upstream.files, t.id + ' patches unknown ' + file);
      const text = await readFile(join(HERE, 'upstream', t.upstream.dir, file), 'utf8');
      assert.doesNotThrow(() => applyPatches(text, PATCHES[t.id], file));
    }
  }
  assert.throws(() => applyPatches('a', [{ file: 'x', find: 'b', replace: 'c', count: 1 }], 'x'), /Patch mismatch/);
});

test('booking stays a demo: no booking or payment copy survives the patches', async () => {
  const text = applyPatches(await readFile(join(HERE, 'upstream/cinema-seat-preview/js/app.js'), 'utf8'), PATCHES.kinosaal, 'js/app.js');
  assert.ok(!text.includes('Enjoy the film'));
  assert.ok(!text.includes("'Book'"));
  assert.match(text, /Keine echte Buchung/);
  assert.match(text, /from '\.\/showreel\.js'/);
});

test('bare three.js specifiers are rewritten to local vendor paths', () => {
  const code = "import * as T from 'three/webgpu';\nimport { pass } from 'three/tsl';\nimport { bloom } from 'three/addons/tsl/display/BloomNode.js';\nimport x from './local.js';\nimport * as S from './three.webgpu.min.js';";
  const out = rewriteSpecifiers(code, '/p/design/vorlagen/k/js/app.js', '/p/cinematic-assets/vendor/three-r186');
  assert.match(out, /'\.\.\/\.\.\/\.\.\/\.\.\/cinematic-assets\/vendor\/three-r186\/three\.webgpu\.js'/);
  assert.match(out, /three-r186\/three\.tsl\.js'/);
  assert.match(out, /three-r186\/addons\/tsl\/display\/BloomNode\.js'/);
  assert.match(out, /'\.\/local\.js'/);
  assert.ok(!/'three\//.test(out));
});

test('mode choice: reduced motion and missing WebGL give the 2D path, explicit choice wins', () => {
  assert.equal(chooseMode({ search: '', reducedMotion: false, webgl: true }).mode, '3d');
  assert.equal(chooseMode({ search: '', reducedMotion: true, webgl: true }).mode, '2d');
  assert.equal(chooseMode({ search: '?ansicht=3d', reducedMotion: true, webgl: true }).mode, '3d');
  assert.equal(chooseMode({ search: '?ansicht=3d', reducedMotion: false, webgl: false }).mode, '2d');
  assert.equal(chooseMode({ search: '?ansicht=2d', reducedMotion: false, webgl: true }).mode, '2d');
});

test('entry modules never import an engine statically', async () => {
  for (const t of manifest.templates) {
    const entry = await readFile(join(HERE, t.id, 'entry.mjs'), 'utf8');
    const statics = [...entry.matchAll(/^import .* from '([^']+)'/gm)].map((m) => m[1]);
    assert.deepEqual(statics.filter((s) => !s.startsWith('../shared/')), [], t.id);
    assert.match(entry, /await import\('\.\/js\//, t.id + ' lazy engine import');
  }
});

test('content slots: pages carry the service catalogue, contact CTA and escaped text', async () => {
  for (const t of manifest.templates) {
    const html = renderSlots(await readFile(join(HERE, t.id, 'index.html'), 'utf8'), t.id, content, manifest);
    assert.ok(!html.includes('<!--SLOT:'), t.id);
    assert.ok((html.match(/href="\.\.\/\.\.\/\.\.\/#kontakt"/g) || []).length >= 2, t.id + ' contact CTA in bar and 2D path');
    assert.match(html, /http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self';/);
    assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/.test(html), t.id + ' inline script');
    assert.ok(!/(src|href)="https?:/.test(html), t.id + ' remote resource');
  }
  const galerie = renderSlots(await readFile(join(HERE, 'galerie/index.html'), 'utf8'), 'galerie', content, manifest);
  assert.equal((galerie.match(/class="corridor__img"/g) || []).length, content.length * 2);
  for (const s of content) assert.ok(galerie.includes(`../../leistung-${s.id}.html`), s.id);
  const karussell = renderSlots(await readFile(join(HERE, 'karussell/index.html'), 'utf8'), 'karussell', content, manifest);
  assert.equal((karussell.match(/class="scene"/g) || []).length, KARUSSELL_SERVICES.length);
  assert.equal((karussell.match(/class="tpl-preview-cta"/g) || []).length, KARUSSELL_SERVICES.length);
  const evil = content.map((s, i) => (i ? s : { ...s, title: '<img src=x onerror=alert(1)>' }));
  assert.ok(!renderSlots('<!--SLOT:service-cards-->', 'x', evil, manifest).includes('<img src=x'));
  assert.throws(() => renderSlots('<!--SLOT:nope-->', 'x', content, manifest), /Unknown slot/);
  assert.throws(() => renderSlots('', 'x', content.slice(1), manifest), /catalogue mismatch/);
});

test('built output: pages, vendor copies, licences and the design catalogue link', { skip: !isBuilt && 'site not built' }, async () => {
  const root = join(process.cwd(), 'public');
  for (const t of manifest.templates) {
    for (const f of ['index.html', 'entry.mjs', 'LICENSE-codrops.txt']) assert.ok((await stat(join(built, t.id, f))).size > 0, t.id + '/' + f);
    for (const f of t.upstream.notShipped ?? []) await assert.rejects(stat(join(built, t.id, f)));
  }
  for (const f of ['three-r186/three.webgpu.js', 'three-r186/three.core.js', 'three-r186/three.tsl.js', 'three-r186/LICENSE', 'lenis-1.3.30/lenis.min.js', 'gsap-3.15.0/gsap.min.js', 'gsap-3.15.0/ScrollTrigger.min.js', 'gsap-3.15.0/ScrollSmoother.min.js', 'gsap-3.15.0/SplitText.min.js']) assert.ok((await stat(join(root, 'cinematic-assets/vendor', f))).size > 0, f);
  assert.ok(!(await readFile(join(root, 'cinematic-assets/vendor/three-r186/three.tsl.js'), 'utf8')).includes("'three/webgpu'"));
  const design = await readFile(join(root, 'design/index.html'), 'utf8');
  assert.equal((design.match(/href="\.\/vorlagen\/"/g) || []).length, 1);
  const home = await readFile(join(root, 'index.html'), 'utf8');
  assert.ok(!home.includes('three-r186') && !home.includes('vorlagen/'), '3D library never reaches the homepage entry');
});
