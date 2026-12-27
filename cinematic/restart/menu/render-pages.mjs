// "Alles auf einen Blick" overview and the MASCHINE OS customer portfolio page. Pure renderers; the caller passes
// the sidebar markup of the page and the counts read from the existing data files.
import { ENTRIES, EXTRAS } from './data.mjs'
import { PROJECTS } from './portfolio.mjs'
import { esc, imgPath } from './render-menu.mjs'

const TOGGLE = '<button id="mos-menu-toggle" type="button" aria-controls="mos-sidebar" aria-expanded="false">☰ Menü</button><button id="mos-menu-shade" type="button" aria-label="Menü schließen" hidden></button>'

export function shell({ prefix, title, description, aside, body, current }) {
  const nav = [['uebersicht.html', 'Überblick'], ['business/kundenprojekte.html', 'Kundenportfolio'], ['business/pilot.html', 'Pilot'], ['#kontakt', 'Kontakt']]
    .map(([h, l]) => `<a href="${prefix}${h}"${h === current ? ' aria-current="page"' : ''}>${l}</a>`).join('')
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(title)}</title><meta name="description" content="${esc(description)}"><link rel="stylesheet" href="${prefix}home-assets/home.css"><link rel="stylesheet" href="${prefix}menu-assets/menu.css"></head><body class="mx-page"><header class="mx-top"><a class="mx-logo" href="${prefix}">MASCHINE<span>OS.</span></a><nav aria-label="Schnellzugriff">${nav}</nav></header><main id="inhalt">${body}</main><footer class="mx-foot">MASCHINE OS · eigene Projektarbeit · <a href="${prefix}menu-assets/NOTICES.txt">Bild- und Schriftnachweise</a><a href="${prefix}overview.html">Suchbare Gesamtübersicht</a></footer>${TOGGLE}<aside id="mos-sidebar" aria-label="Seitennavigation" inert>${aside}</aside><script type="module" src="${prefix}home-assets/sidebar.mjs"></script><script type="module" src="${prefix}menu-assets/menu.mjs"></script></body></html>`
}

function card(prefix, key, shots, width = 'mx-w4') {
  const v = ENTRIES[key]
  const shot = v.shot && !v.img.startsWith('shot:') && shots.has(v.shot) ? `<img class="mx-shot" src="${esc(imgPath(`shot:${v.shot}`, prefix, 'full'))}" alt="Vorschau der Seite ${esc(v.title)}" width="640" height="400" loading="lazy" decoding="async">` : ''
  const steps = v.steps ? `<ol class="mx-steps" aria-label="So nutzen Sie die Seite">${v.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : ''
  return `<a class="mx-card ${width}" href="${esc(prefix + key)}" data-mx-search="${esc(`${v.title} ${v.line} ${(v.steps ?? []).join(' ')}`.toLowerCase())}"><figure><img src="${esc(imgPath(v.img, prefix, 'full'))}" alt="" width="1280" height="800" loading="lazy" decoding="async">${shot}<figcaption>${shot || v.img.startsWith('shot:') ? 'Seitenvorschau' : 'Bereich'}</figcaption></figure><div class="mx-body"><h3>${esc(v.title)}</h3><p>${esc(v.line)}</p>${steps}<span class="mx-go">Öffnen →</span></div></a>`
}

/** bento widths on a 12-column grid: a full-width feature first, then rows of three or two without orphans */
export function bentoWidths(n) {
  if (n <= 0) return []
  const rest = n - 1
  const w = rest % 3 === 0 ? Array(rest).fill('mx-w4') : rest % 3 === 1 ? (rest === 1 ? ['mx-w12'] : [...Array(rest - 4).fill('mx-w4'), 'mx-w6', 'mx-w6', 'mx-w6', 'mx-w6']) : [...Array(rest - 2).fill('mx-w4'), 'mx-w6', 'mx-w6']
  return ['mx-feature', ...w]
}

function bento(prefix, keys, shots) {
  const w = bentoWidths(keys.length)
  return `<div class="mx-bento">${keys.map((k, i) => card(prefix, k, shots, w[i])).join('')}</div>`
}

function tiles(prefix, items) {
  return `<div class="mx-group-grid">${items.map((s, i) => `<a class="mx-tile" href="${esc(prefix + s.href)}" data-mx-search="${esc(`${s.title} ${s.line}`.toLowerCase())}">${s.img ? `<img src="${esc(imgPath(s.img, prefix, 'full'))}" alt="" width="1280" height="800" loading="lazy" decoding="async">` : ''}<div><i>${String(i + 1).padStart(2, '0')}</i><b>${esc(s.title)}</b><small>${esc(s.line)}</small></div></a>`).join('')}</div>`
}

