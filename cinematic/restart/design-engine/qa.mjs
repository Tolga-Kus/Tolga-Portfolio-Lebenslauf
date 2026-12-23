// #745 QA gate for the Frontend-Studio and every vendored template/effect: no third-party request, no page error,
// screenshots at 390 and 1440 px, reduced motion. Usage: node qa.mjs [baseUrl] (serve public/ first).
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { demoBriefs } from './composer/compose.mjs';
import { isExpired } from './composer/offer.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const base = process.argv[2] || 'http://127.0.0.1:8080';
const out = 'design-engine-qa';
mkdirSync(out, { recursive: true });
const registry = JSON.parse(readFileSync(join(HERE, 'registry.json'), 'utf8'));
const pages = [
  ['frontend-studio', '/frontend-studio/'],
  ...registry.templates.map((t) => [t.id, `/design-engine/${t.path}`]),
  ...registry.templates.map(t=>['branche-'+t.id,`/design-engine/branchen/${t.id}/`]),
  ...registry.effects.map((e) => [e.id, `/design-engine/${e.path}`]),
  ...demoBriefs().map((b) => (b.mode === 'angebot' ? [`angebot-${b.slug}`, `/angebot/${b.slug}/`] : [`composed-${b.slug}`, `/design-engine/composed/${b.slug}/`])),
];
// P2: the inquiry intake is mocked (never the real function from CI); every form submission is checked against its contract
const INTAKE = /^https:\/\/[a-z0-9]{20}\.supabase\.co\/functions\/v1\/inquiry-intake(?:\/token)?$/;
const INTAKE_KEYS = ['t', 'website', 'name', 'email', 'message', 'offer_hint', 'source_page', 'notice_ack'];
const posted = [];
const offers = new Map(demoBriefs().filter((b) => b.mode === 'angebot').map((b) => [`angebot-${b.slug}`, b]));
const external = [];
const errors = [];
const browser = await chromium.launch();
try {
  for (const [width, height, motion] of [[1440, 1000, 'no-preference'], [390, 844, 'reduce']]) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: motion });
    await context.route(INTAKE, (route) => {
      const r = route.request();
      const cors = { 'access-control-allow-origin': base, 'access-control-allow-headers': 'content-type', 'content-type': 'application/json' };
      if (r.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      if (r.method() === 'GET') return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ t: `${Date.now()}.${'a'.repeat(64)}` }) });
      posted.push(JSON.parse(r.postData() ?? 'null'));
      return route.fulfill({ status: 200, headers: cors, body: '{"ok":true}' });
    });
    for (const [name, path] of pages) {
      const page = await context.newPage();
      page.on('pageerror', (e) => errors.push(`${name}@${width}: ${e.message}`));
      page.on('request', (r) => {
        const url = r.url();
        if (!url.startsWith(base) && !url.startsWith('data:') && !url.startsWith('blob:') && !INTAKE.test(url)) external.push(`${name}: ${url}`);
      });
      const res = await page.goto(base + path, { waitUntil: 'networkidle' });
      if (!res?.ok()) throw Error(`${name}: HTTP ${res?.status()}`);
      if (name === 'frontend-studio') await checkStudio(page, width);
      const native=registry.templates.find(t=>name===t.id||name==='branche-'+t.id);
      if(native) {
        const anchors=await page.locator('[data-8b-section]').evaluateAll(nodes=>nodes.map(n=>n.id));
        if(JSON.stringify(anchors)!==JSON.stringify(native.sections.map(s=>s.anchor)))throw Error(name+': native sections changed');
        if(!(await page.locator('style[data-8b-part=motion]').count()))throw Error(name+': original motion CSS missing');
        if(!(await page.locator('script[data-8b-part="8b"]').count()))throw Error(name+': original runtime missing');
      }
      if (name.startsWith('branche-') || name.startsWith('composed-') || (offers.has(name) && !isExpired(offers.get(name)))) await checkComposed(page, name, width);
      if (offers.has(name) && !isExpired(offers.get(name))) await checkOffer(page, name, offers.get(name));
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
console.log(JSON.stringify({ pages: pages.length, widths: [390, 1440], externalRequests: 0, errors: 0, intakePosts: posted.length }));

// P2 offer page: the draft bar shows, and the contact form reaches the (mocked) intake with exactly its contract.
async function checkOffer(page, name, brief) {
  if (!(await page.locator('.mos-offer').isVisible())) throw Error(`${name}: offer bar missing`);
  const form = page.locator('form[data-mos-intake]').first();
  await form.scrollIntoViewIfNeeded();
  await form.locator('[name="name"]').fill('QA Test');
  await form.locator('[name="email"]').fill('qa@example.com');
  for (const field of await form.locator('input[required]:not([type=checkbox]):not([name=name]):not([name=email]), textarea[required]').all()) await field.fill('QA');
  const note = form.locator('textarea').first();
  if (await note.count()) await note.fill('Bitte um Rückruf am Vormittag.');
  await form.locator('[name="notice_ack"]').check();
  const before = posted.length;
  await form.locator('[type="submit"]').click();
  await page.waitForFunction((f) => f.querySelector('[role="status"]')?.textContent.startsWith('Danke'), await form.elementHandle(), { timeout: 15000 });
  const body = posted.at(-1);
  if (posted.length !== before + 1) throw Error(`${name}: ${posted.length - before} intake posts`);
  const keys = Object.keys(body).sort().join();
  if (keys !== [...INTAKE_KEYS].sort().join()) throw Error(`${name}: intake body keys ${keys}`);
  if (!/^\d{13}\.[0-9a-f]{64}$/.test(body.t) || body.website !== '' || body.notice_ack !== true) throw Error(`${name}: token, honeypot or consent wrong`);
  if (body.name !== 'QA Test' || body.email !== 'qa@example.com' || body.message.length < 10 || !body.message.includes('Rückruf')) throw Error(`${name}: fields wrong`);
  if (body.offer_hint !== `angebot:${brief.slug}` || body.source_page !== `/angebot/${brief.slug}/`) throw Error(`${name}: offer hint or source page wrong`);
}

async function checkStudio(page, width) {
  const expected = registry.templates.flatMap((t) => t.sections).filter((s) => !['navigation', 'footer'].includes(s.role)).length;
  if ((await page.locator('#live-list .live-tile').count()) !== expected) throw Error('studio: tile count');
  if ((await page.locator('a.work-card').count()) !== registry.templates.length) throw Error('studio: template cards');
  const links=await page.locator('a.work-card').evaluateAll(cards=>cards.map(card=>card.getAttribute('href')));
  if(links.some(link=>!link.includes('/branchen/')))throw Error('studio: branch concept links missing');
  // Wait for the gallery's real module to attach its delegated handlers and for
  // smooth page scrolling to settle before the ordinary pointer interaction.
  await page.locator('#live-list[data-lenis-prevent]').waitFor();
  const priceFilter = page.locator('.live-filter button[data-role="preise"]');
  await priceFilter.scrollIntoViewIfNeeded();
  await priceFilter.evaluate(async (button) => {
    let last = button.getBoundingClientRect().top, stable = 0;
    const deadline = performance.now() + 3000;
    while (stable < 8) {
      await new Promise(requestAnimationFrame);
      const top = button.getBoundingClientRect().top;
      stable = Math.abs(top - last) < 0.1 ? stable + 1 : 0;
      last = top;
      if (performance.now() > deadline) throw Error('studio: filter scroll did not settle');
    }
  });
  await priceFilter.click();
  await page.waitForFunction((expectedCount) => {
    const button = document.querySelector('.live-filter button[data-role="preise"]');
    const visibleTiles = [...document.querySelectorAll('#live-list li:not([hidden])')];
    return button?.getAttribute('aria-pressed') === 'true'
      && visibleTiles.length === expectedCount
      && visibleTiles.every(tile => tile.dataset.role === 'preise');
  }, registry.roles.preise.length, { timeout: 5000 });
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
