// #745 P2 offer mode: a draft for one prospect at /angebot/<slug>/ — their name, their brand colours, noindex, and an
// end date. Static hosting cannot delete a page on time, so the date is enforced twice: the build writes a short
// "expired" page instead once the date has passed, and the page itself swaps its content out when opened too late.
import { esc } from './template.mjs';

// The slug ends in a random part (6+ characters) so an offer cannot be found by guessing the prospect's name.
export const OFFER_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*-[a-z0-9]{6,}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 90;

/** Last valid moment of an offer: the end of its day in Berlin winter time (a few minutes of grace in summer). */
export const offerEnd = (until) => Date.parse(`${until}T23:59:59+01:00`);

/** Brief check for mode "angebot"; returns an error text or null. `now` keeps the 90-day limit testable. */
export function offerProblem(brief, now = Date.now()) {
  if (!OFFER_SLUG.test(brief.slug)) return 'an offer slug ends in a random part, e.g. "salon-muster-k3x9q2"';
  const o = brief.offer;
  if (o === null || typeof o !== 'object' || Array.isArray(o)) return 'offer = { for, until } is required in mode "angebot"';
  for (const k of Object.keys(o)) if (!['for', 'until'].includes(k)) return `offer.${k} is unknown`;
  if (typeof o.for !== 'string' || !o.for.trim() || o.for.length > 80) return 'offer.for: the prospect\'s name (1–80 characters)';
  if (!DAY.test(o.until ?? '') || Number.isNaN(offerEnd(o.until))) return 'offer.until must be a date like 2027-01-31';
  if (offerEnd(o.until) - now > MAX_DAYS * 86_400_000) return `offer.until: at most ${MAX_DAYS} days ahead`;
  return null;
}

export const isExpired = (brief, now = Date.now()) => now > offerEnd(brief.offer.until);

const germanDate = (until) => until.split('-').reverse().join('.');

const OFFER_CSS = `<style data-8b-part="mos-offer">
.mos-offer { position: fixed; inset: auto 12px 12px auto; z-index: 2147483000; max-inline-size: min(26rem, calc(100vw - 24px));
  padding: .55em .9em; border-radius: 999px; background: #111; color: #fff; font: 500 13px/1.35 system-ui, sans-serif;
  box-shadow: 0 6px 24px rgb(0 0 0 / .25); }
.mos-offer strong { font-weight: 700; }
@media print { .mos-offer { display: none; } }
</style>`;

/** The bar, the expiry swap and its template; goes right before </body>. */
export function offerParts(brief) {
  const who = esc(brief.offer.for.trim());
  const date = germanDate(brief.offer.until);
  return [
    OFFER_CSS,
    `<aside class="mos-offer" aria-label="Hinweis zum Entwurf">Entwurf für <strong>${who}</strong> · gültig bis ${date}</aside>`,
    `<template id="mos-expired">${expiredBody(who)}</template>`,
    `<script data-8b-part="mos-offer">if (Date.now() > ${offerEnd(brief.offer.until)}) { document.title = 'Angebot abgelaufen'; document.body.replaceChildren(document.getElementById('mos-expired').content.cloneNode(true)); }</script>`,
  ].join('\n');
}

const expiredBody = (who) =>
  `<main style="min-height:100vh;display:grid;place-items:center;padding:24px;font:16px/1.5 system-ui,sans-serif;background:#f4f2ee;color:#151515"><div style="max-width:32rem"><h1 style="font-size:1.6rem;margin:0 0 .4em">Dieses Angebot ist abgelaufen.</h1><p style="margin:0">Der Entwurf für ${who} war befristet. Für eine neue Fassung einfach kurz melden.</p></div></main>`;

/** What the build writes once the date has passed: no template, no texts, nothing about the draft besides the name. */
export function expiredPage(brief) {
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Angebot abgelaufen</title>
</head>
<body style="margin:0">${expiredBody(esc(brief.offer.for.trim()))}</body>
</html>
`;
}
