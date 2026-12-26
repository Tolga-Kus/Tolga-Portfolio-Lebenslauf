// Renderer: resolved content model + theme -> one static HTML page in the visual language of the platform homepage
// (universe background, glass navigation, sans + italic serif headline, accent pills, editorial service list).
// Every dynamic value passes esc(); no inline scripts or event handlers; no form; no external resource.
export const esc = (s) => String(s ?? '').replace(/[&<>"'`]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c]));
// JSON inside <script type="application/json">: never executed, and "<" is escaped so it cannot close the element.
export const jsonBlock = (id, value) => `<script type="application/json" id="${id}">${JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '')}</script>`;

export const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'";
export const BANNER = 'Demo – nicht veröffentlicht';
const INDUSTRY_LABEL = { friseur: 'Friseur & Salon', handwerk: 'Handwerk', praxis: 'Praxis', allgemein: 'Unternehmen' };
const CREW_COLORS = ['#92e8d8', '#7aa7ff', '#ff8fb1', '#ffd27a', '#b69cff', '#7de38f', '#ff9f6e', '#6fd3ff'];

// Hero shows only the first sentence of the about text; the about section shows the rest (no duplicate paragraph).
export const firstSentence = (t) => (/^.{20,220}?[.!?](?=\s|$)/.exec(t)?.[0] ?? t);
export const restAfterFirst = (t) => t.slice(firstSentence(t).length).trim() || t;
const open = (id, label) => `<p class="slot-open" data-open-slot="${esc(id)}"><span>Offen</span> ${esc(label)} — liefert der Inhaber</p>`;

function hero(m) {
  const checks = m.services.slice(0, 3).map((s) => `<li>${esc(s.title)}</li>`).join('');
  return `<section class="hero" id="start" aria-labelledby="hero-title" data-slot="hero">
<p class="eyebrow"><span class="tag">${esc(m.brand)}</span><span>${esc(INDUSTRY_LABEL[m.industry])}${m.city ? ` · ${esc(m.city)}` : ''}</span></p>
<h1 id="hero-title"><span class="line1">${esc(m.claim)}</span>${m.subline ? `<em class="line2">${esc(m.subline)}</em>` : ''}</h1>
${m.about ? `<p class="lead">${esc(firstSentence(m.about))}</p>` : open('about', 'Kurzbeschreibung des Unternehmens')}
<div class="actions"><a class="btn btn-primary" href="#kontakt">${esc(m.cta.label)} <span aria-hidden="true">↓</span></a><a class="btn btn-ghost" href="#leistungen">Leistungen ansehen</a></div>
${checks ? `<ul class="checks" aria-label="Schwerpunkte">${checks}</ul>` : ''}
</section>`;
}

function services(m) {
  const items = m.services.map((s, i) => `<li class="service${m.focus?.service === s ? ' is-focus' : ''}"><span class="num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><div><h3>${esc(s.title)}</h3>${s.text ? `<p>${esc(s.text)}</p>` : open(`services[${i}].text`, 'Beschreibung')}</div><span class="orb" aria-hidden="true"></span></li>`).join('');
  return `<section class="services" id="leistungen" aria-labelledby="leistungen-title" data-slot="leistungen">
<header class="section-head"><p class="kicker">Leistungen</p><h2 id="leistungen-title">Was ${esc(m.brand)} für Sie macht</h2></header>
${items ? `<ol class="service-list">${items}</ol>` : open('services', 'Liste der Leistungen')}
</section>`;
}

function focus(m) {
  if (!m.focus) return '';
  return `<section class="focus" id="fokus" aria-labelledby="fokus-title" data-slot="fokus">
<p class="kicker">Im Fokus</p><h2 id="fokus-title">${esc(m.focus.service.title)}</h2>
<p class="focus-text">Passend zum aktuellen Thema „${esc(m.focus.topic)}“ steht diese Leistung vorn.</p>
<p class="draft-note">Auswahl durch den MASCHINE OS Trend-Radar (Entwurf, keine Prognose).</p>
</section>`;
}

function about(m) {
  return `<section class="about" id="ueber" aria-labelledby="ueber-title" data-slot="ueber">
<p class="kicker">Über ${esc(m.brand)}</p><h2 id="ueber-title" class="visually-hidden">Über ${esc(m.brand)}</h2>
${m.about ? `<p class="about-text">${esc(restAfterFirst(m.about))}</p>` : open('about', 'Text über das Unternehmen')}
<div class="image-slots">${(m.images.length ? m.images.slice(0, 3) : [{ hint: 'Bild vom Team oder Ort' }, { hint: 'Bild einer Arbeit' }]).map((img) => `<figure class="image-slot"><span aria-hidden="true"></span><figcaption>Bildplatz: ${esc(img.hint)}${img.rightsConfirmed ? '' : ' (Rechte offen)'}</figcaption></figure>`).join('')}</div>
</section>`;
}

function proof(m) {
  const items = m.proof.map((p) => `<li><blockquote>${esc(p.text)}</blockquote><p class="proof-source">${esc(p.source)}</p></li>`).join('');
  return `<section class="proof" id="nachweise" aria-labelledby="nachweise-title" data-slot="beweis">
<header class="section-head"><p class="kicker">Nachweise</p><h2 id="nachweise-title">Echt und belegt</h2></header>
${items ? `<ul class="proof-list">${items}</ul>` : open('proof', 'Kundenstimmen, Zertifikate oder Referenzen (nur echte, bestätigte)')}
</section>`;
}

function contact(m) {
  const row = (label, value, id) => `<div><dt>${label}</dt><dd>${value ? esc(value) : open(`contact.${id}`, label)}</dd></div>`;
  return `<section class="contact" id="kontakt" aria-labelledby="kontakt-title" data-slot="kontakt">
<header class="section-head"><p class="kicker">Kontakt</p><h2 id="kontakt-title">${esc(m.cta.label)}</h2></header>
<dl class="contact-list">${row('Telefon', m.contact.phone, 'phone')}${row('E-Mail', m.contact.email, 'email')}${row('Adresse', m.contact.address, 'address')}${row('Zeiten', m.contact.hours, 'hours')}</dl>
<p class="draft-note">In dieser Demo wird nichts gesendet: kein Formular, keine Übermittlung.</p>
</section>`;
}

const SECTIONS = { hero, leistungen: services, fokus: focus, ueber: about, beweis: proof, kontakt: contact };

export function renderPage({ model: m, theme, mode }) {
  const tokens = Object.entries(theme.tokens).map(([k, v]) => `--u-${k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}:${v}`).join(';');
  const note = m.fictional ? 'Fiktives Beispielunternehmen – alle Angaben sind erfunden.' : 'Entwurf aus öffentlichen Website-Inhalten und Trend-Radar – vor Veröffentlichung vom Inhaber zu prüfen.';
  const description = `Demo-Entwurf der Website von ${m.brand} auf Basis der MASCHINE OS Universe-Vorlage. Nicht veröffentlicht.`;
  return `<!doctype html>
<html lang="de" data-template="universe-cursor-crew" data-mode="${esc(mode)}" data-universe="poster">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow, noarchive">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="referrer" content="no-referrer">
<meta name="color-scheme" content="dark">
<title>${esc(m.brand)} · Demo-Entwurf</title>
<meta name="description" content="${esc(description)}">
<style>:root{${tokens}}</style>
<link rel="stylesheet" href="./assets/universe.css">
<link rel="stylesheet" href="./assets/crew-mobile.css">
<script type="module" src="./assets/universe.mjs"></script>
<script type="module" src="./assets/crew.mjs"></script>
</head>
<body>
<p class="demo-banner" role="note" data-crew-ignore><strong>${BANNER}</strong> <span>${esc(note)}</span></p>
<div class="universe" aria-hidden="true" data-crew-ignore><div class="universe-poster"></div><canvas id="universe-canvas" width="1" height="1"></canvas></div>
<header class="nav">
<a class="brand" href="#start"><span class="brand-mark" aria-hidden="true">${esc(m.logoText)}</span><span>${esc(m.brand)}</span></a>
<nav aria-label="Seitennavigation"><a href="#leistungen">Leistungen</a><a href="#ueber">Über uns</a><a class="pill" href="#kontakt">${esc(m.cta.label)}</a></nav>
</header>
<main>
${m.order.map((id) => SECTIONS[id](m)).filter(Boolean).join('\n')}
</main>
<footer class="foot"><p>${esc(m.brand)} · Demo-Entwurf · Vorlage „Universe Cursor Crew“ von MASCHINE OS</p><p><a href="./assets/NOTICE.txt">Lizenzhinweise</a> · <a href="./manifest.json">Herkunft aller Inhalte</a></p></footer>
${jsonBlock('universe-scene', theme.scene)}
${jsonBlock('crew-config', { names: m.crewNames ?? [], colors: CREW_COLORS, boxColor: theme.tokens.accent, guideColor: theme.tokens.accentText })}
</body>
</html>
`;
}