function section(id, kicker, title, text, inner) {
  return `<section class="mx-section" id="${id}" data-mx-section aria-labelledby="${id}-h"><header><div><span class="mx-kicker">${kicker}</span><h2 id="${id}-h">${title}</h2></div><p>${text}</p></header>${inner}</section>`
}

/**
 * @param {{prefix:string, groups:any[], extras:{href:string,label:string}[], counts:{label:string,value:number}[], shots:Set<string>}} o
 */
export function overviewBody({ prefix, groups, extras, counts, shots }) {
  const [services, sectors, chains, cases] = groups
  const facts = counts.map((c) => `<li><strong>${c.value}</strong><span>${esc(c.label)}</span></li>`).join('')
  const jump = [['start', 'Start'], ['leistungen', 'Leistungen'], ['branchen', 'Branchen'], ['ketten', 'Ketten'], ['faelle', 'Fälle'], ['werkzeuge', 'Werkzeuge'], ['portfolio', 'Portfolio']]
    .map(([id, l]) => `<a href="#${id}">${l}</a>`).join('')
  let b = `<section class="mx-hero-band"><img src="${esc(imgPath('hero-overview', prefix, 'full'))}" alt="" width="1280" height="800" fetchpriority="high"><div><span class="mx-kicker">Alles auf einen Blick</span><h1>Jede Seite.<br>Ein Überblick.</h1><p class="mx-lead">Hier sehen Sie jeden Menüpunkt mit Bild, einer Zeile, was Sie dort bekommen, und – bei Werkzeugen – wie Sie sie benutzen. Ein Klick führt direkt hin.</p><ul class="mx-facts">${facts}</ul></div></section>`
  b += `<div class="mx-filterbar"><label class="mx-visually-hidden" for="mx-page-filter" style="position:absolute;left:-9999px">Seiten filtern</label><input id="mx-page-filter" type="search" data-mx-page-filter placeholder="Filtern – z. B. Rechner, Shop, Recruiting" autocomplete="off">${jump}</div><p data-mx-page-empty hidden class="mx-note" style="margin:24px clamp(18px,4vw,56px)">Keine passende Seite gefunden. Filter leeren, um alles zu sehen.</p>`
  b += section('start', 'Start &amp; Lösungen', 'Wo Sie anfangen.', 'Die Startseite erklärt das Angebot; Funktionen und Praxisfälle zeigen, was davon belegt ist.', bento(prefix, ['', 'functions/', '#dienstleistungen', 'functions/#praxisfaelle'], shots))
  b += section('leistungen', services.title, 'Ein Problem. Eine Leistung.', services.line, tiles(prefix, services.items))
  b += section('branchen', sectors.title, 'Ihre Branche.', sectors.line, tiles(prefix, sectors.items))
  b += section('ketten', chains.title, 'Ganze Abläufe zum Ausprobieren.', chains.line, tiles(prefix, chains.items))
  b += section('faelle', cases.title, 'Fälle mit Nachweis und Grenze.', cases.line, `<div class="mx-chips">${cases.items.map((s) => `<a class="mx-noimg" href="${esc(prefix + s.href)}" data-mx-search="${esc(`${s.title} ${s.line}`.toLowerCase())}">${esc(s.title)}</a>`).join('')}</div>`)
  b += section('werkzeuge', 'Vertiefung &amp; Werkzeuge', 'Rechnen, planen, prüfen.', 'Jedes Werkzeug mit den drei Schritten, die Sie dort tun. Ergebnisse sind Modellrechnungen oder Entwürfe – keine Zusagen.', bento(prefix, ['business/#wirtschaftlichkeit', 'business/pilot.html', 'business/leistungen.html', 'business/phasen.html', 'functions/control/'], shots))
  const plat = extras.filter((x) => EXTRAS[x.href]).map((x) => ({ href: x.href, title: x.label, line: EXTRAS[x.href].line, img: shots.has(EXTRAS[x.href].img.slice(5)) ? EXTRAS[x.href].img : '' }))
  b += section('portfolio', 'Kundenportfolio &amp; Plattform', 'Was mit MASCHINE OS gebaut wurde.', 'Eigene Projekte, Beispiel-Webseiten, Vorlagen und Werkzeuge – jeweils mit echter Seitenvorschau.', `${bento(prefix, ['business/kundenprojekte.html', 'overview.html'], shots)}${plat.length ? `<h3 style="margin:34px 0 14px">Plattform ausprobieren</h3>${tiles(prefix, plat)}` : ''}`)
  return b
}

