// #745 Schicht A: Design-DNA registry. Generated from the imported templates (data-8b-* markup + AGENTS.md) and the
// pinned sources; registry.json is committed and the build fails when it no longer matches the vendored files.
// Usage: node registry.mjs        -> writes registry.json
//        node registry.mjs --check -> exits 1 when registry.json is stale
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const REGISTRY_FILE = join(HERE, 'registry.json');

// Semantic role of every section id the imported templates use. A new template with an unknown id fails the build,
// so the composer never receives an unclassified section.
export const ROLES = {
  navigation: 'navigation',
  footer: 'footer',
  contact: 'kontakt',
  faq: 'faq', questions: 'faq',
  opening: 'hook', hero: 'hook', noise: 'hook',
  statement: 'haltung', manifesto: 'haltung', 'pro bono': 'haltung',
  services: 'leistungen', 'practice areas': 'leistungen', capabilities: 'leistungen', expertise: 'leistungen',
  shades: 'leistungen', cut: 'leistungen', late: 'leistungen', transform: 'leistungen', materials: 'leistungen',
  sources: 'leistungen', surfaces: 'leistungen',
  note: 'loesung',
  work: 'beweis', works: 'beweis', feature: 'beweis', clients: 'beweis', reviews: 'beweis', makers: 'beweis',
  'selected matters': 'beweis', again: 'beweis',
  process: 'ablauf', method: 'ablauf', consult: 'ablauf',
  crew: 'team', partners: 'team', chairs: 'team',
  studio: 'standort', offices: 'standort',
  prices: 'preise', pricing: 'preise', fees: 'preise', survey: 'preise',
  promise: 'risiko-umkehr', principles: 'risiko-umkehr',
  journal: 'inhalt', field: 'inhalt', care: 'inhalt',
  // #745 P4 niches
  booking: 'kontakt', visit: 'kontakt', table: 'ablauf',
  interiors: 'leistungen', protection: 'leistungen', included: 'leistungen', fleet: 'leistungen', grill: 'leistungen',
  banchan: 'leistungen', finishes: 'leistungen', conditions: 'leistungen', 'gait-lab': 'leistungen', orthotics: 'leistungen',
  help: 'leistungen',
  membership: 'preise', sets: 'preise', club: 'preise',
  instructors: 'team', artists: 'team', team: 'team',
  areas: 'standort', rooms: 'standort', 'home-visits': 'standort', places: 'standort',
  nervous: 'risiko-umkehr',
  passed: 'beweis', stories: 'beweis',
  night: 'haltung', journey: 'haltung', play: 'haltung',
  layers: 'ablauf',
  file: 'inhalt', home: 'inhalt',
};
// A section id can mean different things in different templates: "<template>#<id>" wins over the plain id.
export const ROLE_OVERRIDES = { 'pipit#visit': 'ablauf' };

// Named motion patterns. Every pattern has a reduced-motion fallback: the 8b kit only runs inside
// prefers-reduced-motion: no-preference, so the fallback is the finished static layout.
// Own templates of this repo, described by a registry-entry.json next to their code.
export const OWN_TEMPLATES = ['../universe-template/registry-entry.json'];

export const EFFECTS = [
  { id: '3d-grid-preview', source: 'grid-preview', path: 'effects/grid-preview/', label: 'Raster → 3D-Detailansicht', fallback: 'Raster ohne 3D-Übergang' },
  { id: 'column-scroll', source: 'column-scroll', path: 'effects/column-scroll/', label: 'Gegenläufige Spalten', fallback: 'Spalten scrollen normal' },
];

const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

