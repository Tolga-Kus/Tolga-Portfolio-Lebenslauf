import test from 'node:test'
import assert from 'node:assert/strict'
import { groupsFrom, renderMenu, imgPath, esc } from './render-menu.mjs'
import { canonical, extrasOf, swapSidebar, prefixForPath } from './sidebar-swap.mjs'
import { addHeroPhoto, addOnPage, addHowTo, photoFor, slug } from './decorate.mjs'
import { portfolioBody } from './render-pages.mjs'
import { PROJECTS } from './portfolio.mjs'
import { loadData, requiredPictures } from './install.mjs'
import { PERSONAL_PATHS } from '../platform-only/strip.mjs'

const data = loadData()
const groups = groupsFrom(data)
const OLD = '<aside id="mos-sidebar" aria-label="Seitennavigation" inert><a class="side-brand" href="../">MASCHINE<span>OS.</span></a><button type="button" class="side-close">Menü schließen ×</button><a href="../">Home / Startseite</a><a href="../business/pilot.html">Pilot-Konfigurator</a><a href="../site-factory/">Website-Fabrik ↗</a><a href="../frontend-studio/">Frontend-Studio ↗</a><a class="side-contact" href="../#kontakt">Projekt anfragen ↗</a></aside>'
const PAGE = `<html><head><title>x</title></head><body><header><a href="../">x</a></header><main><section class="hero"><span class="kicker">K</span><h1>Titel</h1></section><section class="section"><h2>Erster Teil.</h2></section><section class="section" id="zwei"><h2>Zweiter Teil</h2></section></main>${OLD}</body></html>`

test('groups are derived from the data files, not hard-coded counts', () => {
  assert.equal(groups[0].items.length, data.services.length)
  assert.equal(groups[1].items.length, data.sectors.length)
  assert.equal(groups[2].items.length, data.chains.length)
  assert.equal(groups[3].items.length, data.cases.length)
  assert.equal(groups[0].title, `${data.services.length} Dienstleistungen`)
})

test('canonical strips the page prefix and index.html', () => {
  assert.equal(canonical('../functions/index.html', '../'), 'functions/')
  assert.equal(canonical('./', './'), '')
  assert.equal(canonical('../../business/pilot.html', '../../'), 'business/pilot.html')
  assert.equal(prefixForPath('business/x.html'), '../')
  assert.equal(prefixForPath('index.html'), './')
})

test('links appended by other build steps survive as extras, known links do not repeat', () => {
  const inner = OLD.slice(OLD.indexOf('>') + 1, OLD.lastIndexOf('</aside>'))
  assert.deepEqual(extrasOf(inner, '../', groups), [{ href: 'site-factory/', label: 'Website-Fabrik' }, { href: 'frontend-studio/', label: 'Frontend-Studio' }])
})

test('the swapped menu keeps the sidebar contract used by sidebar.mjs and restart-qa', () => {
  const out = swapSidebar(PAGE, groups)
  for (const needle of ['class="side-brand"', 'class="side-close"', 'class="side-contact"', 'data-mx-filter', '../menu-assets/menu.css', '../menu-assets/menu.mjs', 'href="../site-factory/"', 'href="../frontend-studio/"', 'href="../uebersicht.html"', 'href="../business/kundenprojekte.html"']) assert.ok(out.includes(needle), needle)
  const links = out.slice(out.indexOf('<aside')).match(/<a\b/g).length
  assert.ok(links >= 45, `only ${links} menu links`)
  assert.equal(swapSidebar(out, groups).match(/menu-assets\/menu\.css/g).length, 1, 'idempotent assets')
})

test('menu links no personal page that the platform-only build removes', () => {
  const out = renderMenu('./', groups, [])
  for (const p of PERSONAL_PATHS) assert.ok(!out.includes(`href="./${p}`), p)
  // restart-qa flags any href containing these fragments as a personal link
  for (const f of ['workspace/', 'lab/studium', 'portfolio.html', '/drive/', '/gallery/', '/showcase/', '/spatial/']) assert.ok(!/href="[^"]*/.exec(out) || !out.match(/href="[^"]*"/g).some((h) => h.includes(f)), f)
})

