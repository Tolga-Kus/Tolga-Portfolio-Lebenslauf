// Renders the slide-in menu as a visual overview: every destination with picture, title and a "what you get" line,
// a filter field, and the four expandable groups with their sub-pages. Pure functions; no file access.
import { ENTRIES, EXTRAS, GROUP_IMG, SERVICE_IMG, SECTOR_IMG, CHAIN_IMG } from './data.mjs'

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c])

/** picture key → served path ('shot:x' = page screenshot, otherwise photo slot) */
export function imgPath(key, prefix, size = 'thumb') {
  const t = size === 'thumb' ? '-t' : ''
  if (key.startsWith('shot:')) return `${prefix}menu-assets/shots/${key.slice(5)}${t}.jpg`
  return `${prefix}menu-assets/photos/${key}${t}.webp`
}

/** Sub-pages of the four groups, derived from the existing data files (single source of truth). */
export function groupsFrom({ services, sectors, chains, cases }) {
  return [
    {
      id: 'services', title: `${services.length} Dienstleistungen`, img: GROUP_IMG.services,
      line: 'Je Leistungsbereich: Problem, Lösungsweg, Pilotumfang.',
      items: services.map((v) => ({ href: `business/${v[0]}.html`, title: v[1], line: v[2], img: SERVICE_IMG[v[0]] })),
    },
    {
      id: 'sectors', title: `${sectors.length} Branchen`, img: GROUP_IMG.sectors,
      line: 'Was MASCHINE OS in Ihrer Branche konkret prüfen würde.',
      items: sectors.map((v) => ({ href: `business/branche-${v[0]}.html`, title: v[1], line: v[2], img: SECTOR_IMG[v[0]] })),
    },
    {
      id: 'chains', title: `${chains.length} Geschäftsketten`, img: GROUP_IMG.chains,
      line: 'Komplette Abläufe mit Demo zum Selbst-Ausprobieren.',
      items: chains.map((c) => ({ href: `business/kette-${c.id}.html`, title: c.name, line: c.headline, img: CHAIN_IMG[c.id] })),
    },
    {
      id: 'cases', title: 'Alle Fallbeispiele', img: GROUP_IMG.cases,
      line: `${cases.length} Fälle mit Problem, Ablauf, Nachweis und Grenze.`,
      items: cases.map((c) => ({ href: `functions/fall-${c.id}.html`, title: c.title, line: c.problem })),
    },
  ]
}

function item(prefix, href, title, line, img, cls = 'mx-item') {
  const pic = img ? `<img class="mx-thumb" src="${esc(imgPath(img, prefix))}" alt="" width="64" height="44" loading="lazy" decoding="async">` : ''
  return `<a class="${cls}" href="${esc(prefix + href)}" data-mx-search="${esc(`${title} ${line}`.toLowerCase())}">${pic}<span class="mx-txt"><b>${esc(title)}</b><small>${esc(line)}</small></span></a>`
}

function entry(prefix, key) {
  const v = ENTRIES[key]
  if (!v) throw new Error(`menu: unknown entry ${key}`)
  return item(prefix, key, v.title, v.line, v.img)
}

function group(prefix, g) {
  const subs = g.items.map((s, i) => `<a class="mx-sub" href="${esc(prefix + s.href)}" data-mx-search="${esc(`${s.title} ${s.line}`.toLowerCase())}"><i>${String(i + 1).padStart(2, '0')}</i><span><b>${esc(s.title)}</b><small>${esc(s.line)}</small></span></a>`).join('')
  return `<details class="mx-group" data-mx-group="${g.id}"><summary><img class="mx-thumb" src="${esc(imgPath(g.img, prefix))}" alt="" width="64" height="44" loading="lazy" decoding="async"><span class="mx-txt"><b>${esc(g.title)}</b><small>${esc(g.line)}</small></span><i class="mx-count" aria-hidden="true">${g.items.length}</i></summary><div class="mx-subs">${subs}</div></details>`
}

/**
 * @param {string} prefix relative path from the page to the site root ('./', '../', …)
 * @param {ReturnType<typeof groupsFrom>} groups
 * @param {{href:string,label:string}[]} extras links appended by other build steps (href relative to root)
 */
export function renderMenu(prefix, groups, extras = []) {
  const [services, sectors, chains, cases] = groups
  let h = `<div class="mx-head"><a class="side-brand" href="${esc(prefix)}">MASCHINE<span>OS.</span></a><button type="button" class="side-close">Menü schließen ×</button></div>`
  h += `<label class="mx-search"><span>Seite finden</span><input type="search" data-mx-filter placeholder="z. B. Rechner, Shop, E-Mail" autocomplete="off"></label><p class="mx-empty" hidden>Keine passende Seite. <a href="${esc(prefix)}uebersicht.html">Alles auf einen Blick ansehen</a></p>`
  h += item(prefix, 'uebersicht.html', ENTRIES['uebersicht.html'].title, ENTRIES['uebersicht.html'].line, ENTRIES['uebersicht.html'].img, 'mx-item mx-feature')
  h += '<div class="side-label">Start &amp; Lösungen</div>'
  h += ['', '#dienstleistungen', 'functions/', 'functions/#praxisfaelle'].map((k) => entry(prefix, k)).join('')
  h += [services, sectors, chains, cases].map((g) => group(prefix, g)).join('')
  h += '<div class="side-label">Vertiefung &amp; Werkzeuge</div>'
  h += ['business/leistungen.html', 'business/phasen.html', 'business/#wirtschaftlichkeit', 'business/pilot.html', 'functions/control/'].map((k) => entry(prefix, k)).join('')
  h += '<div class="side-label">Kundenportfolio</div>'
  h += ['business/kundenprojekte.html', 'overview.html'].map((k) => entry(prefix, k)).join('')
  if (extras.length) {
    h += '<div class="side-label">Plattform ausprobieren</div>'
    h += extras.map((x) => {
      const meta = EXTRAS[x.href] ?? { line: '', img: '' }
      return item(prefix, x.href, x.label, meta.line, meta.img)
    }).join('')
  }
  h += `<a class="side-contact" href="${esc(prefix)}#kontakt">Projekt anfragen ↗</a>`
  return h
}

/** Every root-relative href the rendered menu links to (used to tell known links from appended extras). */
export function knownHrefs(groups) {
  const keys = new Set(Object.keys(ENTRIES))
  for (const g of groups) for (const s of g.items) keys.add(s.href)
  return keys
}
