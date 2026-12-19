// Swaps the generated <aside id="mos-sidebar"> on a page for the visual menu, keeping every link other build steps
// appended to it, and wires the menu stylesheet and filter script. Pure string functions.
import { renderMenu, knownHrefs } from './render-menu.mjs'
import { PERSONAL_PATHS } from '../platform-only/strip.mjs'

/** personal pages leave the published platform (owner 18.12.2026); never carry them into the new menu */
const isPersonal = (key) => PERSONAL_PATHS.some((p) => key === p || key.startsWith(p.endsWith('/') ? p : `${p}#`))

const ASIDE_OPEN = '<aside id="mos-sidebar"'

/** canonical root-relative href: drop the page prefix and a trailing index.html */
export function canonical(href, prefix) {
  let h = href
  if (prefix !== './' && h.startsWith(prefix)) h = h.slice(prefix.length)
  else if (h.startsWith('./')) h = h.slice(2)
  return h.replace(/(^|\/)index\.html(?=$|[#?])/, '$1')
}

export function findAside(html) {
  const start = html.indexOf(ASIDE_OPEN)
  if (start === -1) return null
  const openEnd = html.indexOf('>', start) + 1
  const end = html.indexOf('</aside>', openEnd)
  if (end === -1) throw new Error('menu: unterminated #mos-sidebar')
  return { start, openEnd, end, close: end + '</aside>'.length, open: html.slice(start, openEnd), inner: html.slice(openEnd, end) }
}

export function prefixOf(inner) {
  const m = inner.match(/<a class="side-brand" href="([^"]*)"/)
  if (!m) throw new Error('menu: sidebar without side-brand link')
  return m[1]
}

const strip = (s) => s.replace(/<[^>]+>/g, '').replace(/\s*↗\s*$/, '').trim()

/** links inside the old sidebar that the new menu does not already cover (appended by later build steps) */
export function extrasOf(inner, prefix, groups) {
  const known = knownHrefs(groups)
  const seen = new Set()
  const out = []
  for (const m of inner.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)) {
    if (/class="side-(brand|contact)"/.test(m[1])) continue
    const href = m[1].match(/href="([^"]*)"/)?.[1]
    if (href === undefined || /^(https?:|mailto:)/.test(href)) continue
    const key = canonical(href, prefix)
    if (known.has(key) || seen.has(key) || isPersonal(key)) continue
    seen.add(key)
    out.push({ href: key, label: strip(m[2]) })
  }
  return out
}

/** depth prefix for a file path relative to the public root */
export const prefixForPath = (rel) => '../'.repeat(rel.split('/').length - 1) || './'

export function swapSidebar(html, groups) {
  const a = findAside(html)
  if (!a) return html
  const prefix = prefixOf(a.inner)
  const menu = renderMenu(prefix, groups, extrasOf(a.inner, prefix, groups))
  const open = a.open.includes('class=') ? a.open : a.open.replace(ASIDE_OPEN, `${ASIDE_OPEN} class="mx-menu"`)
  let out = html.slice(0, a.start) + open + menu + '</aside>' + html.slice(a.close)
  if (!out.includes('menu-assets/menu.css')) out = out.replace('</head>', `<link rel="stylesheet" href="${prefix}menu-assets/menu.css"></head>`)
  if (!out.includes('menu-assets/menu.mjs')) {
    const at = out.lastIndexOf('</body>')
    out = out.slice(0, at) + `<script type="module" src="${prefix}menu-assets/menu.mjs"></script>` + out.slice(at)
  }
  return out
}
