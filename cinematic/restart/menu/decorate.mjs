// Business sub-pages: photo next to the headline, an "Auf dieser Seite" index of the page's sections, and a
// three-step how-to on the tool pages. Pure string functions; content of the existing sections is not changed.
import { ENTRIES, SERVICE_IMG, SECTOR_IMG, CHAIN_IMG, TOOL_PAGES } from './data.mjs'
import { esc, imgPath } from './render-menu.mjs'

const PAGE_IMG = Object.freeze({ 'index.html': 'sec-industrie', 'leistungen.html': 'tool-leistungen', 'phasen.html': 'tool-phasen', 'pilot.html': 'tool-pilot', 'ketten.html': 'ch-jarvis' })
const MAX_CHIPS = 7

/** photo slot for a business/*.html file name, or '' when the page keeps its current hero */
export function photoFor(file) {
  if (PAGE_IMG[file]) return PAGE_IMG[file]
  const base = file.replace(/\.html$/, '')
  if (SERVICE_IMG[base]) return SERVICE_IMG[base]
  if (base.startsWith('branche-')) return SECTOR_IMG[base.slice(8)] ?? ''
  if (base.startsWith('kette-')) return CHAIN_IMG[base.slice(6)] ?? ''
  return ''
}

export const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48)

const HERO = /<section class="hero( chain-hero)?">([\s\S]*?)<\/section>/
const HERO_AT = /<section class="hero[^"]*">/

export function addHeroPhoto(html, img) {
  if (!img || html.includes('mx-hero-art')) return html
  return html.replace(HERO, (_m, chain = '', inner) => `<section class="hero${chain} mx-hero"><div class="mx-hero-copy">${inner}</div><figure class="mx-hero-art"><img src="${esc(imgPath(img, '../', 'full'))}" alt="" width="1280" height="800" fetchpriority="high" decoding="async"><figcaption>Symbolfoto · <a href="../menu-assets/NOTICES.txt">Bildnachweis</a></figcaption></figure></section>`)
}

/** give every top-level section with an h2 an id and return [id, heading] pairs in page order */
export function indexSections(html) {
  const found = []
  const out = html.replace(/<section\b([^>]*)>((?:(?!<\/?section\b)[\s\S]){0,600}?)<h2\b[^>]*>([\s\S]*?)<\/h2>/g, (m, attrs, before, h2) => {
    if (/\bhidden\b/.test(attrs) || /class="hero/.test(attrs)) return m
    const text = h2.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
    if (!text) return m
    let id = attrs.match(/\bid="([^"]+)"/)?.[1]
    let a = attrs
    if (!id) { id = `mx-${slug(text)}`; a = `${attrs} id="${id}"` }
    found.push([id, text.replace(/\.$/, '')])
    return `<section${a}>${before}${m.slice(m.indexOf('<h2'))}`
  })
  return { html: out, sections: found }
}

export function addOnPage(html) {
  if (html.includes('class="mx-onpage"')) return html
  const { html: withIds, sections } = indexSections(html)
  if (sections.length < 2) return html
  const chips = sections.slice(0, MAX_CHIPS).map(([id, t]) => `<a href="#${esc(id)}">${esc(t.length > 42 ? `${t.slice(0, 40)}…` : t)}</a>`).join('')
  const nav = `<nav class="mx-onpage" aria-label="Auf dieser Seite"><span>Auf dieser Seite</span>${chips}</nav>`
  const end = withIds.search(HERO_AT)
  if (end === -1) return withIds
  const close = withIds.indexOf('</section>', end) + '</section>'.length
  return withIds.slice(0, close) + nav + withIds.slice(close)
}

export function addHowTo(html, file) {
  const key = TOOL_PAGES[file]
  if (!key || html.includes('class="mx-howto"')) return html
  const v = ENTRIES[key]
  const block = `<section class="mx-howto" aria-label="So nutzen Sie ${esc(v.title)}"><span class="kicker">So funktioniert es</span><h2>${esc(v.title)} in drei Schritten.</h2><ol>${v.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol><p>${esc(v.line)}</p></section>`
  if (file === 'index.html') {
    const at = html.indexOf('<section class="section" id="wirtschaftlichkeit"')
    if (at === -1) throw new Error('menu: business/index.html lost #wirtschaftlichkeit')
    return html.slice(0, at) + block + html.slice(at)
  }
  const nav = html.indexOf('</nav>', html.indexOf('class="mx-onpage"'))
  const at = nav !== -1 && html.includes('class="mx-onpage"') ? nav + 6 : html.indexOf('</section>', html.search(HERO_AT)) + '</section>'.length
  return html.slice(0, at) + block + html.slice(at)
}

export function decorateBusiness(html, file) {
  if (!HERO.test(html)) return html
  return addHowTo(addOnPage(addHeroPhoto(html, photoFor(file))), file)
}
