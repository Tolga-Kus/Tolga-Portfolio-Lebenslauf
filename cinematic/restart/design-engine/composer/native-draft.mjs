// #745: complete native layout preview, not a publishable customer website.
// The existing content composer remains available for full draft review and the offer workflow.
import { validateDraft } from './draft-contract.mjs';
import { matchDesign } from './jarvis-design-selection.mjs';
import { reviewNative } from './native-review.mjs';
import { nativeDraftSlots } from './native-draft-slots.mjs';
import { projectNativeMedia } from './native-media.mjs';
import { createNativeCustomerBrief, projectNativeCustomerBrief } from './native-customer-brief.mjs';
import { projectNativeBody } from './native-body-project.mjs';

const NOTICE = 'Gestaltungsvorschau – keine Buchung oder Anfrage möglich.';
// Keep the existing animated line elements. Distribute words instead of introducing new tags.
function line(value, index, count) {
  const words=value.trim().split(/\s+/);
  const from=Math.floor((index-1)*words.length/count);
  const to=Math.floor(index*words.length/count);
  return words.slice(from,to).join(' ');
}
function valueOf(d, field) {
  if(field==='headline')return d.hero.headline;
  if(field==='subheadline')return d.hero.subheadline;
  if(field==='combined')return d.hero.headline+' — '+d.hero.subheadline;
  if(field==='cta')return d.cta;
  if(field==='notice')return NOTICE;
  const parts=/^([hc])([1-3])\/([23])$/.exec(field);
  if(!parts)throw Error('Unbekannter Text-Slot');
  return line(parts[1]==='h'?d.hero.headline:d.cta,Number(parts[2]),Number(parts[3]));
}
export function nativeDraftPreview(input, registry, source, preferred='auto', assetBase='/design-engine/', brief=null,media=[]) {
  const d=validateDraft(input);
  const match=matchDesign(d,registry,preferred);
  const template=registry.templates.find(t=>t.id===match.id);
  const bindings=nativeDraftSlots[match.id];
  if(!bindings||typeof source!=='string')throw Error('Originalvorlage fehlt');
  const customerCopy=Object.fromEntries(Object.entries(bindings).map(([anchor,slots])=>[
    anchor,Object.fromEntries(Object.entries(slots).map(([n,[expected,field]])=>[n,[expected,valueOf(d,field)]]))
  ]));
  const body=projectNativeBody(match.id,d);
  for(const [anchor,slots] of Object.entries(body.copy)){
    for(const index of Object.keys(slots))if(Object.hasOwn(customerCopy[anchor]??{},index))throw Error('Conflicting native slot: '+anchor+'#'+index);
    customerCopy[anchor]={...customerCopy[anchor],...slots};
  }
  const baseline=createNativeCustomerBrief(match.id,source,registry,customerCopy);
  const briefing=brief===null?null:projectNativeCustomerBrief(brief,baseline);
  for(const [anchor,slots] of Object.entries(briefing?.bindings??{}))customerCopy[anchor]={...customerCopy[anchor],...slots};
  const photos=projectNativeMedia(media,baseline);
  const result=reviewNative(match.id,source,{assetBase,customerCopy,mediaBindings:photos.bindings});
  // The sandbox still disables forms and navigation; CSP also prevents network side effects.
  const csp='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src https://maschine-os-portfolio-preview.onrender.com data:; font-src https://maschine-os-portfolio-preview.onrender.com data:; connect-src \'none\'; form-action \'none\'; base-uri \'none\'; object-src \'none\'">';
  return {html:result.html.replace('<head>','<head>'+csp),customerCopy,baseline,report:{
    mode:'native-preview',base:match.id,sections:template.sections,
    questionnaire:{facts:template.facts},publishable:false,
    sampleContentRemaining:true,bodyContent:body.report,briefApplied:briefing?.applied??0,mediaApplied:photos.applied,
  }};
}