export function portfolioBody({ prefix }) {
  const projects = PROJECTS.map((p) => {
    const href = p.external ? p.href : prefix + p.href
    const ext = p.external ? ' rel="noopener" target="_blank"' : ''
    const more = (p.extra ?? []).map((x) => `<a class="mx-btn alt" href="${esc(x.href.startsWith('http') ? x.href : prefix + x.href)}"${x.href.startsWith('http') ? ' rel="noopener" target="_blank"' : ''}>${esc(x.label)}</a>`).join('')
    const gallery = (p.gallery ?? []).map(([shot, label]) => `<figure><img src="${esc(imgPath(`shot:${shot}`, prefix, 'full'))}" alt="Bildschirmfoto: ${esc(label)}" width="1280" height="800" loading="lazy" decoding="async"><figcaption>${esc(label)}</figcaption></figure>`).join('')
    return `<article class="mx-project" id="${p.id}" data-mx-search="${esc(`${p.title} ${p.line} ${p.points.join(' ')} ${p.kind}`.toLowerCase())}"><div class="mx-media"><figure class="mx-shotframe"><img src="${esc(imgPath(`shot:${p.shot}`, prefix, 'full'))}" alt="Bildschirmfoto: ${esc(p.title)}" width="1280" height="800" loading="lazy" decoding="async"></figure>${gallery ? `<div class="mx-gallery">${gallery}</div>` : ''}</div><div><span class="mx-tag" data-kind="${esc(p.kind)}">${esc(p.kind)}</span><h3>${esc(p.title)}</h3><p>${esc(p.line)}</p><ul>${p.points.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><div class="mx-actions"><a class="mx-btn" href="${esc(href)}"${ext}>${p.external ? 'Seite öffnen ↗' : 'Ansehen →'}</a>${more}</div></div></article>`
  }).join('')
  const kinds = [...new Set(PROJECTS.map((p) => p.kind))]
  const counts = kinds.map((k) => `<li><strong>${PROJECTS.filter((p) => p.kind === k).length}</strong><span>${esc(k)}</span></li>`).join('')
  return `<section class="mx-hero-band"><img src="${esc(imgPath('svc-web', prefix, 'full'))}" alt="" width="1280" height="800" fetchpriority="high"><div><span class="mx-kicker">MASCHINE OS · Kundenportfolio</span><h1>Gebaut,<br>nicht behauptet.</h1><p class="mx-lead">Webseiten, Vorlagen und Werkzeuge, die mit MASCHINE OS entstanden sind – jede mit echter Seitenvorschau und ehrlicher Einordnung.</p><ul class="mx-facts">${counts}</ul></div></section><div class="mx-filterbar"><label for="mx-page-filter" style="position:absolute;left:-9999px">Projekte filtern</label><input id="mx-page-filter" type="search" data-mx-page-filter placeholder="Filtern – z. B. Friseur, Handwerk, Vorlage" autocomplete="off"></div><section class="mx-section" aria-labelledby="pf-h"><header><div><span class="mx-kicker">${PROJECTS.length} Einträge</span><h2 id="pf-h">Projekte mit Vorschau.</h2></div><p class="mx-note">Eigene Projekte, Beispiele und Vorlagen. Nachweise aus dem eigenen Projektportfolio, keine unabhängigen Kundenerfolgsberichte. Kundennamen erscheinen nur mit Freigabe.</p></header><div data-mx-section>${projects}</div><p data-mx-page-empty hidden class="mx-note">Kein passendes Projekt.</p></section><section class="mx-section"><span class="mx-kicker">Ihr Projekt</span><h2 style="margin:12px 0 16px">Ihre Seite als nächster Eintrag?</h2><p class="mx-lead">Beschreiben Sie Ihren Ablauf. Daraus entsteht ein Projektbrief mit klarem Umfang.</p><div class="mx-actions" style="margin-top:22px"><a class="mx-btn" href="${prefix}business/pilot.html">Projektbrief vorbereiten →</a><a class="mx-btn alt" href="${prefix}#kontakt">Kontakt aufnehmen</a></div></section>`
}
