// #745 P2b — a saved Jarvis landing draft becomes an OFFER page (/angebot/<slug>/): the branch template the studio
// picks (matchDesign), the prospect's name, an expiry date and the enquiry form to MASCHINE OS. Content only: no
// prices, references or contact details are invented; every text slot the draft does not fill stays a visible draft
// marker. The workflow `angebot-erstellen.yml` calls `writeOfferBrief`; nothing here sends anything.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { compile } from './compile.mjs';
import { mixedBrief } from './jarvis-design-selection.mjs';
import { OFFER_SLUG, offerProblem } from './offer.mjs';
import { render } from './render.mjs';

export const INTAKE_ENDPOINT = 'https://auhccyenplvtcxxjicjg.supabase.co/functions/v1/inquiry-intake';
export const PRIVACY_URL = 'https://tolgakus-rechtliches.vercel.app/datenschutz/';
export const FOR_NAME = /^[\p{L}\p{N}][\p{L}\p{N} &.,'’()-]{0,79}$/u;
const SLUG_MAX = 80;

/** The offer brief for one prospect. Throws (German) on anything that would not make a valid offer page. */
export function offerBrief(draft, registry, templates, { slug, forName, until }, now = Date.now()) {
  if (typeof slug !== 'string' || slug.length > SLUG_MAX || !OFFER_SLUG.test(slug)) throw Error('Ungültige Adresse (slug)');
  if (typeof forName !== 'string' || !FOR_NAME.test(forName.trim())) throw Error('Ungültiger Name des Empfängers');
  const base = mixedBrief(draft, registry, templates, 'auto');
  const name = forName.trim();
  const brief = {
    ...base, slug, mode: 'angebot',
    business: { ...base.business, name },
    offer: { for: name, until },
    contact: { intake: { endpoint: INTAKE_ENDPOINT, privacyUrl: PRIVACY_URL } },
  };
  const problem = offerProblem(brief, now);
  if (problem) throw Error(problem);
  compile(brief, registry); // full brief validation (throws)
  const { report } = render(brief, registry, templates);
  if (report.form !== 'inquiry-intake') throw Error('Das Anfrageformular konnte nicht angeschlossen werden');
  return brief;
}

/** Writes composer/briefs/<slug>.json (refuses to overwrite another offer). Returns the path. */
export function writeOfferBrief(dir, brief, exists) {
  const path = join(dir, `${brief.slug}.json`);
  if (exists(path)) throw Error('Für diese Adresse gibt es schon ein Angebot');
  writeFileSync(path, `${JSON.stringify(brief, null, 2)}\n`);
  return path;
}