export function sections(html, templateId = '') {
  const marks = [...html.matchAll(/data-8b-section="([^"]+)"/g)].map((m) => ({ id: m[1], at: m.index }));
  return marks.map((m, i) => {
    const chunk = html.slice(m.at, marks[i + 1]?.at ?? html.length);
    const role = ROLE_OVERRIDES[`${templateId}#${m.id}`] ?? ROLES[m.id];
    if (!role) throw Error(`section "${m.id}" has no semantic role in ROLES`);
    const motions = [...chunk.matchAll(/data-8b-motion="([^"]+)"/g)].flatMap((x) => x[1].split(/\s+/));
    const headline = textOf(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/.exec(chunk)?.[1] ?? '');
    const tag = html.slice(html.lastIndexOf('<', m.at), html.indexOf('>', m.at));
    return {
      id: m.id,
      anchor: /\sid="([^"]+)"/.exec(tag)?.[1] ?? null,
      role,
      headline,
      motions: [...new Set(motions)].sort(),
      photos: (chunk.match(/<img\b[^>]*src="img\//g) ?? []).length,
      placeholders: [...new Set([...chunk.matchAll(/data-8b-placeholder="([^"]+)"/g)].map((x) => x[1]))].sort(),
    };
  });
}

export function tokens(html) {
  const css = /<style data-8b-part="tokens">([\s\S]*?)<\/style>/.exec(html)?.[1];
  if (!css) throw Error('template has no tokens part');
  const colors = Object.fromEntries([...css.matchAll(/(--color-\d+):\s*(#[0-9a-f]{3,8})/gi)].map((m) => [m[1], m[2].toLowerCase()]));
  const fonts = [...css.matchAll(/(--font-\d+):\s*"([^"]+)"/g)].map((m) => ({ token: m[1], family: m[2] }));
  if (Object.keys(colors).length < 4 || !fonts.length) throw Error('tokens part lacks colours or fonts');
  return { colors, fonts };
}

// "Ask the owner for": facts the composer must never invent. One entry per bullet, scoped to its sections.
export function askOwner(agentsMd) {
  const block = /## Ask the owner for\n([\s\S]*?)(?:\n## |$)/.exec(agentsMd)?.[1];
  if (!block) throw Error('AGENTS.md has no "Ask the owner for" list');
  return block
    .split('\n')
    .filter((l) => l.startsWith('- '))
    .map((l) => {
      const [, topic, rest] = /^- ([^:]+):\s*(.*)$/.exec(l) ?? [null, l.slice(2), ''];
      const scope = /\(([^()]+)\)\.?$/.exec(rest)?.[1]?.split(/,\s*/) ?? [];
      return { topic: topic.trim(), scope };
    });
}

export function template(lock, html, agentsMd) {
  const title = textOf(/<title>([\s\S]*?)<\/title>/.exec(html)?.[1] ?? lock.id);
  return {
    id: lock.id,
    kind: 'template',
    niche: lock.niche,
    name: title.split(/\s+[—-]\s+/)[0],
    path: `templates/${lock.id}/`,
    preview: `templates/${lock.id}/preview.jpg`,
    tokens: tokens(html),
    sections: sections(html, lock.id),
    facts: askOwner(agentsMd),
    source: { repo: lock.repo, commit: lock.commit, license: lock.license, copyright: lock.copyright },
    rights: { photos: 'Unsplash License (CREDITS.md), self-hosted', fonts: 'SIL OFL (Google Fonts), self-hosted' },
    obligations: ['8B-Kopfkommentar und <meta name="generator"> behalten', 'Footer-Link „Design: 8B“ nur mit Owner-Ja entfernen', 'Demo-Texte nie als echte Fakten ausgeben'],
  };
}

export function build(vendorDir = join(HERE, 'vendor')) {
  const lock = JSON.parse(readFileSync(join(HERE, 'sources.lock.json'), 'utf8'));
  const templates = lock.sources
    .filter((s) => s.kind === 'template')
    .map((s) => template(s, readFileSync(join(vendorDir, 'templates', s.id, 'index.html'), 'utf8'), readFileSync(join(vendorDir, 'templates', s.id, 'AGENTS.md'), 'utf8')));
  const effects = EFFECTS.map((e) => {
    const s = lock.sources.find((x) => x.id === e.source);
    return { ...e, source: { repo: s.repo, commit: s.commit, license: s.license, copyright: s.copyright } };
  });
  const roles = {};
  for (const t of templates) for (const s of t.sections) (roles[s.role] ??= []).push(`${t.id}#${s.id}`);
  // Own templates (not vendored): referenced by their descriptor so chain drafts can select them by id.
  const own = OWN_TEMPLATES.map((file) => {
    const d = JSON.parse(readFileSync(join(HERE, file), 'utf8'));
    return { id: d.id, kind: d.kind, name: d.name, version: d.version, descriptor: file.replace('../', 'cinematic/restart/'), slots: d.slots.map((s) => s.id), sectionOrder: d.sectionOrder, source: d.source, vendored: d.vendored };
  });
  return { version: 1, generatedFrom: 'sources.lock.json + vendor/', templates, effects, roles, own };
}

export const serialize = (registry) => JSON.stringify(registry, null, 2) + '\n';

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const fresh = serialize(build());
  if (process.argv.includes('--check')) {
    if (readFileSync(REGISTRY_FILE, 'utf8') !== fresh) {
      console.error('registry.json is stale: run node cinematic/restart/design-engine/registry.mjs');
      process.exit(1);
    }
    console.log('design registry: up to date');
  } else {
    writeFileSync(REGISTRY_FILE, fresh);
    console.log('design registry written');
  }
}
