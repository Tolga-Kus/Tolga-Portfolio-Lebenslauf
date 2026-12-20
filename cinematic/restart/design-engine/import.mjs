// #745 P0 importer (developer tool, needs network; the site build never runs it).
// Verifies every pinned source tarball, copies the templates and effects into vendor/, and replaces every external
// request with a self-hosted file: Unsplash photos, Google font files, Adobe Typekit fonts (-> free OFL fonts).
// Usage: node cinematic/restart/design-engine/import.mjs <dir-with-tarballs>
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const VENDOR = join(HERE, 'vendor');
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36';

const PHOTO = /https:\/\/images\.unsplash\.com\/[^"'\s)<>]+/g;
const FONT = /https:\/\/fonts\.gstatic\.com\/[^"'\s)<>]+\.woff2/g;

export const decodeAmp = (url) => url.replaceAll('&amp;', '&');
export const photoName = (url) => {
  const id = /photo-[0-9a-z-]+/.exec(url)?.[0];
  if (!id) throw Error('not an Unsplash photo URL: ' + url);
  const w = /[?&;]w=(\d+)/.exec(decodeAmp(url))?.[1] ?? 'x';
  return `${id}-w${w}.webp`;
};
export const fontName = (url) => {
  const parts = new URL(url).pathname.split('/').filter(Boolean); // s/<family>/<ver>/<file>.woff2
  if (parts.length < 4) throw Error('unexpected font URL: ' + url);
  return `${parts[1]}-${parts[2]}-${createHash('sha256').update(url).digest('hex').slice(0, 10)}.woff2`;
};

// Every URL the page would request from another origin (anchors are navigation, not requests).
export function externalRequests(html) {
  const found = new Set();
  for (const m of html.matchAll(/<(?:img|script|source|video|audio|iframe)\b[^>]*\bsrc="(https?:)?\/\/[^"]+"/gi)) found.add(m[0]);
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) if (/href="(https?:)?\/\//i.test(m[0])) found.add(m[0]);
  for (const m of html.matchAll(/url\(\s*['"]?(https?:)?\/\/[^)]+\)/gi)) found.add(m[0]);
  for (const m of html.matchAll(/\b(?:srcset|poster)="[^"]*(https?:)?\/\/[^"]*"/gi)) found.add(m[0]);
  return [...found];
}

// Pure rewrite: url -> local path, and the hints that only served the third-party origin are dropped.
export function rewrite(html, map) {
  let out = html.replace(/<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com"[^>]*>\n?/g, '');
  for (const [url, local] of Object.entries(map)) out = out.replaceAll(url, local);
  return out;
}

const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

async function download(url, to, accept) {
  if (existsSync(to)) return;
  const res = await fetch(decodeAmp(url), { headers: { 'user-agent': UA, accept } });
  if (!res.ok) throw Error(`${res.status} ${url}`);
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, Buffer.from(await res.arrayBuffer()));
}

function extract(tarball, lock) {
  if (sha256(tarball) !== lock.sha256) throw Error(`${basename(tarball)}: sha256 differs from sources.lock.json`);
  const tmp = mkdtempSync(join(tmpdir(), 'de-import-'));
  execFileSync('tar', ['-xzf', tarball, '-C', tmp]);
  const [root] = readdirSync(tmp);
  if (!root.endsWith(lock.commit.slice(0, 7))) throw Error(`${basename(tarball)}: archive is not commit ${lock.commit}`);
  return join(tmp, root);
}

async function importTemplate(src, lock, fonts) {
  const dest = join(VENDOR, 'templates', lock.id);
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(join(dest, 'img'), { recursive: true });
  const html = readFileSync(join(src, 'index.html'), 'utf8');
  const map = {};
  for (const url of new Set(html.match(PHOTO) ?? [])) {
    const name = photoName(url);
    await download(url, join(dest, 'img', name), 'image/webp');
    map[url] = `img/${name}`;
  }
  for (const url of new Set(html.match(FONT) ?? [])) {
    const name = fontName(url);
    await download(url, join(VENDOR, 'fonts', name), 'font/woff2');
    map[url] = `../../fonts/${name}`;
    fonts[url] = name;
  }
  const out = rewrite(html, map);
  const left = externalRequests(out);
  if (left.length) throw Error(`${lock.id}: external requests left: ${left.join(' | ')}`);
  writeFileSync(join(dest, 'index.html'), out);
  for (const f of ['LICENSE', 'CREDITS.md', 'AGENTS.md']) cpSync(join(src, f), join(dest, f));
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '60', '-Z', '900', join(src, 'previews/desktop.png'), '--out', join(dest, 'preview.jpg')], { stdio: 'ignore' });
  return { id: lock.id, photos: Object.keys(map).filter((u) => u.includes('unsplash')).length };
}

// Adobe Typekit fonts may not be redistributed; each family is mapped to a free OFL font already imported above.
export const TYPEKIT_SWAP = {
  'grid-preview': { dystopian: 'Mozilla Headline', tenon: 'Instrument Sans' },
  'column-scroll': { 'meno-banner': 'Source Serif 4', 'nimbus-sans': 'Host Grotesk' },
};

export function aliasFaces(fontCss, swap) {
  const faces = fontCss.match(/@font-face\s*{[^}]*}/g) ?? [];
  const out = [];
  for (const [alias, family] of Object.entries(swap)) {
    const own = faces.filter((f) => f.includes(`'${family}'`));
    if (!own.length) throw Error(`no imported faces for ${family}`);
    for (const f of own) out.push(f.replace(`'${family}'`, `'${alias}'`));
  }
  return out.join('\n');
}

function importEffect(src, lock, fontCss) {
  const dest = join(VENDOR, 'effects', lock.id);
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  const dist = join(src, 'dist');
  let html = readFileSync(join(dist, 'index.html'), 'utf8').replace(/(href|src)="\//g, '$1="');
  html = html.replace(/<link rel="stylesheet" href="https:\/\/use\.typekit\.net\/[^"]+">/, '<link rel="stylesheet" href="fonts.css">');
  writeFileSync(join(dest, 'fonts.css'), aliasFaces(fontCss, TYPEKIT_SWAP[lock.id]));
  const left = externalRequests(html);
  if (left.length) throw Error(`${lock.id}: external requests left: ${left.join(' | ')}`);
  writeFileSync(join(dest, 'index.html'), html);
  const wanted = new Set([...html.matchAll(/(?:href|src)="([^"#:]+)"/g)].map((m) => m[1]));
  for (const css of [...wanted].filter((f) => f.endsWith('.css') && f !== 'fonts.css')) {
    for (const m of readFileSync(join(dist, css), 'utf8').matchAll(/url\(["']?([^"')]+)["']?\)/g)) wanted.add(m[1]);
  }
  for (const m of html.matchAll(/url\(["']?([^"')]+)["']?\)/g)) wanted.add(m[1]);
  for (const f of wanted) if (f !== 'fonts.css' && !f.startsWith('data:')) cpSync(join(dist, f), join(dest, f));
  cpSync(join(src, 'LICENSE'), join(dest, 'LICENSE'));
  return { id: lock.id, files: wanted.size };
}

async function main(dir) {
  const lock = JSON.parse(readFileSync(join(HERE, 'sources.lock.json'), 'utf8'));
  const fonts = {};
  const report = [];
  for (const s of lock.sources.filter((x) => x.kind === 'template')) {
    report.push(await importTemplate(extract(join(dir, s.tarball), s), s, fonts));
  }
  // One stylesheet with every imported face, pointing at the shared fonts folder (used by effects + studio).
  const fontCss = lock.sources
    .filter((x) => x.kind === 'template')
    .map((s) => readFileSync(join(VENDOR, 'templates', s.id, 'index.html'), 'utf8').match(/@font-face\s*{[^}]*}/g) ?? [])
    .flat()
    .filter((f, i, all) => all.indexOf(f) === i)
    .join('\n');
  for (const s of lock.sources.filter((x) => x.kind === 'effect')) report.push(importEffect(extract(join(dir, s.tarball), s), s, fontCss));
  console.log(JSON.stringify({ imported: report, fonts: Object.keys(fonts).length }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) throw Error('usage: node import.mjs <dir-with-tarballs>');
  await main(process.argv[2]);
}
