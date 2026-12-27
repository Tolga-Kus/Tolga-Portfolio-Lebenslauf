// #745 P0/P1: publishes the design engine into the built site.
//   public/design-engine/   vendored templates, effects, fonts, registry.json, NOTICES.txt
//   public/design-engine/composed/<slug>/  P1 composer drafts rendered from composer/briefs/*.json (noindex)
//   public/angebot/<slug>/  P2 offers (briefs with mode "angebot": noindex, dated, not listed anywhere)
//   public/frontend-studio/ the Frontend-Studio showroom (TSROW layout, rendered from registry.json)
// and links the studio from the homepage sidebar. Usage: node install.mjs [publicDir]
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compose, demoBriefs, loadEngine, servedAt } from './composer/compose.mjs';
import { reviewNative } from './composer/native-review.mjs';
import { publicPriceSemantics } from './public-price-semantics.mjs';
import { renderNativeProspect } from './composer/native-prospect.mjs';
import { prospectDesignRegistry } from './composer/prospect-brief.mjs';
import { sections as extractSections } from './registry.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const STUDIO = join(HERE, 'studio');

export const ROLE_LABELS = {
  hook: 'Einstieg', haltung: 'Haltung', leistungen: 'Leistungen', loesung: 'Lösung', beweis: 'Beweis',
  ablauf: 'Ablauf', team: 'Team', standort: 'Standort', preise: 'Preise', 'risiko-umkehr': 'Versprechen',
  faq: 'Fragen', inhalt: 'Inhalte', kontakt: 'Kontakt',
};
export const NICHE_LABELS = {
  friseur: 'Friseur', 'bau-handwerk': 'Bau & Handwerk', kreativagentur: 'Kreativagentur',
  designstudio: 'Designstudio', saas: 'SaaS', kanzlei: 'Kanzlei',
  restaurant: 'Restaurant', nagelstudio: 'Nagelstudio', logopaedie: 'Logopädie', podologie: 'Podologie',
  fahrschule: 'Fahrschule', autopflege: 'Autopflege',
};
const HIDDEN_ROLES = new Set(['navigation', 'footer']);
// Served-copy fixes for the pinned effect demos (vendor/ stays byte-identical to the lock):
//  - grid-preview: the 120 % wide decorative grid scrolled phones/tablets sideways below the demo's 53em desktop break.
//  - column-scroll: upstream shipped a Parcel dev bundle whose HMR client opens a WebSocket to the page host;
//    hiding WebSocket before the bundle runs skips that dead connection (the demo itself never uses WebSockets).
export const EFFECT_PATCHES = {
  'grid-preview': '<style data-mos-patch>@media screen and (max-width:52.99em){html,body{overflow-x:clip}}</style>',
  'column-scroll': '<script data-mos-patch>window.WebSocket=undefined</script>',
};
export function patchServedEffects(engineDir) {
  for (const [id, tag] of Object.entries(EFFECT_PATCHES)) {
    const file = join(engineDir, 'effects', id, 'index.html');
    const html = readFileSync(file, 'utf8');
    if (!html.includes('</head>')) throw Error(`effect ${id}: </head> missing, cannot apply served-copy patch`);
    if (html.includes('data-mos-patch')) continue;
    writeFileSync(file, html.replace('<head>', '<head>' + tag));
  }
}
export const SIDEBAR_LINK = '<a href="./frontend-studio/">Frontend-Studio ↗</a>';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const label = (map, key) => {
  if (!(key in map)) throw Error(`no German label for "${key}"`);
  return map[key];
};

export function gallerySections(registry) {
  return registry.templates.flatMap((t) =>
    t.sections.filter((s) => !HIDDEN_ROLES.has(s.role)).map((s) => ({ template: t, section: s })),
  );
}

