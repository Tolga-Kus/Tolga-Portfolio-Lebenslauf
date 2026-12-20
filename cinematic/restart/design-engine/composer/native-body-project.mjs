// Body content projection: fit only whole text values into curated existing prose slots.
// Omitted or oversized values stay visible in the separate full-content view.
import { bodySlots } from './native-draft-body-slots.mjs';

const capacity = expected => Math.min(650, Math.max(160, Math.ceil(expected.length * 1.4)));
const listEntries=(values,key)=>values.map((text,i)=>({key:key+'.'+i,text}));
function valuesFor(d,field){
  if(field==='problem'||field==='solution')return d[field]?[{key:field,text:d[field]}]:[];
  if(field==='benefits')return listEntries(d.benefits,'benefits');
  if(field==='steps')return listEntries(d.how_it_works,'how_it_works');
  if(field==='solutionBenefits')return [...valuesFor(d,'solution'),...valuesFor(d,'benefits')];
  const item=/^(benefit|step)([1-6])$/.exec(field);
  if(item){
    const key=item[1]==='benefit'?'benefits':'how_it_works',i=Number(item[2])-1;
    return d[key][i]?[{key:key+'.'+i,text:d[key][i]}]:[];
  }
  const m=/^([qa])([1-8])$/.exec(field);
  if(!m)throw Error('Unknown body binding '+field);
  const i=Number(m[2])-1, part=m[1]==='q'?'question':'answer';
  return d.faq[i]?[{key:'faq.'+i+'.'+part,text:d.faq[i][part]}]:[];
}
function fitted(values,limit){
  const accepted=[];
  for(const entry of values){
    if([...accepted,entry].map(e=>e.text).join(' · ').length>limit)break;
    accepted.push(entry);
  }
  return accepted;
}

export function projectNativeBody(id,d){
  const bindings=bodySlots[id];
  if(!bindings)throw Error('Body mapping missing: '+id);
  const copy={}, covered=new Set();
  const expected=[...valuesFor(d,'problem'),...valuesFor(d,'solution'),...valuesFor(d,'benefits'),...valuesFor(d,'steps'),
    ...d.faq.flatMap((f,i)=>[{key:'faq.'+i+'.question',text:f.question},{key:'faq.'+i+'.answer',text:f.answer}])];
  for(const [anchor,slots] of Object.entries(bindings)){
    for(const [index,[original,field]] of Object.entries(slots)){
      const values=valuesFor(d,field);
      // A question/answer pair is atomic. Never mix a customer question with a fictional answer.
      const faq=/^[qa]([1-8])$/.exec(field);
      if(faq){
        const pair=Object.values(slots).filter(([,f])=>f==='q'+faq[1]||f==='a'+faq[1]);
        if(pair.length!==2||pair.some(([o,f])=>{const v=valuesFor(d,f);return !v.length||v[0].text.length>capacity(o)}))continue;
      }
      const accepted=fitted(values,capacity(original));
      if(!accepted.length)continue;
      (copy[anchor]??={})[index]=[original,accepted.map(v=>v.text).join(' · ')];
      for(const v of accepted)covered.add(v.key);
    }
  }
  return {copy,report:{mapped:[...covered],unmapped:expected.filter(v=>!covered.has(v.key)).map(v=>v.key),total:expected.length}};
}
