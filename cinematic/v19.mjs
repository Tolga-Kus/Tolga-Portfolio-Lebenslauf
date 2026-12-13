
const root=document.querySelector('#mos-world');
if(root) {
const q=s=>root.querySelector(s),qa=s=>[...root.querySelectorAll(s)];
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const scenes=['INPUT','JARVIS','AGENTS','CONTROL','OUTPUT','BUSINESS VALUE'];
const sceneEl=q('.mos-world-scene'),stage=q('.mos-world-stage'),steps=qa('.mos-world-step'),canvas=q('.mos-world-canvas');
let paint3d=null,active=-1,queued=false,visible=false,progress=0;
function paint(){queued=false;const center=innerHeight*.53;let nearest=0,best=Infinity;const centers=steps.map(s=>{const r=s.getBoundingClientRect();return (r.top+r.bottom)/2;});centers.forEach((v,i)=>{const d=Math.abs(v-center);if(d<best){best=d;nearest=i;}});
const clamp=x=>Math.max(0,Math.min(1,x));let p=nearest;
for(let i=0;i<centers.length-1;i++){if(center>=centers[i]&&center<=centers[i+1]){p=i+clamp((center-centers[i])/(centers[i+1]-centers[i]));break;}}
progress=p;const n=nearest;
if(n!==active){active=n;q('#mos-hud-n').textContent=String(n+1).padStart(2,'0');q('#mos-hud-name').textContent=scenes[n];qa('.mos-world-nav a').forEach((a,i)=>{if(i===n)a.setAttribute('aria-current','step');else a.removeAttribute('aria-current');});}
stage.style.setProperty('--mos-p',p/5);if(paint3d&&visible&&!reduce.matches)paint3d(p);
}
function queue(){if(!queued){queued=true;requestAnimationFrame(paint);}}
addEventListener('scroll',queue,{passive:true});addEventListener('resize',queue,{passive:true});
const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible){start3d();queue();}},{rootMargin:'100px'});
observer.observe(stage);queue();
let started=false;
async function start3d(){if(started||reduce.matches||!matchMedia('(min-width:851px)').matches)return;started=true;
try{
const T=await import('./vendor/three.module.js');
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.35;
const scene=new T.Scene();scene.background=new T.Color(0x080b10);scene.fog=new T.FogExp2(0x080b10,.023);
const camera=new T.PerspectiveCamera(42,1,.1,240);
scene.add(new T.HemisphereLight(0xc9dfff,0x211c20,2.1));
const key=new T.DirectionalLight(0xe4f1ff,3.8);key.position.set(12,30,18);scene.add(key);
const fill=new T.DirectionalLight(0xff805a,2.8);fill.position.set(-15,8,-20);scene.add(fill);
const metal=new T.MeshStandardMaterial({color:0x48515b,metalness:.76,roughness:.28}),black=new T.MeshStandardMaterial({color:0x141d29,metalness:.55,roughness:.35}),paper=new T.MeshStandardMaterial({color:0xc9d6e5,metalness:.25,roughness:.5}),warm=new T.MeshBasicMaterial({color:0xff9a73}),cool=new T.MeshBasicMaterial({color:0x91ceff});
const box=(g,w,h,d,x,y,z,mat=metal)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);g.add(m);return m;};
const ring=(g,r,t,x,y,z,mat=warm)=>{const m=new T.Mesh(new T.TorusGeometry(r,t,8,64),mat);m.position.set(x,y,z);g.add(m);return m;};
const sphere=(g,r,x,y,z,mat=warm)=>{const m=new T.Mesh(new T.SphereGeometry(r,16,12),mat);m.position.set(x,y,z);g.add(m);return m;};
const line=(g,pts,color=0x5d859e)=>{const m=new T.Line(new T.BufferGeometry().setFromPoints(pts.map(p=>new T.Vector3(...p))),new T.LineBasicMaterial({color,transparent:true,opacity:.8}));g.add(m);return m;};
const stations=[],moving=[];
for(let i=0;i<6;i++){const g=new T.Group();g.position.set(i*27,0,0);scene.add(g);stations.push(g);box(g,20,.6,17,0,-.4,0,black);const grid=new T.GridHelper(19,19,0x647c91,0x283544);grid.position.y=-.07;g.add(grid);for(const x of [-9,9]){box(g,.12,.08,16,x,.03,0,warm);}for(const z of [-8,8])box(g,18,.08,.12,0,.03,z,warm);}
const g0=stations[0];for(let j=0;j<5;j++){const m=box(g0,3.3,.22,4.7,-5+j*2.35,1+j*.42,-1+j*.5,paper);m.rotation.y=.12*j;for(let k=0;k<4;k++)box(g0,1.6,.035,.08,-5+j*2.35,1.12+j*.42,-2+j*.5+k*.55,black);}box(g0,12,.4,3.1,0,.4,4,metal);for(let i=0;i<9;i++)box(g0,.26,.12,2.8,-5.4+i*1.3,.7,4,cool);
const g1=stations[1];const core=new T.Mesh(new T.IcosahedronGeometry(2.4,2),new T.MeshStandardMaterial({color:0x8c9fb4,metalness:.85,roughness:.2,flatShading:true}));core.position.y=4;g1.add(core);const coreWire=new T.Mesh(new T.IcosahedronGeometry(2.49,1),new T.MeshBasicMaterial({color:0xffb18c,wireframe:true,transparent:true,opacity:.5}));coreWire.position.y=4;g1.add(coreWire);moving.push(core,coreWire);for(let j=0;j<3;j++){const r=ring(g1,3.3+j*.9,.035,0,4,0,j===1?cool:warm);r.rotation.set(j*.8,.5+j*.7,.2);moving.push(r);}box(g1,6,.35,6,0,.45,0,metal);
const g2=stations[2];for(let j=0;j<5;j++){const a=j*Math.PI*2/5,x=Math.cos(a)*6,z=Math.sin(a)*5;box(g2,3.4,3.3,2.6,x,1.8,z,metal);for(let k=0;k<5;k++){box(g2,2.6,.2,.05,x,1+k*.45,z+1.33,k===2?warm:cool);}line(g2,[[0,.5,0],[x,.5,z],[x,2,z]]);sphere(g2,.17,x,3.7,z);}sphere(g2,1.25,0,2.8,0,warm);
const g3=stations[3];for(const x of [-3.1,3.1]){box(g3,1.1,6,.9,x,3,0,metal);box(g3,.14,5.5,.1,x,3,.51,warm);}box(g3,7.3,1,.9,0,6.1,0,metal);const gate=ring(g3,2.1,.09,0,3,0,cool);moving.push(gate);const shield=new T.Mesh(new T.OctahedronGeometry(1.3),metal);shield.position.set(0,3,0);g3.add(shield);moving.push(shield);
const g4=stations[4];for(let j=0;j<3;j++){const x=-5+j*5;box(g4,4.2,3,.25,x,2.8,-.4,metal);box(g4,3.85,2.65,.06,x,2.8,-.24,black);for(let k=0;k<4;k++)box(g4,2.8-k*.35,.12,.07,x-.1,3.65-k*.5,-.17,k===0?warm:cool);box(g4,.4,1.4,.4,x,.9,-.4,metal);box(g4,2.7,.2,1.6,x,.2,-.4,metal);}
const g5=stations[5];for(let j=0;j<8;j++){const h=1+j*.58;box(g5,1.5,h,2,-6.5+j*1.85,h/2,1,metal);box(g5,1.45,.08,1.96,-6.5+j*1.85,h+.06,1,j===7?warm:cool);}line(g5,[[-7,2,1],[0,4,1],[7,7,1]],0xff9978);
const rail=new T.Group();scene.add(rail);for(let j=0;j<5;j++)for(const z of [-2.4,2.4])box(rail,7.2,.06,.12,j*27+13.5,.02,z,cool);
const particles=new T.BufferGeometry(),pts=[];let seed=17;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};for(let j=0;j<950;j++)pts.push(rand()*162-12,rand()*20,rand()*38-19);particles.setAttribute('position',new T.Float32BufferAttribute(pts,3));scene.add(new T.Points(particles,new T.PointsMaterial({color:0xa7caff,size:.048,transparent:true,opacity:.58})));
const poses=stations.map((g,i)=>new T.Vector3(g.position.x+9+(i%2?2:-2),9+(i%3)*1.6,22));
const path=new T.CatmullRomCurve3(poses);const lookPath=new T.CatmullRomCurve3(stations.map(g=>new T.Vector3(g.position.x-5,2.4,0)));
paint3d=p=>{const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;if(renderer.domElement.width!==Math.floor(w*renderer.getPixelRatio())||renderer.domElement.height!==Math.floor(h*renderer.getPixelRatio())){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}const t=p/5;camera.position.copy(path.getPoint(t));camera.lookAt(lookPath.getPoint(t));moving.forEach((m,i)=>{m.rotation.y=.18*i+p*.85;});renderer.render(scene,camera);};
canvas.addEventListener('webglcontextlost',()=>{canvas.classList.remove('ready');paint3d=null;});paint3d(progress);canvas.classList.add('ready');
}catch(e){canvas.classList.remove('ready');paint3d=null;}
}
reduce.addEventListener?.('change',()=>{if(reduce.matches)canvas.classList.remove('ready');else if(paint3d){canvas.classList.add('ready');queue();}else start3d();});
const cases={
logistics:{title:'Lieferabweichung prüfen',request:'Bestellung: 120 Einheiten. Wareneingang: 112 Einheiten.',plan:'Soll- und Ist-Menge vergleichen; Abweichung dokumentieren.',work:'120 − 112 = 8 fehlende Einheiten. Prüfentwurf mit Bestellreferenz erstellt.',review:'8 Einheiten fehlen. Abweichungsmeldung zur internen Prüfung vormerken?',result:'Abweichung erkannt: −8 Einheiten',copy:'Muster-Prüfprotokoll: Soll 120 | Ist 112 | Differenz −8 | Status: zur Nachverfolgung.',benefit:'Nutzen: Abweichungen früh erkennen, Rückfragen strukturieren und Bestandskorrekturen vorbereiten. Individuelles WMS-/ERP-Projekt erforderlich.'},
mail:{title:'Kundenanfrage bearbeiten',request:'Beispiel: „Wann kann meine Bestellung geliefert werden?“',plan:'Anliegen klassifizieren und erforderliche Lieferinformationen bestimmen.',work:'Antwortentwurf vorbereitet; Lieferdatum ist nicht belegt und wird nicht erfunden.',review:'Entwurf zur menschlichen Prüfung freigeben?',result:'Antwortentwurf bereit',copy:'Vielen Dank für Ihre Anfrage. Wir prüfen den Lieferstatus und melden uns mit einem bestätigten Termin.',benefit:'Nutzen: weniger repetitive Schreibarbeit, konsistente Antworten und weniger unbelegte Aussagen.'},
sales:{title:'Kooperationsangebot vorbereiten',request:'Beispielkunde: mittelständische Logistikfirma, manuelle Lieferscheine.',plan:'Bedarf eingrenzen und einen passenden Pilotprozess definieren.',work:'Angebotsstruktur: Ist-Analyse, Pilot für Dokumentenerfassung, Abnahme anhand von Durchlaufzeit.',review:'Angebotsentwurf intern zur Weiterbearbeitung freigeben?',result:'Pilotangebot vorbereitet',copy:'Vorschlag: einen repräsentativen Dokumentenprozess analysieren, Pilot definieren und Zeitaufwand vor/nach der Umstellung messen.',benefit:'Nutzen: konkreter Einstieg mit klarer Leistung statt ungezielter Ansprache.'},
shop:{title:'Produktentwurf erstellen',request:'Beispielprodukt: digitale Checkliste für Wareneingangsprüfungen.',plan:'Zielgruppe, Format, Nutzen, Inhalt und offene Voraussetzungen strukturieren.',work:'Produkttext, Lieferumfang und Prüfliste als Entwurf erstellt; keine Veröffentlichung.',review:'Entwurf zur Produktprüfung freigeben?',result:'Produktentwurf bereit',copy:'Titel: Wareneingang kompakt. Inhalt: Prüfcheckliste, Abweichungsprotokoll und Nutzungshinweise. Preis und Rechte offen prüfen.',benefit:'Nutzen: standardisierte Produktvorbereitung und weniger Medienbrüche.'},
media:{title:'Content-Kampagne planen',request:'Thema: weniger manuelle Arbeit im Wareneingang.',plan:'Zielgruppe, Kernbotschaft und plattformspezifische Entwürfe vorbereiten.',work:'Drei Musterformate: Instagram-Karussell, TikTok-Hook und YouTube-Kurzskript.',review:'Content-Entwürfe zur redaktionellen Prüfung freigeben?',result:'Content-Paket vorbereitet',copy:'Hook: „Was passiert, wenn acht Teile fehlen?“ Story: Eingabe → Abweichung → Prüfung → dokumentierter nächster Schritt.',benefit:'Nutzen: Inhalte aus einem Geschäftsproblem ableiten und konsistent über Kanäle vorbereiten.'},
dev:{title:'Automatisierungsworkflow entwerfen',request:'Beispiel: neue Lieferanfrage automatisch zu einer Prüfaufgabe machen.',plan:'Trigger, Eingabefelder, Regeln, Fehlerpfad und Freigabe definieren.',work:'Workflow-Skizze: Eingang → Validierung → Entwurf → Prüfung; fehlende Daten gehen in Fehlerpfad.',review:'Workflow-Spezifikation zur technischen Umsetzung freigeben?',result:'Workflow-Entwurf bereit',copy:'Trigger: neue Anfrage. Validierung: Referenz vorhanden? Aktion: Prüfaufgabe erzeugen. Fehlerpfad: manuelle Klärung. Testfälle: gültig / fehlt / doppelt.',benefit:'Nutzen: wiederholbare Prozesse, klarer Fehlerpfad und überprüfbare Anforderungen.'}
};
let selected='logistics',timers=[],runId=0;
const run=q('#mos-run'),review=q('#mos-review'),result=q('#mos-result'),events=q('#mos-events'),pipeline=qa('[data-pipe]');
function log(t){const p=document.createElement('p');p.textContent=t;events.append(p);events.scrollTop=events.scrollHeight;}
function phase(n){pipeline.forEach((p,i)=>{p.classList.toggle('done',i<n);p.classList.toggle('active',i===n);});}
function reset(){runId++;timers.forEach(clearTimeout);timers=[];run.disabled=false;review.hidden=true;result.hidden=true;events.replaceChildren();log('Bereit. Prozess starten, um den Ablauf zu verfolgen.');phase(-1);}
function select(key){selected=key;const c=cases[key];qa('[data-scenario]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.scenario===key)));q('#mos-task').textContent=c.title;q('#mos-request').textContent=c.request;reset();}
qa('[data-scenario]').forEach(b=>b.addEventListener('click',()=>select(b.dataset.scenario)));
run.addEventListener('click',()=>{reset();run.disabled=true;const c=cases[selected],id=runId;events.replaceChildren();phase(0);log('01 / EINGANG · '+c.request);const later=(ms,fn)=>timers.push(setTimeout(()=>{if(id===runId)fn();},reduce.matches?0:ms));later(650,()=>{phase(1);log('02 / JARVIS · '+c.plan);});later(1450,()=>{phase(2);log('03 / ARBEITSPAKET · '+c.work);});later(2250,()=>{phase(3);log('04 / FREIGABE · wartet auf deine Entscheidung.');q('#mos-review-copy').textContent=c.review;review.hidden=false;});});
q('#mos-approve').addEventListener('click',()=>{if(review.hidden)return;review.hidden=true;const c=cases[selected];phase(4);log('05 / ERGEBNIS · Demo-Freigabe dokumentiert; keine externe Aktion.');q('#mos-result-title').textContent=c.result;q('#mos-result-copy').textContent=c.copy;q('#mos-benefit').textContent=c.benefit;result.hidden=false;run.disabled=false;});
q('#mos-reject').addEventListener('click',()=>{if(review.hidden)return;review.hidden=true;log('04 / KONTROLLE · zurückgestellt; keine Aktion ausgeführt.');run.disabled=false;});
const ids=['volume','minutes','rate','cost'],fmt=new Intl.NumberFormat('de-DE',{maximumFractionDigits:1}),eur=new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR',maximumFractionDigits:0});
function calc(){const values=ids.map(id=>Number(q('#mos-'+id).value));ids.forEach((id,i)=>q('#mos-'+id+'-val').textContent=fmt.format(values[i]));const h=values[0]*values[1]/60;q('#mos-hours').textContent=fmt.format(h)+' h';q('#mos-value').textContent=eur.format(h*values[2]-values[3]);}
ids.forEach(id=>q('#mos-'+id).addEventListener('input',calc));calc();
}
