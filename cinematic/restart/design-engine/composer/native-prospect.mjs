// Full native prospect concept — start from the existing owner-reviewed entire template, never compose sections.
// The only supported input is a clearly fictional sample identity. Real customer facts need a separately reviewed mapping.
import { reviewNative } from './native-review.mjs';
import { sectionMarkup, textNodes, decode, esc } from './template.mjs';

export const NATIVE_PROSPECT_SLOTS = Object.freeze({
  "undertone": {
    "anchor": "opening",
    "slot": 2,
    "expected": "Every head carries an undertone — warm, cool, or somewhere loud in between. Before we mix a single gram we sit you at the window and read it in daylight: roots, ends, skin, the box dye from 2019. Then we choose a colour that belongs to you rather than to this season.",
    "reviewed": "Great colour starts with a conversation about your natural tone, previous treatments and the look you want. Explore warm and cool shades in this fictional salon concept."
  },
  "ashlar": {
    "anchor": "opening",
    "slot": 5,
    "expected": "Kitchens, baths, lofts and rear extensions across Brooklyn since 2009. We measure first, price it once and build in the order a house is built.",
    "reviewed": "Plan renovations around the needs of the home: layout, scope, materials, budget and a clear sequence of work. This is a fictional building-company concept."
  },
  "sillage": {
    "anchor": "manifesto",
    "slot": 5,
    "expected": "Sillage is a creative agency and a production house under one roof.",
    "reviewed": "An illustrative agency concept bringing creative strategy and production together."
  },
  "onda": {
    "anchor": "hero",
    "slot": 1,
    "expected": "We're Onda, an independent brand, product and AI studio. We make things people come back to, and we'd love to hear what you're making.",
    "reviewed": "Onda is an illustrative studio concept for brand, product and applied AI design. Explore how thoughtful digital experiences can meet real needs."
  },
  "murmur": {
    "anchor": "noise",
    "slot": 2,
    "expected": "Dashboards hand you everything at once. murmur reads it all for you, sets the noise aside and keeps only what should change your week.",
    "reviewed": "An illustrative shop-assistant concept: bring sales, stock and feedback together to make the next decision easier to understand."
  },
  "fellgate": {
    "anchor": "opening",
    "slot": 6,
    "expected": "Fellgate is a commercial law firm of seventy lawyers in Edinburgh, London and Dublin, built to keep growing companies on firm ground when the stakes rise.",
    "reviewed": "This fictional law-firm concept illustrates how commercial practice areas, fees and contact information can be presented."
  },
  "hwaro": {
    "anchor": "opening",
    "slot": 2,
    "expected": "We are a charcoal house in Ancoats: one grill sunk into every table, cuts aged behind the counter, and nobody rushing you off the coals.",
    "reviewed": "Discover a Korean barbecue concept built around shared dishes, charcoal-grill dining and welcoming spaces."
  },
  "glaze": {
    "anchor": "opening",
    "slot": 2,
    "expected": "A coat of polish sits on top of the nail. A layer of gel becomes part of it: brushed thin, cured for sixty seconds, then the next. Six to nine of them make a set that stays glassy for three weeks and comes off without taking the nail with it.",
    "reviewed": "Explore gel manicure finishes, from translucent colour to bold details. The right service depends on nail condition, preferred shape and professional assessment. This is a fictional studio concept."
  },
  "pipit": {
    "anchor": "opening",
    "slot": 2,
    "expected": "Most children we meet are simply on their own timetable. Some need more help. Either way, after one visit you'll know where you stand and what to do next.",
    "reviewed": "This fictional speech-therapy practice concept explains how families could explore services, ask questions and understand the first appointment. Individual assessment and treatment require a qualified professional."
  },
  "footnote": {
    "anchor": "opening",
    "slot": 1,
    "expected": "Since 2011, three podiatrists in Nottingham have looked after more than 11,000 pairs of feet: toddlers’ first shoes, marathon training blocks, ninety-year-old gardeners and everyone in between.",
    "reviewed": "A clear introduction to podiatry services, assessment and appointments. This is a fictional practice concept, not a medical provider."
  },
  "merge": {
    "anchor": "opening",
    "slot": 2,
    "expected": "Every learner moves through the same five stages. How long each one takes is up to you; the hours below are what our learners usually need.",
    "reviewed": "An illustrative five-stage training plan. Duration and progression depend on the learner, qualified instructor and applicable requirements."
  },
  "two-buckets": {
    "anchor": "wash",
    "slot": 3,
    "expected": "One bucket holds the shampoo, the other clean water over a grit guard. The mitt goes back into the rinse after every panel, so grit from your sills never gets dragged across your bonnet. No brushes, no tunnel, no rush: about forty minutes a car.",
    "reviewed": "A two-bucket method separates shampoo from rinse water to help manage grit during contact washing. Explore this fictional vehicle-care concept and its illustrative service packages."
  }
});
export const NATIVE_PROSPECT_NOTICE = 'Independent fictional prototype. Original template imagery is illustrative stock; people, places, prices, testimonials and availability are examples, not business facts. No real enquiry or booking.';
// Exact editorial deltas for the sample salon; these values are not prices or staff facts.
const SALON_SLOT_EDITS={
  "nav": {
    "4": [
      "Late",
      "Evening"
    ],
    "5": [
      "Chairs",
      "Specialisms"
    ],
    "8": [
      "Book a chair",
      "Try consultation"
    ],
    "12": [
      "Late",
      "Evening"
    ],
    "13": [
      "Chairs",
      "Specialisms"
    ],
    "15": [
      "Book",
      "Try demo"
    ]
  },
  "opening": {
    "3": [
      "Book a chair",
      "Try consultation"
    ]
  },
  "shades": {
    "6": [
      "From £165",
      "On enquiry"
    ],
    "10": [
      "From £150",
      "On enquiry"
    ],
    "14": [
      "From £170",
      "On enquiry"
    ],
    "18": [
      "From £185",
      "On enquiry"
    ],
    "22": [
      "From £195",
      "On enquiry"
    ],
    "26": [
      "From £210",
      "On enquiry"
    ]
  },
  "cut": {
    "5": [
      "£68",
      "On enquiry"
    ],
    "8": [
      "£72",
      "On enquiry"
    ],
    "11": [
      "£42",
      "On enquiry"
    ],
    "14": [
      "£18",
      "On enquiry"
    ]
  },
  "consult": {
    "5": [
      "Roots, ends and skin by the window, never under salon bulbs.",
      "Discuss colour under suitable lighting."
    ],
    "14": [
      "6.4 copper",
      "Sample only"
    ]
  },
  "late": {
    "1": [
      "Late",
      "Hours"
    ],
    "4": [
      "Book a late chair",
      "Try consultation"
    ]
  },
  "chairs": {
    "1": [
      "Meet the stylists",
      "Styles"
    ],
    "2": [
      "Four illustrative stylist profiles show how different specialisms can be presented.",
      "Stock portraits show example roles, not actual staff."
    ],
    "3": [
      "Ama",
      "Colour"
    ],
    "6": [
      "Book with Ama",
      "Explore colour"
    ],
    "8": [
      "Jess",
      "Cut"
    ],
    "11": [
      "Book with Jess",
      "Explore cuts"
    ],
    "13": [
      "Theo",
      "Vivid"
    ],
    "16": [
      "Book with Theo",
      "Explore colour"
    ],
    "18": [
      "Dez",
      "Short"
    ],
    "21": [
      "Book with Dez",
      "Explore short cuts"
    ],
    "22": [
      "Late chairs",
      "Short styles"
    ]
  },
  "transform": {
    "10": [
      "From £320 · £60 deposit",
      "Price and timing on enquiry"
    ]
  },
  "prices": {
    "2": [
      "Illustrative salon price list. Actual inclusions, supplements and the final total must be agreed before treatment.",
      "Service menu only; no confirmed prices, deposits or availability."
    ],
    "5": [
      "£85",
      "On enquiry"
    ],
    "7": [
      "£68",
      "On enquiry"
    ],
    "9": [
      "£72",
      "On enquiry"
    ],
    "11": [
      "£42",
      "On enquiry"
    ],
    "13": [
      "£18",
      "On enquiry"
    ],
    "16": [
      "£75",
      "On enquiry"
    ],
    "18": [
      "£95",
      "On enquiry"
    ],
    "20": [
      "from £150",
      "On enquiry"
    ],
    "22": [
      "£45",
      "On enquiry"
    ],
    "27": [
      "£120",
      "On enquiry"
    ],
    "29": [
      "£160",
      "On enquiry"
    ],
    "31": [
      "£180",
      "On enquiry"
    ],
    "33": [
      "£210",
      "On enquiry"
    ],
    "35": [
      "£35",
      "On enquiry"
    ]
  },
  "contact": {
    "1": [
      "Book a chair",
      "Try the consultation"
    ],
    "2": [
      "Preview only. The booking form demonstrates the design; no appointment is made and no personal data should be entered.",
      "Demo form only. Choose example options; no appointment is made or message sent. No personal data."
    ],
    "6": [
      "10am – 7pm",
      "To confirm"
    ],
    "8": [
      "10am – 11pm",
      "To confirm"
    ],
    "10": [
      "9am – 6pm",
      "To confirm"
    ],
    "12": [
      "9am – 5pm",
      "To confirm"
    ],
    "14": [
      "Closed",
      "To confirm"
    ]
  },
  "footer": {
    "4": [
      "Late Thursdays",
      "Evening options"
    ],
    "5": [
      "Chairs",
      "Example specialisms"
    ],
    "9": [
      "Book a chair",
      "Try consultation"
    ]
  }
};
const proofError = (id,anchor,slot) => Error(id+'#'+anchor+' slot '+slot+' source changed');
function exactSlot(html,id,anchor,slot,expected,replacement) {
  const section=sectionMarkup(html).get(anchor);
  if(!section) throw proofError(id,anchor,slot);
  let count=0, matched=false;
  const markup=textNodes(section.markup).map(node=>{
    if(!node.slot) return node.tag??node.text;
    if(++count!==slot) return node.text;
    if(decode(node.text)!==expected) throw proofError(id,anchor,slot);
    matched=true;
    const [,lead,trail]=/^(\s*)[\s\S]*?(\s*)$/.exec(node.text);
    return lead+esc(replacement)+trail;
  }).join('');
  if(!matched) throw proofError(id,anchor,slot);
  return html.replace(section.markup,()=>markup);
}
// Inventory of every original text position and potentially customer-facing attribute, including
// locked form/placeholder elements. This is the contract to review before any real company mode.
export function describeNativeProspectCoverage(id,source) {
  if(!Object.hasOwn(NATIVE_PROSPECT_SLOTS,id)) throw Error('Unsupported native template');
  const sections=Object.fromEntries([...sectionMarkup(source)].map(([anchor,section])=>[anchor,{
    text:textNodes(section.markup).filter(n=>typeof n.text==='string'&&n.text.trim()).map(n=>decode(n.text)),
    attributes:[...section.markup.matchAll(/\s(alt|aria-[\w-]+|placeholder|data-8b-placeholder|data-sent|data-missing|action|method|href|src|srcset|title|autocomplete|name|type|value)="([^"]*)"/g)].map(m=>({name:m[1],expected:m[2]}))
  }]));
  return {template:id,sections};
}
// Exact cardinality, positions and expected originals. Missing/extra slots cannot be silently ignored.
// This validates completeness only, not semantic provenance; no real-company public renderer is enabled.
export function validateNativeProspectCoverage(id,source,review) {
  const expected=describeNativeProspectCoverage(id,source);
  if(!review||review.template!==id||Object.keys(review).sort().join()!=='sections,template'
    ||!review.sections||Object.keys(review.sections).sort().join()!==Object.keys(expected.sections).sort().join())
    throw Error('Incomplete native section coverage');
  for(const [anchor,section] of Object.entries(expected.sections)){
    const actual=review.sections[anchor];
    if(!actual||Object.keys(actual).sort().join()!=='attributes,text'
      ||!Array.isArray(actual.text)||actual.text.length!==section.text.length
      ||!Array.isArray(actual.attributes)||actual.attributes.length!==section.attributes.length)
      throw Error('Incomplete native slot coverage: '+anchor);
    for(const [i,text] of section.text.entries()){
      const slot=actual.text[i];
      if(!slot||Object.keys(slot).sort().join()!=='expected,replacement'||slot.expected!==text||typeof slot.replacement!=='string'||!slot.replacement.trim())
        throw Error('Native source/coverage mismatch: '+anchor+' text '+i);
    }
    for(const [i,attr] of section.attributes.entries()){
      const slot=actual.attributes[i];
      if(!slot||Object.keys(slot).sort().join()!=='expected,name,replacement'||slot.name!==attr.name||slot.expected!==attr.expected||typeof slot.replacement!=='string')
        throw Error('Native source/coverage mismatch: '+anchor+' attribute '+i);
    }
  }
  return true;
}
export function renderNativeProspect(id,source,brief) {
  if(!Object.hasOwn(NATIVE_PROSPECT_SLOTS,id)) throw Error('Unsupported native template');
  if(!brief || Object.getPrototypeOf(brief)!==Object.prototype || Object.keys(brief).length!==1
    || !Object.hasOwn(brief,'sampleName') || typeof brief.sampleName!=='string'
    || !/^Muster [\p{L}\p{N}][\p{L}\p{N} .-]{1,28}$/u.test(brief.sampleName))
    throw Error('Only a clearly fictional Muster sampleName is accepted; no real customer data or claims');
  const name=brief.sampleName;
  const {anchor,slot,expected,reviewed}=NATIVE_PROSPECT_SLOTS[id];
  const nativeSection=sectionMarkup(source).get(anchor);
  if(!nativeSection||decode(textNodes(nativeSection.markup).filter(n=>n.slot)[slot-1]?.text??'')!==expected)
    throw proofError(id,anchor,slot);
  const base=reviewNative(id,source);
  let html=exactSlot(base.html,id,anchor,slot,reviewed,name+' · '+NATIVE_PROSPECT_NOTICE+' '+reviewed);
  // A short existing wordmark is safe for the example salon without changing its layout or animation.
  // Other templates retain original graphic/split wordmarks as source design marks, never imply a corporate identity.
  if(id==='undertone') {
    for(const [a,n] of [['nav',7],['nav',9],['footer',11]]) {
      const expectedMark='Undertone';
      const original=sectionMarkup(source).get(a);
      if(!original||decode(textNodes(original.markup).filter(n=>n.slot)[n-1]?.text??'')!==expectedMark) throw proofError(id,a,n);
      html=exactSlot(html,id,a,n,expectedMark,name==='Muster Studio Nord'?'Studio N.':name.slice(7).split(' ')[0].slice(0,8));
    }
  }
  if(id==='undertone') {
    for(const [a,edits] of Object.entries(SALON_SLOT_EDITS))
      for(const [n,[before,after]] of Object.entries(edits)) html=exactSlot(html,id,a,Number(n),before,after);
    for(const [before,after] of [
      ['Ama, smiling, with a full head of copper curls and a denim jacket','Illustrative stock portrait of a person with copper curls'],
      ['Jess, with blonde hair and tattooed arms, holding open scissors across her face','Illustrative stock portrait holding scissors'],
      ['Theo, with pink-dyed hair and a striped open shirt, against a green wall','Illustrative stock portrait with pink-dyed hair'],
      ['Dez, in a black cap, holding clippers up to the camera','Illustrative stock portrait holding clippers'],
      ['The studio: white walls, an arched doorway and shelves of colour behind the front desk','Illustrative stock salon interior']
    ]) {
      const expected='alt="'+before+'"';
      if(html.split(expected).length!==2) throw Error('Salon stock alt source changed');
      html=html.replace(expected,'alt="'+after+'"');
    }
    const form=/<form data-8b-placeholder="form"[\s\S]*?<\/form>/.exec(html)?.[0];
    if(!form) throw Error('Salon form source missing');
    const replacements=[
      ['Your name','Test name'],['Phone or email','Test contact'],
      ['name="name" type="text" autocomplete="name" required','name="name" type="text" autocomplete="off" value="Musterperson" readonly required'],
      ['name="contact" type="text" autocomplete="email" required','name="contact" type="text" autocomplete="off" value="test@example.invalid" readonly required'],
      ['Anything we should know','Test note (no personal data)'],
      ['name="note" rows="4"','name="note" rows="4" readonly'],
      ['Request a chair','Run local test'],['Thursday late','Example evening'],
      ['No message was sent','No message was sent']
    ];
    let edited=form;
    for(const [before,after] of replacements.slice(0,-1)){
      if(edited.split(before).length!==2) throw Error('Salon form source changed: '+before);
      edited=edited.replace(before,after);
    }
    html=html.replace(form,()=>edited);
  }
  const title=name+' · Independent fictional prototype';
  html=html.replace('<title>'+esc(id+' · Fictional website concept')+'</title>','<title>'+esc(title)+'</title>')
    .replace(/(<meta property="og:title" content=")[^"]*"/g,(_,p)=>p+esc(title)+'"')
    .replace('<meta name="robots" content="noindex, nofollow">','<meta name="robots" content="noindex, nofollow, noarchive">\n<meta name="referrer" content="no-referrer">');
  html=html.replace(/(<meta property="og:image" content=")[^"]*"/g,(_,p)=>p+'data:,"')
    .replace("form-action 'none'; connect-src 'none'; base-uri 'none'","default-src 'none'; script-src 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; media-src 'self'; form-action 'none'; connect-src 'none'; base-uri 'none'; object-src 'none'");
  // Preview form actions remain disabled by existing CSP, capture-submit guard and reviewed note.
  return {html,reviewed:base.reviewed,changed:base.changed+1+(id==='undertone'?3+Object.values(SALON_SLOT_EDITS).reduce((n,edits)=>n+Object.keys(edits).length,0):0)};
}
