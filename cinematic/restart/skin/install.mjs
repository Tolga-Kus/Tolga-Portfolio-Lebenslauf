// Platform skin (owner 23.12.2026: "jede Seite soll das gleiche Design wie die Home-Seite haben").
// One shared layer, applied to every platform page by the build instead of copy-paste per page:
//   - homepage design tokens (colour, type, buttons, form fields, focus) remapped onto each page family's own variables
//   - the homepage universe background (planet with ring, stars, accent dust; raw WebGL from the universe template,
//     CSS poster fallback for reduced motion / weak devices / no WebGL)
//   - the homepage glass header treatment and the homepage footer with the large wordmark
//   - a self-hosted, licence-verified photo band (AVIF/WebP/JPEG, explicit size, lazy) on pages without a photo
// Pages keep their content, scripts and tools. Customer demo sites, pinned upstream templates and pages whose own CSP
// does not allow same-origin assets are left alone (a page's CSP is never weakened).
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cspAllowsSelf } from '../scroll/install.mjs';
import { mix } from '../universe-template/theme.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const RUNTIME = join(HERE, '../universe-template/runtime');
export const MARKER = 'data-mos-skin';
export const OUT_DIR = 'brand/skin';
export const PHOTO_WIDTHS = Object.freeze([800, 1600]);
export const PHOTO_SIZE = Object.freeze({ width: 1600, height: 900 });
export const PHOTO_FORMATS = Object.freeze(['avif', 'webp', 'jpg']);

// Homepage tokens (lumen-assets/style.css :root) — the single source for the scene palette below and skin.css.
export const HOME = Object.freeze({ bg: '#07080b', accent: '#ff6a2b', accent2: '#ff9a5c' });
export const SCENE = Object.freeze({
  seed: 412, density: 0.75, speed: 0.7, planetScale: 0.2, ring: true, maxFps: 30, maxDpr: 1.25,
  palette: Object.freeze({
    space: HOME.bg, planet: mix(HOME.accent, '#101018', 0.55), light: mix(HOME.accent, '#ffffff', 0.25),
    ring: mix(HOME.accent, '#ffffff', 0.55), dust: HOME.accent,
  }),
});

// Not platform pages: customer demo websites with their own brand, pinned upstream templates, the homepage itself
// and its frozen copy, and the Frontend-Studio showroom (licensed upstream frontend that defines its own look).
export const SKIP_PREFIXES = Object.freeze([
  'design-engine/', 'design/vorlagen/', 'frontend-studio/jarvis/sources/', 'cinematic-assets/', 'lumen-assets/',
  'visitor-ai/', 'angebot/', 'demo/beispiel-', 'design/vorlage-', 'menu-assets/', 'brand/',
]);
export const SKIP_PAGES = Object.freeze([
  'index.html', 'frozen.html', 'frontend-studio/index.html', 'design/architecture-night-city.html',
  'site-factory/barber.html', 'site-factory/handwerk.html', 'site-factory/praxis.html',
  // Exact independent cinematic bundle pages: keep their reviewed HTML and local asset manifest intact.
  'frontend-studio/prospect/avelune/index.html', 'frontend-studio/prospect/avelune/leistungen.html',
  'frontend-studio/prospect/avelune/beratung.html', 'frontend-studio/prospect/avelune/ergebnis.html',
  'frontend-studio/prospect/camedia/index.html', 'frontend-studio/prospect/camedia/audit.html',
  'frontend-studio/prospect/camedia/intent.html', 'frontend-studio/prospect/camedia/report.html',
]);
// Rollout scope, page families in the order they were brought onto the skin (one wave per commit).
export const SCOPE = Object.freeze(['business/', 'uebersicht.html', 'overview.html', 'funnel-v52.html', 'functions/', 'programs/', 'design/',
  'customer/', 'saas/', 'jarvis/', 'lab/', 'demo/index.html', 'frontend-studio/prospect/', 'frontend-studio/jarvis/index.html']);
const inScope = (p, scope) => scope.some((s) => (s.endsWith('/') ? p.startsWith(s) : p === s));

// App shells whose first header/nav is part of a fixed application layout: skin colours only, no bar restyle.
export const NO_BAR = Object.freeze(['saas/index.html', 'functions/index.html', 'functions/control/index.html', 'demos/maschine-os/index.html', 'customer/index.html']);
// Full-height application layouts where an appended footer would become a grid cell.
export const NO_FOOTER = Object.freeze(['saas/index.html', 'customer/index.html', 'functions/control/index.html', 'jarvis/index.html', 'frontend-studio/jarvis/index.html']);

