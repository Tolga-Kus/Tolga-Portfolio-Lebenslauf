// Dev-time tool, not part of build.sh: refreshes the page screenshots used as previews in the menu, the overview
// and the customer portfolio. Run after `bash build.sh` with a local server on public/ and Playwright available:
//   python3 -m http.server 8093 --directory public &
//   node cinematic/restart/menu/capture.mjs http://127.0.0.1:8093 [name ...]
// Writes assets/shots/<name>.jpg (1280×800) and <name>-t.jpg (240×150). External pages (the Grok site) are the
// owner's own project and are captured once so the published site never requests them at runtime.
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = join(fileURLToPath(new URL('.', import.meta.url)), 'assets', 'shots')
const GROK = 'https://lunar-zephyr-wolf-blade.grok.me/'

/** name → [path or absolute URL, optional selector to scroll into view, optional extra wait in ms] */
export const SHOTS = Object.freeze({
  home: ['', null], 'home-services': ['#dienstleistungen', '#dienstleistungen'], functions: ['functions/', null], praxis: ['functions/#praxisfaelle', '#praxisfaelle'], leistungen: ['business/leistungen.html', null],
  phasen: ['business/phasen.html', '#phasen-filter, select'], rechner: ['business/#wirtschaftlichkeit', '#wirtschaftlichkeit'],
  pilot: ['business/pilot.html', null], control: ['functions/control/', null], overview: ['overview.html', null],
  saas: ['saas/', null], jarvis: ['jarvis/', null], customer: ['customer/', null], programs: ['programs/', null],
  design: ['design/', null], dashboards: ['design/visual-dashboards.html', null],
  'frontend-studio': ['frontend-studio/', '#galerie, [id*=galerie], section:nth-of-type(2)', 6000], 'fall-dachkraft': ['functions/fall-dachkraft.html', null],
  'sf-barber': ['site-factory/barber.html', null], 'composed-friseur': ['design-engine/composed/friseur-funnel/', null],
  'grok-home': [GROK, null], 'grok-atelier': [`${GROK}frontend/atelier`, null], 'grok-werkbank': [`${GROK}werkbank`, null],
})

/** hide floating helpers (assistant button, bottom bar, menu button) so the preview shows the page itself */
const CLEAN = `for (const el of document.querySelectorAll('body *')) { const s = getComputedStyle(el); if (s.position === 'fixed') { const r = el.getBoundingClientRect(); if (r.width * r.height < innerWidth * innerHeight * 0.3) el.style.visibility = 'hidden' } }`

async function thumb(page, jpg) {
  const data = `data:image/jpeg;base64,${jpg.toString('base64')}`
  const url = await page.evaluate(async (src) => {
    const img = new Image(); img.src = src; await img.decode()
    const c = document.createElement('canvas'); c.width = 240; c.height = 150
    c.getContext('2d').drawImage(img, 0, 0, 240, 150); return c.toDataURL('image/jpeg', 0.78)
  }, data)
  return Buffer.from(url.split(',')[1], 'base64')
}

export async function capture(base, names = Object.keys(SHOTS)) {
  mkdirSync(OUT, { recursive: true })
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  const scratch = await browser.newPage() // about:blank, no page CSP in the way of the data: URL
  try {
    for (const name of names) {
      const [path, focus, wait = 0] = SHOTS[name]
      const url = /^https?:/.test(path) ? path : `${base.replace(/\/$/, '')}/${path}`
      await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 })
      await page.waitForTimeout(1200 + wait)
      if (focus) await page.locator(focus).first().scrollIntoViewIfNeeded().catch(() => {})
      await page.evaluate(CLEAN)
      const jpg = await page.screenshot({ type: 'jpeg', quality: 72 })
      writeFileSync(join(OUT, `${name}.jpg`), jpg)
      writeFileSync(join(OUT, `${name}-t.jpg`), await thumb(scratch, jpg))
      console.log('shot', name)
    }
  } finally { await browser.close() }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [base = 'http://127.0.0.1:8093', ...names] = process.argv.slice(2)
  await capture(base, names.length ? names : undefined)
}
