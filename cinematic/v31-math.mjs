export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const smooth=(x)=>{x=clamp(x);return x*x*(3-2*x)};
export const damp=(a,b,dt,speed=6)=>a+(b-a)*(1-Math.exp(-Math.max(0,dt)*speed));
export function chapterAt(scroll,centers){if(scroll<=centers[0])return 0;for(let i=1;i<centers.length;i++)if(scroll<centers[i])return i-1+clamp((scroll-centers[i-1])/(centers[i]-centers[i-1]));return centers.length-1}
export function randomSeed(seed=81){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
export function terrainHeight(x,z){const ridge=Math.pow(Math.min(1,Math.abs(x)/45),1.6);return -1.3+ridge*(10+5*Math.sin(z*.09+x*.15)+3*Math.sin(z*.23-x*.12))+Math.sin(x*.31+z*.18)*.32+Math.cos(x*.17-z*.3)*.25+Math.sin(x*1.1+z*.7)*.07}
