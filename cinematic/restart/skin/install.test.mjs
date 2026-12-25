import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  accentHeadline, assertPhotoFiles, baseFor, creditsSection, decorate, familyOf, findBar, footerMarkup, loadPhotos,
  MARKER, cspMode, cspAllowsImages, photoAnchor, photoMarkup, SCENE, shouldSkin, PHOTO_WIDTHS, PHOTO_FORMATS,
} from './install.mjs';
import { contrast } from '../site-factory/tokens.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const page = (body = '<p>x</p>', head = '') => `<!doctype html><html lang="de"><head>${head}</head><body>${body}</body></html>`;

const ALL = ['business/', 'programs/', 'design/', 'demo/', 'angebot/', 'site-factory/', 'design-engine/', 'frontend-studio/', 'index.html', 'frozen.html'];

test('skins platform pages, never customer demo sites, pinned templates, the homepage or CSP-restricted pages', () => {
  assert.equal(shouldSkin('business/logistik.html', page(), ALL), true);
  assert.equal(shouldSkin('programs/crm.html', page(), ALL), true);
  for (const p of ['index.html', 'frozen.html', 'frontend-studio/index.html', 'design/vorlage-barber.html', 'demo/beispiel-friseur/index.html',
    'angebot/x/index.html', 'site-factory/barber.html', 'design-engine/templates/glaze/index.html', 'design/vorlagen/a/index.html']) {
    assert.equal(shouldSkin(p, page(), ALL), false, p);
  }
  assert.equal(shouldSkin('business/x.html', page('', '<meta http-equiv="refresh" content="0;url=./">'), ALL), false);
  const strict = page('', `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">`);
  assert.equal(shouldSkin('design/leistung-web.html', strict, ALL), false);
});

test('rollout scope: pages outside the enabled families stay untouched', () => {
  assert.equal(shouldSkin('somewhere/else.html', page()), false);
  assert.equal(shouldSkin('business/index.html', page()), true);
});

test('style-only CSP gets the CSS poster universe but no script; the CSP itself is never changed', () => {
  const meta = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; img-src 'self'">`;
  const html = page('<main><nav><a>B</a></nav><header class="hero"><h1>Design trifft Funktion.</h1></header></main>', meta);
  assert.equal(cspMode(html), 'style');
  const out = decorate(html, 'design/index.html');
  assert.ok(out.includes(meta));
  assert.match(out, /skin\.css/);
  assert.doesNotMatch(out, /<script/);
  assert.match(out, /mos-universe-poster/);
  const noImg = page('<h1>Titel hier jetzt</h1><p>x</p>', `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'">`);
  assert.equal(cspAllowsImages(noImg), false);
  assert.doesNotMatch(decorate(noImg, 'programs/crm.html', { photo: { key: 'sales', alt: 'a' } }), /mos-skin-photo/, 'never a blocked image');
});

test('decorate adds tokens, universe, bar, accent headline and footer once, with depth-correct paths', () => {
  const html = page('<header><a href="../">MASCHINE<b>OS.</b></a><nav><a href="./">Lösungen</a></nav></header><main><section><h1>Warenflüsse ohne Blindflug</h1><p>x</p></section></main>',
    '<link rel="stylesheet" href="../business/business.css">');
  const out = decorate(html, 'business/logistik.html');
  assert.match(out, /<html lang="de" data-mos-skin="business">/);
  assert.match(out, /href="\.\.\/brand\/skin\/skin\.css"/);
  assert.match(out, /src="\.\.\/brand\/skin\/universe\.mjs"/);
  assert.ok(out.indexOf('skin.css') < out.indexOf('</head>'));
  assert.equal(out.match(/id="universe-canvas"/g).length, 1);
  assert.match(out, /<header class="mos-skin-bar">/);
  assert.match(out, /<h1>Warenflüsse <em class="mos-skin-accent">ohne Blindflug<\/em><\/h1>/);
  assert.equal(out.match(new RegExp(`${MARKER}-foot`, 'g')).length, 1);
  assert.equal(decorate(out, 'business/logistik.html'), out, 'idempotent');
});