export function renderStudio(templateHtml, registry, composed = []) {
  const tiles = gallerySections(registry);
  const roles = Object.keys(ROLE_LABELS).filter((r) => tiles.some((x) => x.section.role === r));
  const base = '../design-engine/';
  const parts = {
    PRELOADER: [...'STUDIO'].map((c) => `<span class="char">${c}</span>`).join(''),
    MARQUEE: registry.templates.map((t) => esc(label(NICHE_LABELS, t.niche).toUpperCase())).join(' • ') + ' •',
    STATS: [
      [registry.templates.length, 'VORLAGEN'],
      [tiles.length, 'ABSCHNITTE'],
      [registry.effects.length, 'EFFEKTE'],
    ].map(([n, l]) => `<div class="stat"><span class="stat-number" data-count="${n}">${n}</span><span class="stat-label">${l}</span></div>`).join(''),
    TEMPLATE_RANGE: `01—${String(registry.templates.length).padStart(2, '0')}`,
    CARDS: registry.templates.map((t) =>
      `<a class="work-card" href="${base}branchen/${esc(t.id)}/" target="_blank" rel="noopener" aria-label="${esc(t.name)} Branchenkonzept öffnen (${esc(label(NICHE_LABELS, t.niche))})"><div class="work-card-window"><img src="${base}${esc(t.preview)}" alt="Designquelle ${esc(t.name)}" width="900" height="563" loading="lazy"></div><div class="work-card-info"><h3>${esc(t.name.toUpperCase())}</h3><span>${esc(label(NICHE_LABELS, t.niche).toUpperCase())} · BRANCHENKONZEPT</span></div></a>`).join(''),
    EFFECTS: registry.effects.map((e) => `<a href="${base}${esc(e.path)}" target="_blank" rel="noopener">${esc(e.label)} ↗</a>`).join(' '),
    COMPOSED: composed.map((c) => `<a href="${base}composed/${esc(c.slug)}/" target="_blank" rel="noopener">${esc(c.label)} ↗</a>`).join(' '),
    SECTION_COUNT: String(tiles.length),
    FILTERS: [`<button type="button" data-role="" aria-pressed="true">Alle</button>`]
      .concat(roles.map((r) => `<button type="button" data-role="${r}" aria-pressed="false">${esc(ROLE_LABELS[r])}</button>`)).join(''),
    TILES: tiles.map(({ template: t, section: s }) =>
      `<li data-role="${s.role}"><button type="button" class="live-tile" data-template="${esc(t.id)}" data-src="${base}branchen/${esc(t.id)}/#${esc(s.anchor ?? '')}" data-label="${esc(t.name)} · ${esc(ROLE_LABELS[s.role])}"><span class="live-role">${esc(ROLE_LABELS[s.role])}</span><span class="live-name">${esc(t.name)}</span><span class="live-headline">${esc(s.headline || s.id)}</span></button></li>`).join(''),
    ROLES: roles.map((r) => {
      const own = tiles.filter((x) => x.section.role === r);
      return `<div class="service-category"><h3 class="category-title">${esc(ROLE_LABELS[r].toUpperCase())} · ${own.length}</h3><ul class="category-items">${[...new Set(own.map((x) => x.template.name))].map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div>`;
    }).join(''),
    FIRST: esc(registry.templates[0].id),
  };
  const out = templateHtml.replace(/{{([A-Z_]+)}}/g, (_, k) => {
    if (!(k in parts)) throw Error(`unknown placeholder {{${k}}}`);
    return parts[k];
  });
  return out;
}

export function notices(lock) {
  const lines = ['MASCHINE OS Design Engine — third-party sources (#745)', ''];
  for (const s of lock.sources) {
    lines.push(`${s.id}: https://github.com/${s.repo} @ ${s.commit}`, `  ${s.license} — ${s.copyright}`);
    if (s.kind === 'template') lines.push(`  Photos: Unsplash License (see templates/${s.id}/CREDITS.md), self-hosted. Fonts: SIL OFL 1.1, self-hosted.`);
    if (s.kind === 'effect') lines.push('  Adobe Typekit fonts replaced by free SIL OFL fonts; demo photos as shipped in the repository.');
    lines.push('');
  }
  for (const p of lock.packages) lines.push(`${p.id}@${p.version}: ${p.license} (sha256 ${p.sha256})`, `  ${p.use}`, '');
  return lines.join('\n');
}

export function addSidebarLink(html) {
  if (html.includes(SIDEBAR_LINK)) return html;
  const anchor = '<a class="side-contact"';
  if (!html.includes(anchor)) throw Error('homepage sidebar anchor missing');
  return html.replace(anchor, SIDEBAR_LINK + anchor);
}

// Keep each entire native HTML page and its runtime; the curated layer may change copy only.
export function buildBranchConcepts(publicDir, engine) {
  const reviewedRegistry = structuredClone(engine.registry);
  for (const t of reviewedRegistry.templates) {
    const source=readFileSync(join(HERE,'vendor',t.path,'index.html'),'utf8');
    const {html,reviewed,changed}=reviewNative(t.id,source);
    const dir=join(publicDir,'design-engine','branchen',t.id);
    mkdirSync(dir,{recursive:true});
    writeFileSync(join(dir,'index.html'),publicPriceSemantics(t.id,html));
    // Existing direct template URLs must show the same reviewed copy, not the old demo sentences.
    const nativeDir=join(publicDir,'design-engine',t.path);
    mkdirSync(nativeDir,{recursive:true});
    writeFileSync(join(nativeDir,'index.html'),publicPriceSemantics(t.id,reviewNative(t.id,source,{nativePaths:true}).html));
    // Keep the original pinned source for the browser composer; never edit vendor files.
    const rawDir=join(publicDir,'frontend-studio','jarvis','sources');
    mkdirSync(rawDir,{recursive:true});
    // Served as text: the composer fetches it as data; as .html a direct visit rendered it with broken relative assets.
    writeFileSync(join(rawDir,t.id+'.txt'),source);
    writeFileSync(join(dir,'fragebogen.json'),JSON.stringify({
      mode:'demo',base:t.id,sections:t.sections.map(s=>({key:t.id+'#'+s.anchor,role:s.role})),
      texts:{reviewed,changed},questionnaire:{facts:t.facts},open:['All example facts and media must be confirmed before a customer launch.']
    },null,2)+'\n');
    const byId=new Map(extractSections(html,t.id).map(s=>[s.id,s]));
    for(const s of t.sections)s.headline=byId.get(s.id)?.headline??s.headline;
  }
  return reviewedRegistry;
}

