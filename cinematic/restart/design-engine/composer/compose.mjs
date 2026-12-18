// #745 P1 composer entry point. Brief JSON -> finished page + questionnaire (facts to ask, demo texts left).
// Usage: node compose.mjs <brief.json> <outDir> [assetBase]
//   assetBase: path from the page to public/design-engine/ (default ../../ for design-engine/composed/<slug>/)
// The build renders every brief in briefs/ into public/design-engine/composed/<slug>/ (see install.mjs).
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { render } from './render.mjs';
import { parseTemplate } from './template.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ENGINE = join(HERE, '..');
export const BRIEFS = join(HERE, 'briefs');

export function loadEngine(engineDir = ENGINE) {
  const registry = JSON.parse(readFileSync(join(engineDir, 'registry.json'), 'utf8'));
  const templates = new Map(registry.templates.map((t) => [t.id, parseTemplate(t.id, readFileSync(join(engineDir, 'vendor', t.path, 'index.html'), 'utf8'))]));
  return { registry, templates };
}

export const demoBriefs = (dir = BRIEFS) =>
  readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')));

export function compose(brief, outDir, { engine = loadEngine(), assetBase } = {}) {
  const { html, report } = render(brief, engine.registry, engine.templates, { assetBase });
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'index.html'), html);
  writeFileSync(join(outDir, 'fragebogen.json'), JSON.stringify(report, null, 2) + '\n');
  return report;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [briefFile, outDir, assetBase] = process.argv.slice(2);
  if (!briefFile || !outDir) {
    console.error('usage: node compose.mjs <brief.json> <outDir> [assetBase]');
    process.exit(2);
  }
  const report = compose(JSON.parse(readFileSync(briefFile, 'utf8')), outDir, { assetBase });
  console.log(JSON.stringify({ slug: report.slug, base: report.base, sections: report.sections.map((s) => s.key), texts: report.texts, open: report.open.length, facts: report.questionnaire.facts.length }));
}