test('the visual menu sidebar is never taken for the page header; app shells keep their layout', () => {
  const side = '<aside id="mos-sidebar"><header>menu</header><nav><a>x</a></nav></aside>';
  const html = page(`${side}<header class="top"><a>Brand</a></header><h1>Titel</h1>`);
  assert.equal(findBar(html), html.indexOf('<header class="top"'));
  assert.equal(findBar(page('<h1>Titel</h1><nav>late</nav>')), -1);
  const saas = decorate(page('<aside class="nav"><nav id="m"></nav></aside><main><header><span>x</span></header><h1>A B C</h1></main>'), 'saas/index.html');
  assert.doesNotMatch(saas, /mos-skin-bar/);
  assert.doesNotMatch(saas, /data-mos-skin-foot/, 'grid app shell gets no appended footer');
});

test('headline accent follows the homepage: last line after <br>, else the last two words; tagged headlines stay', () => {
  assert.equal(accentHeadline('<h1>Ihr Unternehmen.<br>Ein Arbeitsbereich.</h1>'), '<h1>Ihr Unternehmen.<br><em class="mos-skin-accent">Ein Arbeitsbereich.</em></h1>');
  assert.equal(accentHeadline('<h1>Website-Fabrik</h1>'), '<h1>Website-Fabrik</h1>');
  assert.equal(accentHeadline('<h1 class="split">A B C D</h1>'), '<h1 class="split">A B C D</h1>');
  assert.equal(accentHeadline('<h1>Weiterbildung.<br><em>Erlebbar</em></h1>'), '<h1>Weiterbildung.<br><em>Erlebbar</em></h1>');
});

test('photo band: responsive AVIF/WebP/JPEG, explicit size, lazy, credited, inserted after the hero block', () => {
  const fig = photoMarkup('../', 'office', 'Schreibtisch "hell"');
  assert.match(fig, /type="image\/avif"/);
  assert.match(fig, /type="image\/webp"/);
  assert.match(fig, /width="1600" height="900" loading="lazy" decoding="async"/);
  assert.match(fig, /alt="Schreibtisch &quot;hell&quot;"/);
  assert.match(fig, /href="\.\.\/business\/bildquellen\.html#skin-fotos"/);
  const html = page('<main><nav>n</nav><header class="hero"><h1>Titel hier jetzt</h1><p>lead</p></header><section>rest</section></main>');
  assert.equal(html.slice(photoAnchor(html) - 9, photoAnchor(html)), '</header>');
  const out = decorate(html, 'design/leistung-web.html', { photo: { key: 'web', alt: 'a' } });
  assert.ok(out.indexOf('mos-skin-photo') > out.indexOf('</header>') && out.indexOf('mos-skin-photo') < out.indexOf('<section>rest'));
  const menuThumbs = page('<aside id="mos-sidebar"><img class="mx-thumb" src="../menu-assets/photos/svc-web-t.webp"></aside><section><h1>Titel hier jetzt</h1></section>');
  assert.match(decorate(menuThumbs, 'functions/fall-landing.html', { photo: { key: 'web', alt: 'a' } }), /mos-skin-photo/, 'menu thumbnails do not count');
  const withPhoto = page('<h1>T</h1><picture><img src="x.jpg"></picture>');
  assert.doesNotMatch(decorate(withPhoto, 'business/a.html', { photo: { key: 'web', alt: 'a' } }), /mos-skin-photo/);
});

test('family attribute scopes family rules', () => {
  assert.equal(familyOf('programs/crm.html', '<link rel="stylesheet" href="./programs.css">'), 'programs');
  assert.equal(familyOf('design/media-studio.html', '<link rel="stylesheet" href="../programs/programs.css">'), 'programs');
  assert.equal(familyOf('design/leistung-web.html', '<link rel="stylesheet" href="./design.css">'), 'library');
  assert.equal(familyOf('uebersicht.html', ''), 'root');
  assert.equal(baseFor('a/b/c.html'), '../../');
});

