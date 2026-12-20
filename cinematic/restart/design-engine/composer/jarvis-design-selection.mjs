// Existing design registry + composer. Deterministic niche match and curated content slots.
// Unknown/ambiguous niches remain editable; no prices, claims, references or contact details invented.
import { render } from './render.mjs';
import { validateDraft, sanitizePreview } from './jarvis-preview.mjs';
const niches = {
  undertone: /friseur|haarschnitt|haarstudio|haarsalon|barber|hair salon/,
  ashlar: /bauunternehmen|handwerk|sanierung|baugewerbe|dachdecker|malerbetrieb|schreinerei|elektriker|klempner/,
  sillage: /kreativagentur|werbeagentur|marketingagentur|branding|produktion[s ]?haus|creative agency/,
  onda: /designstudio|designagentur|webdesign|produktdesign|ux.design|ui.design/,
  murmur: /maschine os|automatisierung|\bki\b|\bai\b|saas|software|agenten|digitalisierung|logistik|lagerverwaltung|prozessoptimierung/,
  fellgate: /kanzlei|rechtsanw|anwalt|jurist|steuerberatung|law firm/,
  hwaro: /restaurant|gastronomie|bistro|cafe|café|sushi|grillhaus|pizzeria|gasthaus/,
  glaze: /nagelstudio|manik[uü]re|nail studio|nail salon/,
  pipit: /logop[aä]die|sprachtherapie|sprechtherapie|logopaed/,
  footnote: /podologie|fu[ßs]pflege|podolog|fußpraxis/,
  merge: /fahrschule|f[uü]hrerschein|fahrlehrer|driving school/,
  'two-buckets': /autopflege|fahrzeugaufbereitung|autow[aä]sche|autowasch|car wash|detailing/,
};
export function matchDesign(input, registry, preferred='auto') {
  const d=validateDraft(input);
  const known=registry.templates.filter(t=>Object.hasOwn(niches,t.id));
  if(preferred!=='auto') {
    const t=known.find(t=>t.id===preferred);
    if(!t)throw Error('Vorlage nicht installiert');
    return {id:t.id,niche:t.niche,reason:'manuell'};
  }
  const fields=[[d.topic_title,5],[d.hero.headline,3],[d.hero.subheadline,1]];
  const matches=known.map(t=>({id:t.id,niche:t.niche,score:fields.reduce((n,[v,w])=>n+(niches[t.id].test(v.toLowerCase())?w:0),0)})).sort((a,b)=>b.score-a.score);
  const winner=matches[0];
  if(winner?.score>0&&winner.score>(matches[1]?.score??0))return {...winner,reason:'Branche im Briefing'};
  // Prefer general technology for tech/operations; a neutral design-studio otherwise.
  const fallback=known.find(t=>t.id===(matches.some(m=>m.id==='murmur'&&m.score>0)?'murmur':'onda'));
  if(!fallback)throw Error('Keine geeignete Vorlage installiert');
  return {id:fallback.id,niche:fallback.niche,reason:'neutraler Vorschlag'};
}
// Keep the matched template's design tokens and media, but build semantic sections from the real draft.
export function mixedBrief(input,registry,templates,preferred='auto'){
  const d=validateDraft(input),match=matchDesign(d,registry,preferred);
  const t=registry.templates.find(v=>v.id===match.id);
  const hero=t.sections.find(s=>s.role==='hook'&&s.anchor),contact=t.sections.find(s=>s.role==='kontakt'&&s.anchor);
  if(!hero||!contact||!templates.has(t.id))throw Error('Vorlage ohne Einstieg oder Kontakt');
  return {slug:'jarvis-entwurf',mode:'demo',lang:'de',base:t.id,
    business:{name:d.topic_title,niche:t.niche},sections:[t.id+'#'+hero.anchor,t.id+'#'+contact.anchor],
    material:{prices:false,references:false,team:false},meta:{title:d.hero.headline,description:d.hero.subheadline},
    branchContent:d};
}
export function mixedPreview(input,registry,templates,preferred='auto',assetBase='/design-engine/'){
  return sanitizePreview(render(mixedBrief(input,registry,templates,preferred),registry,templates,{assetBase}));
}

// A small, explicit edit vocabulary. Instructions never become HTML or external actions.
export function editPreview(draft, command, registry, preferred = 'auto') {
  validateDraft(draft);
  const match = /^(?:(?:ändere|setze|ersetze|wechsle)\s+(?:(?:die|den|das)\s+)?)?(überschrift|titel|unterzeile|untertitel|buttontext|button|cta|design|vorlage|vorteil\s+[1-6])(?:\s*:\s*|\s+(?:auf|zu|durch|in)\s+)(.+)$/iu.exec(command.trim());
  if (!match) throw Error('Bitte Überschrift, Unterzeile, Button, Vorteil oder Design angeben.');
  const field = match[1].toLowerCase();
  const value = match[2].trim().replace(/^[„“"«](.+)[“”"»]$/u, '$1').trim();
  if (field === 'design' || field === 'vorlage') {
    const name = value.toLowerCase();
    const id = /^(auto|automatisch)$/.test(name) ? 'auto' :
      registry.templates.find(t => [t.id, t.name, t.niche].some(v => v?.toLowerCase() === name))?.id;
    if (!id) throw Error('Wähle eine installierte Vorlage aus der Liste.');
    matchDesign(draft, registry, id);
    return { draft, preferred: id };
  }
  const next = { ...draft, hero: { ...draft.hero }, benefits: [...draft.benefits] };
  if (field.startsWith('vorteil')) {
    const i = Number(field.at(-1)) - 1;
    if (i > next.benefits.length) throw Error('Bitte zuerst die vorherigen Vorteile ergänzen.');
    next.benefits[i] = value;
  } else if (field === 'überschrift' || field === 'titel') next.hero.headline = value;
  else if (field.startsWith('unter')) next.hero.subheadline = value;
  else next.cta = value;
  try { return { draft: validateDraft(next), preferred }; }
  catch { throw Error('Text prüfen. Höchstens 90 Zeichen im Titel, 220 in der Unterzeile, 180 je Vorteil und 40 im Button. Kein HTML.'); }
}
