// Existing design registry + composer. Deterministic niche match and curated content slots.
// Unknown/ambiguous niches remain editable; no prices, claims, references or contact details invented.
import { render } from './render.mjs';
import { projectBrief, validateDraft, sanitizePreview } from './jarvis-preview.mjs';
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
const titleParts=(value,count)=>{
  const words=value.split(/\s+/),parts=[];
  for(let i=0;i<count;i++){const n=Math.ceil(words.length/(count-i));parts.push(words.splice(0,n).join(' ')||'\u200b')}
  return parts;
};
const shortBrand=d=>[...d.topic_title.replace(/[^\p{L}\p{N}]/gu,'')].slice(0,7).join('').toUpperCase()||'STUDIO';
function heroSlots(id,d){
  const h=d.hero.headline,s=d.hero.subheadline,p=d.problem||'Ausgangslage noch offen',l=d.solution||'Lösung offen',a=d.cta,b=d.benefits,steps=d.how_it_works;
  const [x,y,z]=titleParts(h,3),[i,j]=titleParts(h,2);
  const letters=[...shortBrand(d)];
  switch(id){
    case 'undertone':return {t1:h,t2:s,t3:a,t4:'Ausgangslage',t5:p,t6:'Lösung',t7:l};
    case 'ashlar':return {t1:x,t2:y,t3:z,t4:d.topic_title,t5:s,t6:a,t7:'Entwurf',t8:'01',t9:'Ausgangslage',t10:p,t11:b[0]||'Vorteile offen',t12:b[1]||'Weitere Vorteile offen',t13:'Leistungen prüfen'};
    case 'sillage':return {t1:d.topic_title+' · '+h,t2:letters[0]||'\u200b',t3:letters[1]||'\u200b',t4:letters[2]||'\u200b',t5:letters[3]||'\u200b',t6:letters[4]||'\u200b',t7:letters[5]||'\u200b',t8:letters[6]||'\u200b',t9:h,t10:s,t11:'Beispielmotiv – eigene Medien offen'};
    case 'onda':return {t1:h+' · '+s,t2:shortBrand(d)};
    case 'fellgate':return {t1:x,t2:y,t3:z,t4:s,t5:p,t6:l};
    case 'hwaro':return {t1:'Entwurf',t2:h+' · '+s,t3:l,t4:'Projektbriefing',t5:'Aussagen und Medien prüfen',t6:a};
    case 'glaze':return {t1:h,t2:s};
    case 'pipit':return {t1:h,t2:s,t3:a};
    case 'footnote':return {t1:h+' · '+s,t2:a,t3:'Ausgangslage',t4:p,t5:'Lösung',t6:l,t7:'Vorteile',t8:b.join(' · ')||'Noch offen'};
    case 'merge':{
      const out={t1:h,t2:s,t3:a};
      for(let k=0;k<5;k++){const n=4+k*4;out['t'+n]=String(k+1).padStart(2,'0');out['t'+(n+1)]='Schritt '+(k+1);out['t'+(n+2)]=steps[k]||'Noch offen';out['t'+(n+3)]='Dauer offen'}
      return out;
    }
    case 'two-buckets':return {t1:i,t2:j,t3:s};
    default:throw Error('Kein kuratiertes Hero-Mapping');
  }
}
function frameText(slot,d,base) {
  const copy=slot.demo;
  if(copy==='8B')return '8B';
  if(slot.slot.startsWith('a'))return 'Beispielbild – eigenes Motiv offen';
  if(copy.includes('©')||/design:/i.test(copy))return 'Entwurf · Design:';
  if(/back to|skip to/i.test(copy))return /skip/i.test(copy)?'Zum Inhalt':'Nach oben';
  if(/close|schließen/i.test(copy))return 'Schließen';
  if(/menu|index/i.test(copy))return 'Menü';
  if(/question|faq|good to know/i.test(copy))return 'Fragen';
  if(/book|contact|visit|talk|start a project/i.test(copy))return d.cta;
  if(/^[\p{L}]$/u.test(copy)&&base==='sillage'){const n=parseInt(slot.slot.slice(1),10)-2;return [...shortBrand(d)][n]||'\u200b'}
  if(/privacy|cookie|complaint|terms|registered|law society|license|legal|allergens/i.test(copy))return 'Angaben vor Freigabe prüfen';
  if(/practice|care|clinic|navigation|on this page|explore|chapters/i.test(copy))return 'Übersicht';
  if(/follow|elsewhere|social/i.test(copy))return 'Kontaktdaten offen';
  if(/^(Footnote|speech|nail studio|Glaze nail studio)$/i.test(copy))return d.topic_title;
  return '—';
}
export function mixedBrief(input,registry,templates,preferred='auto'){
  const d=validateDraft(input),match=matchDesign(d,registry,preferred);
  const common=projectBrief(d,registry,templates);
  if(match.id==='murmur')return common;
  const t=registry.templates.find(v=>v.id===match.id),hero=t.sections.find(s=>s.role==='hook'&&s.anchor);
  if(!hero)throw Error('Vorlage ohne Hero');
  const key=t.id+'#'+hero.anchor;
  const brief={...common,base:t.id,business:{name:d.topic_title,niche:t.niche},
    sections:[key,'murmur#sources','onda#method','murmur#faq','murmur#contact'],texts:{}};
  const {report}=render(brief,registry,templates);
  for(const slot of report.questionnaire.texts){
    (brief.texts[slot.section]??={})[slot.slot]=frameText(slot,d,t.id);
  }
  const assign=(section,values)=>{const target=brief.texts[section]||{};for(const [k,v] of Object.entries(values))if(Object.hasOwn(target,k))target[k]=v;};
  assign(key,heroSlots(t.id,d));
  for(const s of ['murmur#sources','murmur#faq','murmur#contact'])assign(s,common.texts[s]);
  const steps=d.how_it_works;
  assign('onda#method',{t1:'So funktioniert es',t2:d.solution||'Lösung noch offen',t3:'Schritt 1',t4:steps[0]||'Noch offen',t5:'Schritt 2',t6:steps[1]||'Noch offen',t7:'Schritt 3',t8:steps[2]||'Noch offen',t9:'Weitere Schritte',t10:steps.slice(3).join(' · ')||'Noch offen'});
  return brief;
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