test('footer links stay inside the platform and resolve relative to the page', () => {
  const f = footerMarkup('../');
  for (const href of f.match(/href="[^"]+"/g)) assert.match(href, /^href="\.\.\//);
  assert.doesNotMatch(f, /https?:/);
});

test('every mapped page photo exists in all widths and formats and has a complete free licence record', () => {
  const m = loadPhotos();
  assertPhotoFiles(m, m.pages);
  const free = /^(CC0 1\.0|Unsplash License|Pexels License)$/;
  for (const [key, p] of Object.entries(m.photos)) {
    for (const f of ['title', 'author', 'license', 'licenseUrl', 'source', 'alt', 'downloaded', 'sha256']) assert.ok(p[f], `${key}.${f}`);
    assert.match(p.license, free, key);
    assert.match(p.source, /^https:\/\//, key);
    for (const w of PHOTO_WIDTHS) for (const ext of PHOTO_FORMATS) {
      const file = join(HERE, 'photos', `${key}-${w}.${ext}`);
      assert.ok(existsSync(file), file);
      assert.ok(readFileSync(file).length < (w === 1600 ? 420_000 : 160_000), `${key}-${w}.${ext} too large`);
    }
  }
  assert.match(creditsSection(m), /id="skin-fotos"/);
});

test('scene and token contrast: homepage palette, calmer budget, AA text pairs', () => {
  assert.equal(SCENE.palette.space, '#07080b');
  assert.equal(SCENE.palette.dust, '#ff6a2b');
  assert.ok(SCENE.maxFps <= 30 && SCENE.maxDpr <= 1.25);
  assert.ok(contrast('#f4f5f7', '#07080b') >= 4.5);
  assert.ok(contrast('#b9bdc6', '#07080b') >= 4.5);
  assert.ok(contrast('#ff9a5c', '#07080b') >= 4.5);
  assert.ok(contrast('#1a0800', '#ff6a2b') >= 4.5, 'button ink on accent');
});

test('skin.css keeps motion compositor-only and honours reduced motion', () => {
  const css = readFileSync(join(HERE, 'skin.css'), 'utf8');
  const transitions = css.match(/transition:[^;}]+/g) || [];
  for (const t of transitions) assert.doesNotMatch(t, /\b(width|height|top|left|margin|padding)\b/, t);
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /prefers-reduced-motion:no-preference/);
});

// Avelune is an exact asset-isolated demo; do not broaden the exclusion to arbitrary prospect pages.
test('only the four named Avelune pages are excluded from generic platform skin',()=>{
 const root='frontend-studio/prospect/avelune/';
 for(const name of ['index.html','leistungen.html','beratung.html','ergebnis.html']){
  const html=readFileSync(join(HERE,'../design-engine/studio/avelune',name),'utf8');
  assert.equal(cspMode(html),'style');assert.equal(shouldSkin(root+name,html),false,name);
 }
 const otherwiseSkinnable=page('', '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'self\'">');
 assert.equal(shouldSkin(root+'other.html',otherwiseSkinnable),true);
 assert.equal(shouldSkin('frontend-studio/prospect/avelune-other/index.html',otherwiseSkinnable),true);
 assert.equal(shouldSkin('frontend-studio/prospect/index.html',otherwiseSkinnable),true);
});
// Camedia is an exact asset-isolated demo; do not broaden the exclusion to arbitrary prospect pages.
test('only the four named Camedia pages are excluded from generic platform skin',()=>{
 const root='frontend-studio/prospect/camedia/';
 for(const name of ['index.html','audit.html','intent.html','report.html']){
  const html=readFileSync(join(HERE,'../design-engine/studio/camedia',name),'utf8');
  assert.equal(cspMode(html),'style');assert.equal(shouldSkin(root+name,html),false,name);
 }
 const otherwiseSkinnable=page('', '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'self\'">');
 assert.equal(shouldSkin(root+'other.html',otherwiseSkinnable),true);
 assert.equal(shouldSkin('frontend-studio/prospect/camedia-other/index.html',otherwiseSkinnable),true);
 assert.equal(shouldSkin('frontend-studio/prospect/index.html',otherwiseSkinnable),true);
});
