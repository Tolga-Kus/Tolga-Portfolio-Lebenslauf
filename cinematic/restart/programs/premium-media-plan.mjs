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
