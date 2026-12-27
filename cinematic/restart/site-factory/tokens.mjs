// Site factory design tokens: the machine-readable half of each branch DESIGN.md (single source for
// colours, type and motion). Generated sites may only use these colours; quality.mjs enforces it.
const freeze=o=>Object.freeze(Object.fromEntries(Object.entries(o).map(([k,v])=>[k,typeof v==='object'?freeze(v):v])));

export const BRANCHES=freeze({
 barber:{
  name:'Barber Studio',
  color:{bg:'#0f0d0b',surface:'#1b1814',text:'#f3ece2',muted:'#b9ad9c',accent:'#c9a35b',accentText:'#0f0d0b',line:'#3a332b'},
  font:{display:"'Iowan Old Style','Palatino Linotype',Palatino,Georgia,serif",body:"'Avenir Next','Segoe UI',Helvetica,Arial,sans-serif"},
  scale:{hero:'clamp(2.6rem,1.2rem + 6vw,6rem)',h2:'clamp(1.8rem,1.2rem + 2.4vw,3rem)',body:'clamp(1rem,.95rem + .25vw,1.125rem)'},
  radius:'2px',
  motion:{duration:'900ms',ease:'cubic-bezier(.16,1,.3,1)'},
 },
 praxis:{
  name:'Praxis / Studio',
  color:{bg:'#f6f8f7',surface:'#ffffff',text:'#13241f',muted:'#4d5f59',accent:'#1f6f5c',accentText:'#ffffff',line:'#d5e0dc'},
  font:{display:"'Avenir Next','Segoe UI',Helvetica,Arial,sans-serif",body:"'Avenir Next','Segoe UI',Helvetica,Arial,sans-serif"},
  scale:{hero:'clamp(2.3rem,1.3rem + 4.6vw,4.8rem)',h2:'clamp(1.6rem,1.2rem + 1.8vw,2.6rem)',body:'clamp(1rem,.96rem + .2vw,1.125rem)'},
  radius:'14px',
  motion:{duration:'700ms',ease:'cubic-bezier(.2,.8,.2,1)'},
 },
 handwerk:{
  name:'Handwerk',
  color:{bg:'#f2efe8',surface:'#fffdf8',text:'#1d1a16',muted:'#5b544a',accent:'#c2410c',accentText:'#ffffff',line:'#d9d1c3'},
  font:{display:"'Arial Black','Helvetica Neue',Arial,sans-serif",body:"'Helvetica Neue',Helvetica,Arial,sans-serif"},
  scale:{hero:'clamp(2.5rem,1.1rem + 6vw,6.2rem)',h2:'clamp(1.7rem,1.2rem + 2.2vw,2.9rem)',body:'clamp(1rem,.95rem + .25vw,1.125rem)'},
  radius:'0px',
  motion:{duration:'600ms',ease:'cubic-bezier(.3,.7,.2,1)'},
 },
});

export function branch(id){
 if(typeof id!=='string'||!Object.hasOwn(BRANCHES,id))throw Error('Unbekannte Branche.');
 return BRANCHES[id];
}

// WCAG 2.2 relative luminance / contrast ratio for #rrggbb colours.
function luminance(hex){
 if(!/^#[0-9a-f]{6}$/i.test(hex))throw Error('Farbe muss #rrggbb sein.');
 const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
 return .2126*r+.7152*g+.0722*b;
}
export function contrast(a,b){
 const [x,y]=[luminance(a),luminance(b)].sort((p,q)=>q-p);
 return (x+.05)/(y+.05);
}

// Text pairs every branch must pass at WCAG AA (normal text 4.5:1).
export const TEXT_PAIRS=Object.freeze([['text','bg'],['text','surface'],['muted','bg'],['muted','surface'],['accentText','accent']]);
export function contrastReport(id){
 const c=branch(id).color;
 return TEXT_PAIRS.map(([fg,bg])=>({fg,bg,ratio:Math.round(contrast(c[fg],c[bg])*100)/100}));
}