const norm = (rel) => rel.split(sep).join('/');

export function shouldSkin(relPath, html, scope = SCOPE) {
  const p = norm(relPath);
  if (!inScope(p, scope) || SKIP_PAGES.includes(p) || SKIP_PREFIXES.some((prefix) => p.startsWith(prefix))) return false;
  if (!/<\/head>/i.test(html) || !/<body[\s>]/i.test(html)) return false;
  if (/<meta[^>]+http-equiv=["']refresh["']/i.test(html)) return false;
  return cspMode(html) !== 'none';
}

function cspDirectives(html) {
  const meta = html.match(/<meta[^>]+http-equiv=["']Content-Security-Policy["'][^>]*>/i);
  if (!meta) return null;
  const content = (meta[0].match(/content="([^"]*)"/i) || [])[1] || '';
  return new Map(content.split(';').map((x) => x.trim().split(/\s+/)).filter((x) => x[0]).map(([k, ...v]) => [k.toLowerCase(), v]));
}

/** Photos only where the page's own CSP already allows same-origin images. */
export function cspAllowsImages(html) {
  const d = cspDirectives(html);
  return !d || (d.get('img-src') || d.get('default-src') || ["'self'"]).includes("'self'");
}

/** 'full' (same-origin script + style allowed), 'style' (only same-origin style: CSS poster, no WebGL), or 'none'. */
export function cspMode(html) {
  if (cspAllowsSelf(html)) return 'full';
  const d = cspDirectives(html) || new Map();
  return (d.get('style-src') || d.get('default-src') || []).includes("'self'") ? 'style' : 'none';
}

/** Page family, used by skin.css to scope family-specific rules (e.g. html[data-mos-skin=programs]). */
export function familyOf(relPath, html) {
  if (/href="[^"]*programs\.css"/.test(html)) return 'programs';
  if (/href="[^"]*design\/design\.css"|href="\.\/design\.css"/.test(html)) return 'library';
  const p = norm(relPath);
  return p.includes('/') ? p.split('/')[0] : 'root';
}

export const baseFor = (relPath) => {
  const depth = norm(relPath).split('/').length - 1;
  return depth === 0 ? './' : '../'.repeat(depth);
};

export function headTags(base, mode = 'full') {
  const css = `<link rel="stylesheet" href="${base}${OUT_DIR}/skin.css" ${MARKER}-asset>`;
  return mode === 'full' ? css + `<script type="module" src="${base}${OUT_DIR}/universe.mjs" ${MARKER}-asset></script>` : css;
}

export function universeMarkup(mode = 'full') {
  const poster = `<div class="mos-universe" aria-hidden="true" data-crew-ignore><div class="mos-universe-poster"></div>`;
  if (mode !== 'full') return poster + '</div>';
  return poster + `<canvas id="universe-canvas" width="1" height="1"></canvas></div>`
    + `<script type="application/json" id="universe-scene">${JSON.stringify(SCENE)}</script>`;
}

export function footerMarkup(base) {
  const links = [
    ['', 'Startseite'], ['uebersicht.html', 'Alles auf einen Blick'], ['business/', 'Lösungen'],
    ['programs/', 'Programme'], ['business/bildquellen.html', 'Bildquellen'], ['#kontakt', 'Projekt anfragen'],
  ].map(([href, label]) => `<a href="${base}${href}">${label}</a>`).join('');
  return `<footer class="mos-skin-foot" ${MARKER}-foot><div class="mos-skin-foot-in">`
    + `<a class="mos-skin-foot-brand" href="${base}">MASCHINE OS</a><nav aria-label="Fußzeile">${links}</nav>`
    + `<p>Software · KI · kontrollierte Automatisierung · alle Fotos sind Symbolbilder</p></div>`
    + `<div class="mos-skin-wordmark" aria-hidden="true">MASCHINE OS</div></footer>`;
}

export function photoMarkup(base, key, alt) {
  const dir = `${base}${OUT_DIR}/photos/${key}`;
  const set = (ext) => PHOTO_WIDTHS.map((w) => `${dir}-${w}.${ext} ${w}w`).join(', ');
  const sizes = '(max-width: 760px) 100vw, min(1180px, 92vw)';
  return `<figure class="mos-skin-photo" ${MARKER}-photo><picture>`
    + `<source type="image/avif" srcset="${set('avif')}" sizes="${sizes}">`
    + `<source type="image/webp" srcset="${set('webp')}" sizes="${sizes}">`
    + `<img src="${dir}-${PHOTO_WIDTHS[0]}.jpg" srcset="${set('jpg')}" sizes="${sizes}" alt="${escapeAttr(alt)}" `
    + `width="${PHOTO_SIZE.width}" height="${PHOTO_SIZE.height}" loading="lazy" decoding="async"></picture>`
    + `<figcaption>Symbolfoto · <a href="${base}business/bildquellen.html#skin-fotos">Bildnachweis</a></figcaption></figure>`;
}

const escapeAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function addAttr(html, tagStart, attr) {
  const end = html.indexOf('>', tagStart);
  return html.slice(0, end) + ` ${attr}` + html.slice(end);
}

function addClass(html, tagStart, cls) {
  const end = html.indexOf('>', tagStart);
  const tag = html.slice(tagStart, end);
  const m = tag.match(/\sclass="([^"]*)"/);
  if (!m) return html.slice(0, end) + ` class="${cls}"` + html.slice(end);
  const at = tagStart + m.index + m[0].length - 1;
  return html.slice(0, at) + ` ${cls}` + html.slice(at);
}

// Strip the visual menu (homepage sidebar) so its own header/nav are never mistaken for the page header.
function sidebarRange(html) {
  const start = html.search(/<aside[^>]*id="mos-sidebar"/);
  if (start < 0) return null;
  const end = html.indexOf('</aside>', start);
  return end < 0 ? null : [start, end + 8];
}

/** First <header>/<nav> of the page body that comes before the first <h1> (outside the visual menu). */
export function findBar(html) {
  const body = html.search(/<body[\s>]/i);
  const h1 = html.indexOf('<h1', body);
  const side = sidebarRange(html);
  const re = /<(header|nav)[\s>]/gi;
  re.lastIndex = body;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    if (h1 >= 0 && m.index > h1) return -1;
    if (side && m.index >= side[0] && m.index < side[1]) continue;
    if (html.lastIndexOf('<aside', m.index) > html.lastIndexOf('</aside>', m.index)) continue;
    return m.index;
  }
  return -1;
}

/** Homepage headline signature: the last line (after <br>) or the last two words in the italic serif accent. */
export function accentHeadline(html) {
  return html.replace(/<h1>([^<]*(?:<br\s*\/?>[^<]*)?)<\/h1>/, (whole, inner) => {
    const br = inner.match(/^(.*<br\s*\/?>)(\s*)(\S[^<]*)$/);
    if (br) return `<h1>${br[1]}${br[2]}<em class="mos-skin-accent">${br[3]}</em></h1>`;
    const words = inner.trim().split(/\s+/);
    if (words.length < 3) return whole;
    const tail = words.slice(-2).join(' ');
    return `<h1>${words.slice(0, -2).join(' ')} <em class="mos-skin-accent">${tail}</em></h1>`;
  });
}

/** Insertion point for the photo band: after the hero block that holds the first <h1>. */
export function photoAnchor(html) {
  const h1 = html.indexOf('<h1');
  if (h1 < 0) return -1;
  const rest = html.slice(h1);
  let close = rest.search(/<\/(header|section)>/);
  if (close < 0) close = rest.search(/<\/p>/);
  if (close < 0) return -1;
  return html.indexOf('>', h1 + close) + 1;
}

/** True when the page content (not the visual menu with its thumbnails) already shows a photo. */
export function hasPhoto(html) {
  const side = sidebarRange(html);
  const content = side ? html.slice(0, side[0]) + html.slice(side[1]) : html;
  return /<picture[\s>]/i.test(content) || /<img[^>]+src="[^"]*(menu-assets\/photos|business\/photos)\/[a-z-]+(?<!-t)\.(webp|jpg)"/i.test(content);
}

export function decorate(html, relPath, { photo } = {}) {
  if (html.includes(`${MARKER}-asset`)) return html;
  const rel = norm(relPath);
  const base = baseFor(rel);
  let out = html;
  const htmlTag = out.search(/<html[\s>]/i);
  out = addAttr(out, htmlTag, `${MARKER}="${familyOf(rel, html)}"`);
  const head = out.search(/<\/head>/i);
  const mode = cspMode(html);
  out = out.slice(0, head) + headTags(base, mode) + out.slice(head);
  if (!out.includes('id="universe-canvas"')) {
    const bodyEnd = out.indexOf('>', out.search(/<body[\s>]/i)) + 1;
    out = out.slice(0, bodyEnd) + universeMarkup(mode) + out.slice(bodyEnd);
  }
  if (!NO_BAR.includes(rel)) {
    const bar = findBar(out);
    if (bar >= 0) out = addClass(out, bar, 'mos-skin-bar');
  }
  out = accentHeadline(out);
  if (photo && !hasPhoto(out) && cspAllowsImages(html)) {
    const at = photoAnchor(out);
    if (at > 0) out = out.slice(0, at) + photoMarkup(base, photo.key, photo.alt) + out.slice(at);
  }
  if (!NO_FOOTER.includes(rel)) {
    const end = out.lastIndexOf('</body>');
    if (end < 0) throw Error(`${rel}: no </body>`);
    out = out.slice(0, end) + footerMarkup(base) + out.slice(end);
  }
  return out;
}

function* htmlFiles(dir, root = dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) yield* htmlFiles(full, root);
    else if (name.endsWith('.html')) yield relative(root, full);
  }
}

