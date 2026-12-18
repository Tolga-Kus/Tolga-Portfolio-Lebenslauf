// #745 QA gate for the Frontend-Studio and every vendored template/effect: no third-party request, no page error,
// screenshots at 390 and 1440 px, reduced motion. Usage: node qa.mjs [baseUrl] (serve public/ first).
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { demoBriefs } from './composer/compose.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const base = process.argv[2] || 'http://127.0.0.1:8080';
const out = 'design-engine-qa';
mkdirSync(out, { recursive: true });
const registry = JSON.parse(readFileSync(join(HERE, 'registry.json'), 'utf8'));
const pages = [
  ['frontend-studio', '/frontend-studio/'],
  ...registry.templates.map((t) => [t.id, `/design-engine/${t.path}`]),
  ...registry.effects.map((e) => [e.id, `/design-engine/${e.path}`]),
  ...demoBriefs().map((b) => [`composed-${b.slug}`, `/design-engine/composed/${b.slug}/`]),
];
const external = [];
const errors = [];
const browser = await chromium.launch();
try {
  for (const [width, height, motion] of [[1440, 1000, 'no-preference'], [390, 844, 'reduce']]) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: motion });
    for (const [name, path] of pages) {
      const page = await context.newPage();
      page.on('pageerror', (e) => errors.push(`${name}@${width}: ${e.message}`));
      page.on('request', (r) => {
        const url = r.url();
        if (!url.startsWith(base) && !url.startsWith('data:') && !url.startsWith('blob:')) external.push(`${name}: ${url}`);
      });
      const res = await page.goto(base + path, { waitUntil: 'networkidle' });
      if (!res?.ok()) throw Error(`${name}: HTTP ${res?.status()}`);
      if (name === 'frontend-studio') await checkStudio(page, width);
      if (name.startsWith('composed-')) await checkComposed(page, name, width);
      await page.screenshot({ path: `${out}/${name}-${width}.png`, timeout: 60000 });
      await page.close();
    }
    await context.close();
  }
} finally {
  await browser.close();
}
if (external.length) throw Error('third-party requests:\n' + [...new Set(external)].join('\n'));
if (errors.length) throw Error('page errors:\n' + errors.join('\n'));
console.log(JSON.stringify({ pages: pages.length, widths: [390, 1440], externalRequests: 0, errors: 0 }));

async function checkStudio(page, width) {
  const expected = registry.templates.flatMap((t) => t.sections).filter((s) => !['navigation', 'footer'].includes(s.role)).length;
  if ((await page.locator('#live-list .live-tile').count()) !== expected) throw Error('studio: tile count');
  if ((await page.locator('a.work-card').count()) !== registry.templates.length) throw Error('studio: template cards');
  await page.locator('#live').scrollIntoViewIfNeeded();
  await page.locator('.live-filter button[data-role="preise"]').click();
  const visible = await page.locator('#live-list li:not([hidden])').count();
  if (visible !== registry.roles.preise.length) throw Error(`studio: price filter shows ${visible}`);
  await page.locator('.live-sizes button[data-size="390"]').click();
  await page.waitForFunction(() => /#\w+/.test(document.getElementById('live-frame').getAttribute('src') || ''));
  const frame = page.frameLocator('#live-frame');
  await frame.locator('[data-8b-section]').first().waitFor();
  const scale = await page.locator('#live-viewport').evaluate((el) => Number(el.style.getPropertyValue('--scale')));
  if (!(scale > 0 && scale <= 1)) throw Error(`studio: frame scale ${scale} at ${width}`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (overflow > 1) throw Error(`studio: horizontal overflow ${overflow}px at ${width}`);
}

// P1 composer drafts: no sideways overflow, no link to a missing section, every running animation has its keyframes.
async function checkComposed(page, name, width) {
  const r = await page.evaluate(() => {
    const frames = new Set();
    const walk = (rules) => { for (const rule of rules) { if (rule instanceof CSSKeyframesRule) frames.add(rule.name); if (rule.cssRules) walk(rule.cssRules); } };
    for (const sheet of document.styleSheets) walk(sheet.cssRules);
    const used = new Set([...document.querySelectorAll('*')].flatMap((el) => getComputedStyle(el).animationName.split(',').map((n) => n.trim())));
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      dead: [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href').slice(1)).filter((id) => id && !document.getElementById(id)),
      missing: [...used].filter((n) => n !== 'none' && !frames.has(n)),
    };
  });
  if (r.overflow > 1) throw Error(`${name}: horizontal overflow ${r.overflow}px at ${width}`);
  if (r.dead.length) throw Error(`${name}: links to missing sections ${r.dead.join(', ')}`);
  if (r.missing.length) throw Error(`${name}: animations without keyframes ${r.missing.join(', ')}`);
}
