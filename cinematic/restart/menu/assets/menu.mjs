// Filter for the visual menu and the overview page. Progressive enhancement: without JS every link stays visible.
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const matches = (el, words) => { const t = norm(el.dataset.mxSearch ?? el.textContent ?? ''); return words.every((w) => t.includes(w)) }
const show = (el, on) => { if (on) el.removeAttribute('data-mx-hidden'); else el.setAttribute('data-mx-hidden', '') }

function filterMenu(root, query) {
  const words = norm(query).split(/\s+/).filter(Boolean)
  let hits = 0
  for (const a of root.querySelectorAll(':scope > a[data-mx-search]')) { const on = matches(a, words); show(a, on); hits += on }
  for (const g of root.querySelectorAll(':scope > details.mx-group')) {
    const head = matches(g.querySelector('summary'), words)
    let subHits = 0
    for (const s of g.querySelectorAll('a.mx-sub')) { const on = head || matches(s, words); show(s, on); subHits += on }
    show(g, head || subHits > 0)
    if (words.length) { if (!g.dataset.mxWasOpen) g.dataset.mxWasOpen = g.open ? '1' : '0'; g.open = subHits > 0 && !head ? true : g.open }
    else if (g.dataset.mxWasOpen) { g.open = g.dataset.mxWasOpen === '1'; delete g.dataset.mxWasOpen }
    hits += head || subHits > 0
  }
  for (const l of root.querySelectorAll(':scope > .side-label')) show(l, !words.length)
  root.querySelector('.mx-empty')?.toggleAttribute('hidden', hits > 0 || !words.length)
}

function filterPage(scope, query) {
  const words = norm(query).split(/\s+/).filter(Boolean)
  for (const el of scope.querySelectorAll('[data-mx-search]')) show(el, matches(el, words))
  for (const sec of scope.querySelectorAll('[data-mx-section]')) show(sec, !words.length || sec.querySelector('[data-mx-search]:not([data-mx-hidden])') !== null)
  const empty = scope.querySelector('[data-mx-page-empty]')
  if (empty) empty.hidden = !words.length || scope.querySelector('[data-mx-search]:not([data-mx-hidden])') !== null
}

const side = document.getElementById('mos-sidebar')
const field = side?.querySelector('[data-mx-filter]')
if (side && field) field.addEventListener('input', () => filterMenu(side, field.value))
const pageField = document.querySelector('[data-mx-page-filter]')
if (pageField) pageField.addEventListener('input', () => filterPage(document.querySelector('main') ?? document.body, pageField.value))
document.documentElement.dataset.mxMenuReady = 'true'