export function loadPhotos() {
  return JSON.parse(readFileSync(join(HERE, 'photos.json'), 'utf8'));
}

/** Every photo the page map names must exist in all formats and widths, or the build fails. */
export function assertPhotoFiles(manifest, pages, dir = join(HERE, 'photos')) {
  const missing = [];
  for (const key of new Set(Object.values(pages))) {
    if (!manifest.photos[key]) { missing.push(`${key} (no manifest entry)`); continue; }
    for (const w of PHOTO_WIDTHS) for (const ext of PHOTO_FORMATS) {
      if (!existsSync(join(dir, `${key}-${w}.${ext}`))) missing.push(`${key}-${w}.${ext}`);
    }
  }
  if (missing.length) throw Error(`skin: missing photos: ${missing.join(', ')}`);
}

export function creditsSection(manifest) {
  const rows = Object.entries(manifest.photos).map(([key, p]) => `<li id="skin-foto-${key}"><strong>${escapeAttr(p.title)}</strong> – `
    + `${escapeAttr(p.author)} · <a href="${p.licenseUrl}">${p.license}</a> · <a href="${p.source}">Quelle</a>`
    + (p.origin ? ` (<a href="${p.origin}">Original</a>)` : '') + ` · abgerufen am ${p.downloaded}</li>`).join('');
  return `<section id="skin-fotos" ${MARKER}-credits><h2>Fotos der Plattformseiten</h2><p>Symbolbilder, kein Kundenprojekt. `
    + `Bildausschnitt 16:9, verkleinert, als AVIF/WebP/JPEG selbst gehostet.</p><ul>${rows}</ul></section>`;
}

