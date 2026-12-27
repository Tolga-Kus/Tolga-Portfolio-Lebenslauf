// Menu redesign install step (owner 19.12.2026). Runs in build.sh after every page and menu link exists and before
// the platform-only strip, which then verifies that no personal page is linked. Steps:
// 1. copy self-hosted assets (photos, page screenshots, fonts, CSS/JS, notices) to public/menu-assets/
// 2. write uebersicht.html ("Alles auf einen Blick") and business/kundenprojekte.html
// 3. swap every generated sidebar for the visual menu (keeping links other steps appended)
// 4. add photo hero, on-page index and how-to strips to the business sub-pages
import { cpSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ENTRIES, EXTRAS } from './data.mjs'
import { PROJECTS } from './portfolio.mjs'
import { groupsFrom } from './render-menu.mjs'
import { swapSidebar, findAside, prefixOf, extrasOf } from './sidebar-swap.mjs'
import { shell, overviewBody, portfolioBody } from './render-pages.mjs'
import { decorateBusiness } from './decorate.mjs'

const HERE = fileURLToPath(new URL('.', import.meta.url))
const RESTART = join(HERE, '..')

export function loadData() {
  const json = (p) => JSON.parse(readFileSync(join(RESTART, p), 'utf8'))
  const catalog = json('functions/catalog.json')
  return {
    services: json('home/services.json'), sectors: json('business/sectors.json'), chains: json('business/chains.json'),
    cases: catalog.cases, capabilities: catalog.capabilities ?? [],
  }
}

function* htmlFiles(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) yield* htmlFiles(p)
    else if (name.endsWith('.html')) yield p
  }
}

/** every picture the menu and pages reference must exist, or the build fails instead of shipping broken images */
export function requiredPictures(groups) {
  const keys = new Set()
  for (const v of Object.values(ENTRIES)) { keys.add(v.img); if (v.shot) keys.add(`shot:${v.shot}`) }
  for (const v of Object.values(EXTRAS)) keys.add(v.img)
  for (const g of groups) { keys.add(g.img); for (const s of g.items) if (s.img) keys.add(s.img) }
  for (const p of PROJECTS) { keys.add(`shot:${p.shot}`); for (const [g] of p.gallery ?? []) keys.add(`shot:${g}`) }
  return [...keys]
}

function assertPictures(assetsDir, keys) {
  const missing = []
  for (const k of keys) {
    const shot = k.startsWith('shot:')
    const base = shot ? join(assetsDir, 'shots', k.slice(5)) : join(assetsDir, 'photos', k)
    const ext = shot ? '.jpg' : '.webp'
    for (const suffix of [ext, `-t${ext}`]) if (!existsSync(base + suffix)) missing.push(relative(assetsDir, base + suffix))
  }
  if (missing.length) throw new Error(`menu: missing pictures: ${missing.join(', ')}`)
}

function countsOf(data) {
  const c = [
    { label: 'Dienstleistungen', value: data.services.length }, { label: 'Branchen', value: data.sectors.length },
    { label: 'Geschäftsketten', value: data.chains.length }, { label: 'Praxisfälle', value: data.cases.length },
  ]
  if (data.capabilities.length) c.push({ label: 'Funktionen', value: data.capabilities.length })
  return c
}

export function install(publicDir) {
  const data = loadData()
  const groups = groupsFrom(data)
  const assets = join(publicDir, 'menu-assets')
  cpSync(join(HERE, 'assets'), assets, { recursive: true })
  assertPictures(assets, requiredPictures(groups))
  const shots = new Set(readdirSync(join(assets, 'shots')).filter((f) => !f.endsWith('-t.jpg')).map((f) => f.replace(/\.jpg$/, '')))

  const home = readFileSync(join(publicDir, 'index.html'), 'utf8')
  const a = findAside(home)
  if (!a) throw new Error('menu: homepage has no #mos-sidebar')
  const extras = extrasOf(a.inner, prefixOf(a.inner), groups)
  const reprefix = (inner, prefix) => inner.replace(/href="\.\//g, `href="${prefix}`)

  writeFileSync(join(publicDir, 'uebersicht.html'), shell({
    prefix: './', title: 'Alles auf einen Blick | MASCHINE OS', current: 'uebersicht.html', aside: a.inner,
    description: 'Jeder Bereich von MASCHINE OS mit Bild, Kurzbeschreibung und Direktlink: Leistungen, Branchen, Geschäftsketten, Fälle und Werkzeuge.',
    body: overviewBody({ prefix: './', groups, extras, counts: countsOf(data), shots }),
  }))
  writeFileSync(join(publicDir, 'business', 'kundenprojekte.html'), shell({
    prefix: '../', title: 'Kundenportfolio | MASCHINE OS', current: 'business/kundenprojekte.html', aside: reprefix(a.inner, '../'),
    description: 'Mit MASCHINE OS gebaute Webseiten, Vorlagen und Werkzeuge mit Seitenvorschau und ehrlicher Einordnung.',
    body: portfolioBody({ prefix: '../' }),
  }))

  let swapped = 0
  for (const f of htmlFiles(publicDir)) {
    const before = readFileSync(f, 'utf8')
    let after = swapSidebar(before, groups)
    if (after !== before) swapped++
    const rel = relative(publicDir, f)
    if (rel.startsWith('business/') && rel.split('/').length === 2) after = decorateBusiness(after, rel.slice(9))
    if (after !== before) writeFileSync(f, after)
  }
  console.log(`menu: visual menu on ${swapped} pages, ${extras.length} appended links kept, overview + customer portfolio written`)
  return { swapped, extras }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) install(process.argv[2] ?? 'public')
