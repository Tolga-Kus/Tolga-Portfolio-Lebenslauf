// Production brief only. No provider invocation, credentials, cost or execution authority.
const specs=Object.freeze({
 fashion:{count:5,ratio:'3:4',direction:'Minimalist luxury editorial, warm neutral seamless studio, diffuse daylight, consistent camera and garment scale.',slots:['hero-look','look-02','look-03','look-04','look-05']},
 automotive:{count:4,ratio:'16:10',direction:'Cinematic dark automotive studio, consistent vehicle, neutral background, precise reflections and matching light across every angle.',slots:['front','side','rear','interior']},
 architecture:{count:3,ratio:'16:9',direction:'Original fictional architectural concept, cinematic blue-hour city lighting, cohesive building silhouette and material palette.',slots:['panorama','tower','district']}
});
const clean=(s,max)=>{if(typeof s!=='string'||!s.trim()||s.length>max||/[\x00-\x1f\x7f<>]/.test(s))throw Error('Briefing prüfen');return s.trim()};
export function createMediaPlan(brief){
 if(!brief||typeof brief!=='object'||Array.isArray(brief)||Object.keys(brief).length!==3||!['studio','subject','style'].every(k=>Object.hasOwn(brief,k))||!Object.hasOwn(specs,brief.studio))throw Error('Studio unbekannt');
 const subject=clean(brief.subject,200),style=clean(brief.style,240),spec=specs[brief.studio];
 return {version:1,kind:'premium_media_job_draft',studio:brief.studio,subject,style,capability:'image.job_draft.generate',status:'DRAFT_ONLY',executionAuthorized:false,provider:null,
  assets:spec.slots.map((slot,i)=>({slot,index:i+1,aspectRatio:spec.ratio,prompt:[spec.direction,'Subject brief: '+subject,'Art direction: '+style,'View or collection slot: '+slot,'No logos, watermarks or text overlays. Do not copy third-party references. Use original fictional visuals unless verified product references are supplied.'].join(' '),status:'not_generated'})),
  review:{consistency:'pending',rights:'pending',visualQuality:'pending',productAccuracy:'pending'},notice:'Nur Medienauftragsentwurf. Keine Bilder erzeugt. Kosten, Anbieter und Rechte vor Ausführung prüfen.'};
}
export function exportMediaPlan(brief){return JSON.stringify(createMediaPlan(brief),null,2)}

// Import only a reproducible draft; client claims of generation/approval carry no authority.
function canonical(v){if(Array.isArray(v))return v.map(canonical);if(v&&typeof v==='object')return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])]));return v}
export function importMediaPlan(raw,studio){
 if(typeof raw!=='string'||raw.length>24000)throw Error('Auftragsdatei ungültig');
 const p=JSON.parse(raw);
 if(!p||p.studio!==studio)throw Error('Studio stimmt nicht');
 const expected=createMediaPlan({studio:p.studio,subject:p.subject,style:p.style});
 if(JSON.stringify(canonical(p))!==JSON.stringify(canonical(expected)))throw Error('Auftrag verändert');
 return expected;
}
export function matchMediaFiles(plan,files){
 const expected=importMediaPlan(JSON.stringify(plan),plan?.studio);
 if(!Array.isArray(files)||files.length!==expected.assets.length)throw Error('Alle Bildslots genau einmal bereitstellen');
 const map=new Map();
 for(const f of files){
  if(!f||typeof f.name!=='string'||!Number.isInteger(f.size)||f.size<12||f.size>2*1024*1024)throw Error('Datei ungültig');
  const m=/^([a-z0-9-]+)\.(png|jpe?g|webp)$/i.exec(f.name);
  const type=m&&({png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp'})[m[2].toLowerCase()];
  if(!m||f.type!==type||map.has(m[1].toLowerCase()))throw Error('Dateiname oder Typ ungültig');
  map.set(m[1].toLowerCase(),f);
 }
 return expected.assets.map(a=>{const f=map.get(a.slot);if(!f)throw Error('Bildslot fehlt: '+a.slot);return f});
}
