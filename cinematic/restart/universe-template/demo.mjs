// Live demo writer + CLI. Writes a self-contained, unpublished demo folder <out>/<slug>/ (index.html, manifest.json,
// assets/ with the universe runtime and the vendored cursor-crew incl. MIT licence) and an overview <out>/index.html.
// Nothing is fetched and nothing is published: the operator / Maschine OS chain passes in already-fetched HTML.
//
//   node cinematic/restart/universe-template/demo.mjs --samples [--out public/demo]
//   node cinematic/restart/universe-template/demo.mjs --profile p.json [--site-html saved.html --site-url https://…]
//        [--trends trends.json] [--out public/demo] [--generated-at 2026-12-23T00:00:00Z]
import { copyFileSync, mkdirSync, readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fill } from './fill.mjs';
import { extractFromHtml, mergeProfile } from './extract.mjs';
import { esc, CSP, BANNER } from './render.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const CREW = join(HERE, '..', 'crew');
export const ASSETS = Object.freeze([
  [join(HERE, 'runtime/universe.css'), 'universe.css'],
  [join(HERE, 'runtime/universe.mjs'), 'universe.mjs'],
  [join(HERE, 'runtime/mode.mjs'), 'mode.mjs'],
  [join(HERE, 'runtime/crew.mjs'), 'crew.mjs'],
  [join(CREW, 'mobile.mjs'), 'crew-mobile.mjs'],
  [join(CREW, 'mobile.css'), 'crew-mobile.css'],
  [join(CREW, 'vendor/index.js'), 'vendor/cursor-crew/index.js'],
  [join(CREW, 'vendor/chunk-Y3UOZC6C.js'), 'vendor/cursor-crew/chunk-Y3UOZC6C.js'],
  [join(CREW, 'vendor/LICENSE'), 'vendor/cursor-crew/LICENSE'],
]);
export const SAMPLES = Object.freeze(['friseur', 'handwerk', 'praxis']);
const NOTICE = `Universe-Vorlage (universe-cursor-crew) – Lizenzhinweise
- Vorlage, Universum-Szene (eigenes WebGL, keine Bibliothek), Styles und Füll-Logik: eigener Code des Repos Tolga-Portfolio-Lebenslauf.
- cursor-crew 0.1.1, MIT License, Copyright (c) 2026 Alexander Gadin – vollständiger Text: vendor/cursor-crew/LICENSE.
- Keine Schriften, Bilder oder Skripte von Drittservern; keine Netzwerkzugriffe zur Laufzeit.
`;

const SAFE_SLUG = /^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$/;

export function writeDemo(outDir, { html, manifest }) {
  if (!SAFE_SLUG.test(manifest.slug)) throw Error('unsicherer slug');
  const dir = join(outDir, manifest.slug);
  mkdirSync(join(dir, 'assets/vendor/cursor-crew'), { recursive: true });
  for (const [from, to] of ASSETS) copyFileSync(from, join(dir, 'assets', to));
  writeFileSync(join(dir, 'assets/NOTICE.txt'), NOTICE);
  writeFileSync(join(dir, 'index.html'), html);
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  return dir;
}

export function overview(entries) {
  const items = entries.map((m) => `<li><a href="./${esc(m.slug)}/">${esc(m.brand)}</a> <span>${m.fictional ? 'fiktives Beispiel' : 'Kunden-Entwurf'} · ${m.open.length} offene Felder</span> · <a href="./${esc(m.slug)}/manifest.json">Manifest</a></li>`).join('');
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow, noarchive"><meta http-equiv="Content-Security-Policy" content="${CSP}"><title>Universe-Vorlage · Live-Demos</title><meta name="description" content="Live-Demos der MASCHINE OS Universe-Vorlage. Nicht veröffentlicht, nur zur Vorschau."><style>body{margin:0;padding:clamp(1.5rem,5vw,4rem);background:#0b0a0c;color:#f5f1ea;font:1.05rem/1.6 'Avenir Next','Segoe UI',Helvetica,Arial,sans-serif}a{color:#ffb08a}li{margin:.6rem 0}span{color:#aba49b}.b{background:#ff6b2c;color:#000;padding:.4rem .8rem;border-radius:8px;display:inline-block}</style></head><body><main><p class="b">${BANNER}</p><h1>Universe-Vorlage · Live-Demos</h1><p>Jede Demo wurde aus einem Firmenprofil und Trend-Radar-Signalen erzeugt. Offene Felder sind sichtbar markiert; nichts wurde erfunden.</p><ul>${items}</ul></main></body></html>\n`;
}

export function writeOverview(outDir) {
  const entries = readdirSync(outDir, { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(join(outDir, d.name, 'manifest.json')))
    .map((d) => JSON.parse(readFileSync(join(outDir, d.name, 'manifest.json'), 'utf8')))
    .filter((m) => m.template?.id === 'universe-cursor-crew')
    .sort((a, b) => (a.slug < b.slug ? -1 : 1));
  writeFileSync(join(outDir, 'index.html'), overview(entries));
}

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));

export function generate({ profile, siteHtml = null, siteUrl = '', trends = null, generatedAt = null }) {
  let input = profile;
  let warnings = [];
  if (siteHtml !== null) {
    const extracted = extractFromHtml(siteHtml, { sourceUrl: siteUrl, slug: profile.slug, industry: profile.industry });
    input = mergeProfile(extracted.input, profile);
    warnings = extracted.warnings;
  }
  return fill(input, trends, { generatedAt, warnings });
}

export function buildSamples(outDir) {
  const trends = readJson(join(HERE, 'samples/trends.json'));
  const written = [];
  for (const id of SAMPLES) {
    const profile = readJson(join(HERE, `samples/${id}.json`));
    const sitePath = join(HERE, `samples/${id}-site.html`);
    const siteHtml = existsSync(sitePath) ? readFileSync(sitePath, 'utf8') : null;
    written.push(writeDemo(outDir, generate({ profile, siteHtml, siteUrl: siteHtml ? `https://${id}.example/` : '', trends, generatedAt: null })));
  }
  writeOverview(outDir);
  return written;
}

function arg(name) {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = resolve(arg('--out') ?? 'public/demo');
  mkdirSync(out, { recursive: true });
  if (process.argv.includes('--samples')) {
    const dirs = buildSamples(out);
    console.log(`universe-template: ${dirs.length} Beispiel-Demos geschrieben nach ${out}`);
  } else {
    const profilePath = arg('--profile');
    if (!profilePath) { console.error('Fehlt: --profile <datei.json> (oder --samples)'); process.exit(2); }
    const result = generate({ profile: readJson(profilePath), siteHtml: arg('--site-html') ? readFileSync(arg('--site-html'), 'utf8') : null,
      siteUrl: arg('--site-url') ?? '', trends: arg('--trends') ? readJson(arg('--trends')) : null, generatedAt: arg('--generated-at') ?? null });
    const dir = writeDemo(out, result);
    writeOverview(out);
    console.log(`universe-template: Demo geschrieben: ${dir} (offen: ${result.manifest.open.join(', ') || 'nichts'})`);
  }
}