function addCredits(publicDir, manifest) {
  const file = join(publicDir, 'business/bildquellen.html');
  if (!existsSync(file)) throw Error('skin: business/bildquellen.html missing');
  const html = readFileSync(file, 'utf8');
  if (html.includes(`${MARKER}-credits`)) return;
  const at = html.lastIndexOf('</main>');
  if (at < 0) throw Error('skin: bildquellen has no </main>');
  writeFileSync(file, html.slice(0, at) + creditsSection(manifest) + html.slice(at));
}

export function install(publicDir) {
  const manifest = loadPhotos();
  assertPhotoFiles(manifest, manifest.pages);
  const out = join(publicDir, OUT_DIR);
  mkdirSync(join(out, 'photos'), { recursive: true });
  copyFileSync(join(HERE, 'skin.css'), join(out, 'skin.css'));
  for (const f of ['universe.mjs', 'mode.mjs']) copyFileSync(join(RUNTIME, f), join(out, f));
  for (const f of readdirSync(join(HERE, 'photos'))) copyFileSync(join(HERE, 'photos', f), join(out, 'photos', f));
  addCredits(publicDir, manifest);
  const skinned = [];
  for (const rel of htmlFiles(publicDir)) {
    const file = join(publicDir, rel);
    const html = readFileSync(file, 'utf8');
    if (!shouldSkin(rel, html)) continue;
    const key = manifest.pages[norm(rel)];
    const photo = key ? { key, alt: manifest.photos[key].alt } : null;
    const next = decorate(html, rel, { photo });
    if (next !== html) writeFileSync(file, next);
    skinned.push(norm(rel));
  }
  return skinned;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pages = install(process.argv[2] || 'public');
  console.log(`platform-skin: homepage design on ${pages.length} pages`);
}
