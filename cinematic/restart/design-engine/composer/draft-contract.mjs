// Bounded, content-only Jarvis draft contract shared by preview, composer and offers.
const LIMIT = 30000;
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const keys = (v, allowed) => object(v) && Object.keys(v).every(k => allowed.includes(k));
const text = (v,max) => typeof v === 'string' && v.trim() && v.length <= max && !/[<>]/.test(v);
const optional = (v,max) => v == null || text(v,max);
const list = (v,n,max) => Array.isArray(v) && v.length <= n && v.every(x => text(x,max));
export function validateDraft(d) {
  if (!keys(d,['topic_title','hero','problem','solution','benefits','how_it_works','faq','cta']) ||
      !text(d.topic_title,175) || !keys(d.hero,['headline','subheadline']) ||
      !text(d.hero.headline,90) || !text(d.hero.subheadline,220) ||
      !optional(d.problem,700) || !optional(d.solution,900) ||
      !list(d.benefits,6,180) || !list(d.how_it_works,5,180) ||
      !Array.isArray(d.faq) || d.faq.length>8 ||
      !d.faq.every(q=>keys(q,['question','answer']) && text(q.question,150) && text(q.answer,600)) ||
      !text(d.cta,40) || JSON.stringify(d).length>LIMIT) throw Error('Ungültiger Jarvis-Entwurf');
  return d;
}
