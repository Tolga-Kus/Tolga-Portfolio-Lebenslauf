// Installs the shared platform scroll (Frontend-Studio Lenis feel + reading-progress line) into every
// generated platform page. Pages with their own scroll/3D engine or pinned upstream sources are skipped.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const FILES = ['platform-scroll.mjs', 'platform-scroll.css'];
export const MARKER = 'data-mos-platform-scroll';
const LENIS_RUNTIME = 'cinematic-assets/tsrow/lenis.min.js';

// Pinned upstream sources, 3D experiences and pages that already run their own scroll engine.
export const SKIP_PREFIXES = Object.freeze(['frontend-studio/', 'design-engine/', 'design/vorlagen/', 'cinematic-assets/', 'lumen-assets/', 'visitor-ai/pdfjs/']);
export const SKIP_PAGES = Object.freeze(['index.html']);
const OWN_ENGINE = /lenis(\.min)?\.js|locomotive|data-scroll-container|ScrollSmoother/i;

// A page's own Content-Security-Policy is never weakened: the shared files are installed only where
// it already allows same-origin scripts and styles (or where the page has no CSP meta at all).
export function cspAllowsSelf(html) {
  const meta = html.match(/<meta[^>]+http-equiv=["']Content-Security-Policy["'][^>]*>/i);
  if (!meta) return true;
  const content = (meta[0].match(/content=(?:"([^"]*)"|'([^']*)')/i) || []).slice(1).find((v) => v !== undefined) || '';
  const directives = new Map(content.split(';').map((d) => d.trim().split(/\s+/)).filter((d) => d[0]).map(([k, ...v]) => [k.toLowerCase(), v]));
  const allows = (name) => (directives.get(name) || directives.get('default-src') || ["'self'"]).includes("'self'");
  return allows('script-src') && allows('style-src');
}

export function shouldInstall(relPath, html) {
  const p = relPath.split(sep).join('/');
  if (SKIP_PAGES.includes(p)) return false;
  if (SKIP_PREFIXES.some((prefix) => p.startsWith(prefix))) return false;
  if (!/<\/head>/i.test(html) || !/<html[\s>]/i.test(html)) return false;
  if (!cspAllowsSelf(html)) return false;
  if (/<meta[^>]+http-equiv=["']refresh["']/i.test(html)) return false; // redirect stubs
  return !OWN_ENGINE.test(html);
}

export function tagsFor(relPath) {
  const depth = relPath.split(sep).join('/').split('/').length - 1;
  const base = depth === 0 ? './' : '../'.repeat(depth);
  return `<link rel="stylesheet" href="${base}brand/scroll/platform-scroll.css" ${MARKER}>`
    + `<script type="module" src="${base}brand/scroll/platform-scroll.mjs" ${MARKER}></script>`;
}

export function injectTags(html, relPath) {
  if (html.includes(MARKER)) return html;
  const at = html.search(/<\/head>/i);
  if (at < 0) throw Error(`${relPath}: no </head>`);
  return html.slice(0, at) + tagsFor(relPath) + html.slice(at);
}

function* htmlFiles(dir, root = dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) yield* htmlFiles(full, root);
    else if (name.endsWith('.html')) yield relative(root, full);
  }
}

export function install(publicDir) {
  if (!existsSync(join(publicDir, LENIS_RUNTIME))) throw Error(`${LENIS_RUNTIME} missing: build-tsrow.sh must run first`);
  mkdirSync(join(publicDir, 'brand/scroll'), { recursive: true });
  for (const file of FILES) copyFileSync(join(HERE, file), join(publicDir, 'brand/scroll', file));
  const installed = [];
  for (const rel of htmlFiles(publicDir)) {
    const file = join(publicDir, rel);
    const html = readFileSync(file, 'utf8');
    if (!shouldInstall(rel, html)) continue;
    const next = injectTags(html, rel);
    if (next !== html) writeFileSync(file, next);
    installed.push(rel);
  }
  return installed;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pages = install(process.argv[2] || 'public');
  console.log(`platform-scroll: installed on ${pages.length} pages`);
}
