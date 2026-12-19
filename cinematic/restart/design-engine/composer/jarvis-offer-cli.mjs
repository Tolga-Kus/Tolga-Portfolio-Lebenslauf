// #745 P2b — called by .github/workflows/angebot-erstellen.yml. Inputs come ONLY from environment variables (never
// from the shell command line): OFFER_SLUG, OFFER_FOR, OFFER_UNTIL, OFFER_DRAFT (the content-only landing draft JSON).
// Writes composer/briefs/<slug>.json and prints its path; exits 1 with a German reason otherwise.
import { existsSync } from 'node:fs';
import { BRIEFS, loadEngine } from './compose.mjs';
import { offerBrief, writeOfferBrief } from './jarvis-offer.mjs';

const DRAFT_MAX = 30000;
try {
  const raw = process.env.OFFER_DRAFT ?? '';
  if (!raw || raw.length > DRAFT_MAX) throw Error('Entwurf fehlt oder ist zu groß');
  const draft = JSON.parse(raw);
  const { registry, templates } = loadEngine();
  const brief = offerBrief(draft, registry, templates, { slug: process.env.OFFER_SLUG, forName: process.env.OFFER_FOR, until: process.env.OFFER_UNTIL });
  console.log(writeOfferBrief(BRIEFS, brief, existsSync));
} catch (e) {
  console.error(`Angebot nicht erstellt: ${e instanceof Error ? e.message : 'unbekannter Fehler'}`);
  process.exit(1);
}
