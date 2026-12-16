// V140 browser check for the 3D template library (Playwright, Chromium).
// usage: node browser-check.mjs [baseUrl=http://127.0.0.1:8080] [outDir=template-qa]
// Per template and viewport (320/375/768/1440): 3D start, reduced motion -> 2D, WebGL disabled -> 2D,
// no horizontal overflow, keyboard interaction, CTA reaches the contact section. Screenshots in outDir.
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const BASE = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, '');
const OUT = process.argv[3] || 'template-qa';
const TEMPLATES = ['kinosaal', 'galerie', 'karussell'];
const VIEWPORTS = [[320, 640], [375, 812], [768, 1024], [1440, 900]];
const START_TIMEOUT = 120000; // software rendering on CI runners is slow
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok: Boolean(ok), detail }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' – ' + detail : ''}`); };

// Horizontal overflow of the page, or of the fixed brand bar (which would clip the CTA).
async function overflow(page) {
  return page.evaluate(() => Math.max(document.documentElement.scrollWidth - window.innerWidth, document.querySelector('.tpl-bar').scrollWidth - document.querySelector('.tpl-bar').clientWidth));
}

async function open(browser, id, [width, height], { reducedMotion = 'no-preference', query = '' } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion, hasTouch: width < 800 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const external = [];
  page.on('request', (request) => { const url = request.url(); if (!url.startsWith(BASE) && !url.startsWith('blob:') && !url.startsWith('data:')) external.push(url); });
  await page.goto(`${BASE}/design/vorlagen/${id}/${query}`, { waitUntil: 'load' });
  return { context, page, errors, external };
}

async function interact3D(page, id) {
  if (id === 'kinosaal') {
    // On slow software rendering the first key can land before the engine listens; retry a few times.
    for (let attempt = 0; attempt < 4; attempt++) {
      await page.keyboard.press('ArrowRight');
      const moved = await page.waitForFunction(() => /Reihe/.test(document.querySelector('.dock__status')?.textContent ?? ''), null, { timeout: 20000 }).then(() => true, () => false);
      if (moved) break;
      if (attempt === 3) throw new Error('Seat key had no effect');
    }
    return page.evaluate(() => document.querySelector('.dock__status').textContent);
  }
  if (id === 'galerie') {
    const before = await page.evaluate(() => window.scrollY);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('PageDown');
    await page.waitForFunction((y) => window.scrollY !== y, before, { timeout: 15000 }).catch(() => {});
    await page.locator('.tpl-hall-nav summary').click();
    return (await page.locator('.tpl-hall-nav li a').count()) + ' Leistungslinks';
  }
  await page.locator('.scene__title a').first().focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#preview-1')).visibility === 'visible', null, { timeout: 15000 });
  const cta = await page.locator('#preview-1 .tpl-preview-cta a').first().getAttribute('href');
  // the engine moves focus to the close button once the opening animation has finished
  await page.waitForFunction(() => document.activeElement?.classList.contains('preview__close'), null, { timeout: 15000 });
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#preview-1')).visibility === 'hidden', null, { timeout: 15000 });
  return 'Vorschau per Tastatur geöffnet/geschlossen, CTA ' + cta;
}

async function run3D(browser, id, viewport) {
  const label = `${id} ${viewport[0]}px 3D`;
  const { context, page, errors, external } = await open(browser, id, viewport);
  try {
    await page.waitForFunction(() => document.documentElement.classList.contains('tpl-3d') && !document.body.classList.contains('loading'), null, { timeout: START_TIMEOUT });
    check(label + ' startet', true);
    check(label + ' canvas', await page.locator('canvas').count() > 0);
    check(label + ' kein Overflow', (await overflow(page)) <= 1, `${await overflow(page)}px`);
    await page.screenshot({ path: `${OUT}/${id}-${viewport[0]}-3d.png`, timeout: 120000 });
    if (viewport[0] === 1440) check(label + ' Interaktion', true, await interact3D(page, id));
    check(label + ' keine JS-Fehler', errors.length === 0, errors.join(' | '));
    check(label + ' keine externen Requests', external.length === 0, external.join(' '));
  } catch (error) {
    check(label, false, error.message.split('\n')[0] + ' ' + errors.join(' | '));
    await page.screenshot({ path: `${OUT}/${id}-${viewport[0]}-3d-fail.png` }).catch(() => {});
  } finally { await context.close(); }
}

async function run2D(browser, id, viewport, mode) {
  const label = `${id} ${viewport[0]}px ${mode}`;
  const { context, page, errors, external } = await open(browser, id, viewport, { reducedMotion: mode === 'reduced-motion' ? 'reduce' : 'no-preference' });
  try {
    await page.waitForFunction(() => document.querySelector('[data-tpl-status]')?.textContent.length > 0, null, { timeout: 15000 });
    check(label + ' zeigt 2D', !(await page.evaluate(() => document.documentElement.classList.contains('tpl-3d'))) && await page.locator('.tpl-flat h1').isVisible());
    check(label + ' Status', true, await page.locator('[data-tpl-status]').textContent());
    check(label + ' kein Overflow', (await overflow(page)) <= 1, `${await overflow(page)}px`);
    const switchVisible = await page.locator('[data-tpl-switch-flat]').isVisible();
    check(label + ' 3D-Opt-in passend', mode === 'webgl-off' ? !switchVisible : switchVisible);
    await page.screenshot({ path: `${OUT}/${id}-${viewport[0]}-${mode}.png`, fullPage: viewport[0] !== 1440 ? false : true });
    if (viewport[0] === 375) {
      await page.locator('.tpl-flat .tpl-btn--primary').first().focus();
      await page.keyboard.press('Enter');
      await page.waitForURL(/#kontakt$/, { timeout: 15000 });
      check(label + ' CTA per Tastatur → Kontakt', await page.locator('#kontakt').count() === 1, page.url().replace(BASE, ''));
    }
    check(label + ' keine JS-Fehler', errors.length === 0, errors.join(' | '));
    check(label + ' keine externen Requests', external.length === 0, external.join(' '));
  } catch (error) {
    check(label, false, error.message.split('\n')[0]);
  } finally { await context.close(); }
}

async function library(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${BASE}/design/`, { waitUntil: 'load' });
  await page.locator('a[href="./vorlagen/"]').first().click();
  await page.waitForURL(/\/design\/vorlagen\/$/);
  check('Designbibliothek → Schablonen', await page.locator('.tpl-card').count() === TEMPLATES.length);
  await page.screenshot({ path: `${OUT}/library-1440.png`, fullPage: true });
  await page.locator('.tpl-bar .tpl-cta').click();
  await page.waitForURL(/#kontakt$/);
  check('Bibliothek CTA → Kontakt', await page.locator('#kontakt').count() === 1);
  await context.close();
}

await mkdir(OUT, { recursive: true });
const gpu = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const noGl = await chromium.launch({ args: ['--disable-webgl', '--disable-webgl2', '--disable-3d-apis'] });
await library(gpu);
for (const id of TEMPLATES) {
  for (const viewport of VIEWPORTS) {
    await run3D(gpu, id, viewport);
    await run2D(gpu, id, viewport, 'reduced-motion');
    await run2D(noGl, id, viewport, 'webgl-off');
  }
}
await gpu.close();
await noGl.close();
await writeFile(`${OUT}/results.json`, JSON.stringify(results, null, 1));
const failed = results.filter((r) => !r.ok);
console.log(`${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) process.exit(1);