// Same directory depth as existing full native branches so unmodified font CSS resolves.
export function installNativeProspectSample(publicDir) {
  const source=readFileSync(join(HERE,'vendor/templates/undertone/index.html'),'utf8');
  const {html}=renderNativeProspect('undertone',source,{sampleName:'Muster Studio Nord'});
  const dir=join(publicDir,'design-engine','branchen','muster-studio-nord');
  mkdirSync(dir,{recursive:true});
  writeFileSync(join(dir,'index.html'),html);
  return html;
}
export function install(publicDir) {
  const index = join(publicDir, 'index.html');
  if (!existsSync(join(publicDir, 'cinematic-assets/tsrow/app.js'))) throw Error('TSROW runtime missing: build-tsrow.sh must run first');
  const registry = JSON.parse(readFileSync(join(HERE, 'registry.json'), 'utf8'));
  const lock = JSON.parse(readFileSync(join(HERE, 'sources.lock.json'), 'utf8'));
  const engine = join(publicDir, 'design-engine');
  cpSync(join(HERE, 'vendor'), engine, { recursive: true });
  patchServedEffects(engine);
  cpSync(join(HERE, 'registry.json'), join(engine, 'registry.json'));
  writeFileSync(join(engine,'prospect-registry.json'),JSON.stringify(prospectDesignRegistry(registry),null,2));
  writeFileSync(join(engine, 'NOTICES.txt'), notices(lock));
  const engineData = loadEngine();
  const reviewedRegistry=buildBranchConcepts(publicDir, engineData);
  installNativeProspectSample(publicDir);
  const composed = [];
  for (const brief of demoBriefs()) {
    const at = servedAt(brief);
    const report = compose(brief, join(publicDir, ...at.dir), { engine: engineData, assetBase: at.assetBase });
    if (brief.mode === 'angebot') continue; // offers are private links, never listed in the studio
    const mix = new Set(report.sections.map((s) => s.key.split('#')[0])).size;
    composed.push({ slug: brief.slug, label: `${brief.business.name} · ${mix} Vorlagen` });
  }
  const studio = join(publicDir, 'frontend-studio');
  mkdirSync(studio, { recursive: true });
  for (const f of ['fonts.css', 'studio.css', 'studio.mjs']) cpSync(join(STUDIO, f), join(studio, f));
  // Jarvis preview uses the same composer and vendor assets, without a public draft upload.
  const jarvis = join(studio, 'jarvis');
  mkdirSync(jarvis, { recursive: true });
  for (const f of ['render.mjs', 'compile.mjs', 'template.mjs', 'theme.mjs', 'intake.mjs', 'offer.mjs', 'jarvis-preview.mjs', 'jarvis-design-selection.mjs', 'branch-content.mjs', 'draft-contract.mjs', 'prospect-brief.mjs','commerce-prospect.mjs','owner-display.mjs']) cpSync(join(HERE, 'composer', f), join(jarvis, f));
  cpSync(join(STUDIO, 'jarvis-preview.html'), join(jarvis, 'index.html'));
  cpSync(join(STUDIO, 'jarvis-preview-ui.mjs'), join(jarvis, 'jarvis-preview-ui.mjs'));
  cpSync(join(STUDIO, 'preview-fonts.mjs'), join(jarvis, 'preview-fonts.mjs'));
  const prospect = join(studio, 'prospect');
  mkdirSync(prospect, { recursive: true });
  cpSync(join(STUDIO, 'prospect.html'), join(prospect, 'index.html'));
  cpSync(join(STUDIO, 'prospect-ui.mjs'), join(prospect, 'prospect-ui.mjs'));
  // Direct-link-only independent work samples: deliberately omitted from studio navigation.
  for (const f of ['multiplexo-preview.html','multiplexo-invoice-preview.html','kuwezu-preview.html','alpine-preview.html','ceogpt-preview.html','europamaut-preview.html','cesarz-preview.html','contective-preview.html','webstra-preview.html','genup-preview.html','westermann-preview.html','sherpa-preview.html','erfolgsazubi-preview.html','onedot-preview.html','synatix-preview.html','nextstrategy-preview.html','welo-preview.html']) cpSync(join(STUDIO, f), join(prospect, f));
  // Multi-page work sample: exact closed asset set, not linked by the studio or registry.
  const avelune = join(prospect, 'avelune');
  mkdirSync(avelune, {recursive:true});
  for(const name of ['index.html','leistungen.html','beratung.html','ergebnis.html','style.css','app.js','motion.js','crew.js','portrait.svg']) cpSync(join(STUDIO,'avelune',name),join(avelune,name));
  writeFileSync(join(studio, 'index.html'), renderStudio(readFileSync(join(STUDIO, 'index.template.html'), 'utf8'), reviewedRegistry, composed));
  writeFileSync(index, addSidebarLink(readFileSync(index, 'utf8')));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  install(process.argv[2] || 'public');
  console.log('design engine: templates, registry, composer drafts and Frontend-Studio installed');
}
