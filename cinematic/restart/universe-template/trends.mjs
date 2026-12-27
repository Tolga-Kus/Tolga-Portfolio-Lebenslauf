// Trend emphasis: Maschine OS Trend Radar signals decide ORDER and FOCUS, never facts. A signal can move a service
// the company already offers to the front, choose a CTA wording from a fixed list and name the trend topic next to
// that service. It never adds a service, a price, a promise or a statistic. Deterministic: same input, same output.

const STOP = new Set(['und', 'oder', 'der', 'die', 'das', 'mit', 'für', 'fuer', 'von', 'bei', 'ihre', 'ihr', 'eine', 'einen', 'ein', 'the', 'and', 'for', 'auf', 'aus', 'zum', 'zur', 'nach', 'wie', 'neue', 'neuer', 'neues']);
export const words = (s) => [...new Set(String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .split(/[^a-z0-9ß]+/).filter((w) => w.length >= 4 && !STOP.has(w)).map((w) => w.slice(0, 6)))];

const signalWords = (s) => words([s.trend_name, s.offer_or_product_hint, s.niche_or_market, s.problem_to_solve, s.content_angle].join(' '));

export function scoreService(service, signal) {
  const own = new Set(words(`${service.title} ${service.text}`));
  return signalWords(signal).filter((w) => own.has(w)).length;
}

// Fixed CTA vocabulary; the campaign goal only selects one of these. No free text from the signal reaches the button.
export const CTA = Object.freeze({
  termin: 'Termin anfragen',
  anfrage: 'Anfrage stellen',
  beratung: 'Beratung vereinbaren',
  rueckruf: 'Rückruf vereinbaren',
});
const INDUSTRY_CTA = Object.freeze({ friseur: 'termin', praxis: 'termin', handwerk: 'anfrage', allgemein: 'anfrage' });
export function ctaKey(goal, industry) {
  const g = String(goal).toLowerCase();
  if (/termin|buchung|booking|appointment/.test(g)) return 'termin';
  if (/beratung|consult/.test(g)) return 'beratung';
  if (/rückruf|rueckruf|anruf|call/.test(g)) return 'rueckruf';
  if (/lead|anfrage|angebot|quote|inquiry/.test(g)) return 'anfrage';
  return INDUSTRY_CTA[industry] ?? 'anfrage';
}

export function emphasis(profile, trends) {
  const signals = trends.signals;
  const ranked = profile.services.map((s, i) => {
    const scores = signals.map((sig) => ({ id: sig.id, score: scoreService(s, sig) }));
    const best = scores.reduce((a, b) => (b.score > a.score ? b : a), { id: null, score: 0 });
    return { service: s, index: i, score: best.score, signalId: best.id };
  }).sort((a, b) => b.score - a.score || a.index - b.index);
  const top = ranked.find((r) => r.score > 0) ?? null;
  const focusSignal = top ? signals.find((s) => s.id === top.signalId) : null;
  const goalSignal = focusSignal ?? signals.find((s) => s.campaign_goal) ?? null;
  const key = ctaKey(goalSignal?.campaign_goal ?? '', profile.industry);
  return {
    services: ranked.map((r) => r.service),
    reordered: ranked.some((r, i) => r.index !== i),
    focus: top && focusSignal ? { service: top.service, signalId: focusSignal.id, topic: focusSignal.trend_name, score: top.score } : null,
    cta: { key, label: CTA[key], from: goalSignal?.campaign_goal ? `trend:${goalSignal.id}` : `preset:${profile.industry}` },
    risks: signals.filter((s) => s.risk_area).map((s) => ({ signalId: s.id, risk_area: s.risk_area })),
    unused: signals.filter((s) => !ranked.some((r) => r.signalId === s.id && r.score > 0)).map((s) => s.id),
  };
}