test('every menu entry has picture, title and a non-empty line', () => {
  const html = renderMenu('./', groups, [])
  assert.ok(!/<small><\/small>/.test(html.replace(/class="mx-sub"[\s\S]*?<\/a>/g, '')))
  assert.ok(requiredPictures(groups).every((k) => typeof k === 'string' && k.length > 0))
  assert.equal(imgPath('shot:x', '../'), '../menu-assets/shots/x-t.jpg')
  assert.equal(imgPath('svc-dev', './', 'full'), './menu-assets/photos/svc-dev.webp')
})

test('business decoration adds photo, on-page index and keeps content', () => {
  let out = addHeroPhoto(PAGE, photoFor('logistik.html'))
  assert.ok(out.includes('class="hero mx-hero"') && out.includes('menu-assets/photos/svc-logistik.webp') && out.includes('<h1>Titel</h1>'))
  out = addOnPage(out)
  assert.ok(out.includes('href="#mx-erster-teil"') && out.includes('id="mx-erster-teil"') && out.includes('href="#zwei"'))
  assert.equal(addOnPage(out), out, 'idempotent')
  const how = addHowTo(out, 'pilot.html')
  assert.ok(how.includes('class="mx-howto"') && how.indexOf('mx-howto') > how.indexOf('mx-onpage'))
  assert.equal(addHowTo(out, 'logistik.html'), out)
  assert.equal(photoFor('bildquellen.html'), '')
  assert.equal(slug('Was wir verbessern.'), 'was-wir-verbessern')
})

test('customer portfolio stays honest: labelled kinds, no testimonials, no grok.me link (its host injects a builder palette)', () => {
  const html = portfolioBody({ prefix: '../' })
  assert.ok(!html.includes('grok.me'))
  assert.ok(html.includes('keine unabhängigen Kundenerfolgsberichte'))
  assert.ok(!/Kundenstimme|Testimonial|\d+\s*% (mehr|weniger)/i.test(html))
  assert.ok(PROJECTS.every((p) => ['Eigenes Projekt', 'Beispiel-Webseite', 'Vorlage', 'Plattform-Werkzeug', 'Fallbeispiel'].includes(p.kind)))
  assert.ok(!html.includes('src="https://'), 'previews are self-hosted')
})

test('escaping', () => { assert.equal(esc('<a "x">'), '&lt;a &quot;x&quot;&gt;') })

test('bento widths never leave a single orphan card in a row', async () => {
  const { bentoWidths } = await import('./render-pages.mjs')
  const span = { 'mx-w4': 4, 'mx-w6': 6, 'mx-w12': 12 }
  for (let n = 1; n <= 12; n++) {
    const w = bentoWidths(n)
    assert.equal(w.length, n)
    assert.equal(w[0], 'mx-feature')
    const total = w.slice(1).reduce((a, k) => a + span[k], 0)
    assert.equal(total % 12, 0, `n=${n}`)
  }
})

test('the 260px drawer never scrolls sideways: header wraps, long German words break', async () => {
  const { readFileSync } = await import('node:fs')
  const css = readFileSync(new URL('./assets/menu.css', import.meta.url), 'utf8')
  // Wordmark + "Menü schließen ×" (nowrap) are wider than the drawer; the close button must drop to its own row.
  assert.match(css, /#mos-sidebar\.mx-menu \.mx-head\{[^}]*flex-wrap:wrap/)
  // Grid text columns must be allowed to shrink below a compound word's width (Wirtschaftlichkeitsrechner).
  assert.match(css, /\.mx-txt\{[^}]*grid-template-columns:minmax\(0,1fr\)/)
  assert.match(css, /\.mx-sub span\{[^}]*grid-template-columns:minmax\(0,1fr\)/)
  assert.match(css, /\.mx-txt b\{[^}]*overflow-wrap:anywhere/)
})
