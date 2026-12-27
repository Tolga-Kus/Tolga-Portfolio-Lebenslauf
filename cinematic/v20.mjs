
const root=document.querySelector('#u20');
if(root){
const q=s=>root.querySelector(s),qa=s=>[...root.querySelectorAll(s)],reduce=matchMedia('(prefers-reduced-motion:reduce)'),desktop=matchMedia('(min-width:1000px) and (min-height:650px)');
const intro=q('.u20-intro'),pin=q('.u20-pin'),canvas=q('.u20-canvas'),video=q('.u20-texture-video'),monitor=q('.u20-monitor'),title=q('.u20-title-block');
const worlds=qa('.u20-world').map(el=>({el,stage:el.querySelector('.u20-world-stage'),steps:[...el.querySelectorAll('.u20-step')],body:el.querySelector('.u20-screen-body'),counter:el.querySelector('.u20-counter'),active:-1,visible:false}));
const clamp=x=>Math.max(0,Math.min(1,x));const lerp=(a,b,t)=>a+(b-a)*t;const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
let draw=null,queued=false,visible=false,started=false,p=0;
function paint(){queued=false;const enhanced=desktop.matches&&!reduce.matches;root.classList.toggle('enhanced',enhanced);
p=enhanced?clamp((65-intro.getBoundingClientRect().top)/Math.max(1,intro.offsetHeight-pin.offsetHeight)):0;
pin.style.setProperty('--p',p);q('#u20-shot').textContent=String(Math.min(4,Math.floor(p*4)+1)).padStart(2,'0')+' / 04';
if(enhanced){const t=smooth((p-.68)/.25);monitor.style.opacity=t;monitor.style.visibility=t>.04?'visible':'hidden';monitor.style.transform='scale('+lerp(.92,1,t)+')';monitor.inert=t<.65;title.style.opacity=1-smooth((p-.1)/.4);title.style.transform='translateY('+(-90*p)+'px)';title.inert=p>.53;}
else{monitor.style.removeProperty('opacity');monitor.style.removeProperty('visibility');monitor.style.removeProperty('transform');monitor.inert=false;title.style.removeProperty('opacity');title.style.removeProperty('transform');title.inert=false;}
if(visible&&draw&&enhanced)draw(p);canvas.classList.toggle('ready',Boolean(draw)&&enhanced);
const center=innerHeight*.52;
for(const w of worlds){if(!w.visible)continue;let i=0,best=Infinity;const centers=w.steps.map(s=>{const r=s.getBoundingClientRect();return (r.top+r.bottom)/2});centers.forEach((v,j)=>{if(Math.abs(v-center)<best){best=Math.abs(v-center);i=j}});let t=i/3;for(let j=0;j<3;j++){if(center>=centers[j]&&center<=centers[j+1]){t=(j+clamp((center-centers[j])/(centers[j+1]-centers[j])))/3;break}}
w.stage.style.setProperty('--p',t);if(i!==w.active){w.active=i;w.body.querySelector('strong').textContent=w.steps[i].querySelector('h3').textContent;w.body.querySelector('p').textContent=w.steps[i].querySelector('p').textContent;w.counter.textContent=String(i+1).padStart(2,'0')+' / 04';w.body.querySelectorAll('i').forEach((el,j)=>el.classList.toggle('active',j<=i));}}
}
function queue(){if(!queued){queued=true;requestAnimationFrame(paint)}}
addEventListener('scroll',queue,{passive:true});addEventListener('resize',queue,{passive:true});
const io=new IntersectionObserver(entries=>{for(const e of entries){if(e.target===pin){visible=e.isIntersecting;if(visible)start();else video.pause();}else{const w=worlds.find(x=>x.el===e.target);if(w)w.visible=e.isIntersecting;}}queue()},{rootMargin:'150px'});io.observe(pin);worlds.forEach(w=>io.observe(w.el));reduce.addEventListener?.('change',()=>{if(reduce.matches)canvas.classList.remove('ready');else if(draw)canvas.classList.add('ready');else start();queue()});desktop.addEventListener?.('change',()=>{start();queue()});queue();
async function start(){if(started||!desktop.matches||reduce.matches)return;started=true;try{
const T=await import('./vendor/three.module.js');
const {Reflector}=await import('./upstream/Reflector.mjs');
const monitorShader=await import('./upstream/henry-screen.mjs');
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.35;
const scene=new T.Scene();scene.background=new T.Color(0x080a10);scene.fog=new T.FogExp2(0x080a10,.025);const cam=new T.PerspectiveCamera(42,1,.05,160);
scene.add(new T.HemisphereLight(0xd8ebff,0x10131e,2.4));
const light=(color,intensity,x,y,z)=>{const l=new T.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l)};
light(0xd2e9ff,5,4,8,7);light(0x5189ff,3,-8,3,-4);light(0xffffff,2,2,7,-8);
const metal=new T.MeshStandardMaterial({color:0x596573,metalness:.8,roughness:.27}),dark=new T.MeshStandardMaterial({color:0x111722,metalness:.6,roughness:.34}),key=new T.MeshStandardMaterial({color:0x222c3c,metalness:.3,roughness:.6});
const ground=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshStandardMaterial({color:0x080b12,metalness:.45,roughness:.4}));ground.rotation.x=-Math.PI/2;ground.position.y=-1.05;scene.add(ground);
// Actual Three.js r180 Reflector addon. One bounded planar reflection pass.
const mirror=new Reflector(new T.PlaneGeometry(34,28),{clipBias:.003,textureWidth:512,textureHeight:512,color:0x35485d,multisample:0});
mirror.rotation.x=-Math.PI/2;mirror.position.set(1,-1.035,-1);scene.add(mirror);
const laptop=new T.Group();laptop.position.set(1.8,-.25,0);scene.add(laptop);
const box=(group,w,h,d,x,y,z,mat)=>{const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);group.add(mesh);return mesh};
box(laptop,6.8,.18,4.25,0,0,0,metal);box(laptop,6.65,.05,4.1,0,.11,0,dark);
for(let y=0;y<5;y++)for(let x=0;x<13;x++)box(laptop,.38,.045,.30,-2.62+x*.43,.16,-1.15+y*.36,key);
box(laptop,2.2,.03,1.05,0,.15,1.34,metal);
const lid=new T.Group();lid.position.set(0,.12,-2.1);laptop.add(lid);box(lid,6.8,4.1,.14,0,2.05,0,metal);box(lid,6.65,3.98,.045,0,2.05,.085,dark);
const texCanvas=document.createElement('canvas');texCanvas.width=1024;texCanvas.height=600;const ctx=texCanvas.getContext('2d');const tex=new T.CanvasTexture(texCanvas);tex.colorSpace=T.SRGBColorSpace;
function screen(t){ctx.fillStyle='#0c1421';ctx.fillRect(0,0,1024,600);ctx.fillStyle='#172334';ctx.fillRect(0,0,215,600);ctx.fillStyle='#c9e5ff';ctx.font='bold 22px Arial';ctx.fillText('MASCHINE OS',25,55);ctx.font='18px Arial';['Jarvis','Agenten','Missionen','Freigaben','Ergebnisse'].forEach((x,i)=>{ctx.fillStyle=i===Math.floor(t*4)?'#385b7e':'#223047';ctx.fillRect(20,105+i*63,175,48);ctx.fillStyle='#d5e5f5';ctx.fillText(x,35,135+i*63)});ctx.fillStyle='#b8d9ff';ctx.font='bold 32px Arial';ctx.fillText('JARVIS / COMMAND CENTER',250,65);ctx.strokeStyle='#7dbbff';ctx.lineWidth=2;for(let i=0;i<5;i++){ctx.beginPath();ctx.arc(620,270,45+i*28,0,Math.PI*2);ctx.stroke();}ctx.fillStyle='#93caff';ctx.beginPath();ctx.arc(620,270,35,0,Math.PI*2);ctx.fill();ctx.font='20px Arial';ctx.fillStyle='#d5e5f5';ctx.fillText('ARBEITSPROBE / SIMULATION',440,480);tex.needsUpdate=true}
screen(0);const screenMat=new T.MeshBasicMaterial({map:tex,toneMapped:false});const display=new T.Mesh(new T.PlaneGeometry(6.43,3.72),screenMat);display.position.set(0,2.05,.115);lid.add(display);
const grainMaterial=new T.ShaderMaterial({vertexShader:monitorShader.vertexShader,fragmentShader:monitorShader.fragmentShader,uniforms:{u_time:{value:0}},transparent:true,depthWrite:false,toneMapped:false});const grain=new T.Mesh(new T.PlaneGeometry(6.43,3.72),grainMaterial);grain.position.set(0,2.05,.119);lid.add(grain);
const videoTex=new T.VideoTexture(video);videoTex.colorSpace=T.SRGBColorSpace;
let videoReady=video.readyState>=2;video.preload='auto';video.addEventListener('loadeddata',()=>{videoReady=true;queue()});video.addEventListener('loadedmetadata',queue);video.addEventListener('seeked',()=>{videoReady=video.readyState>=2;queue()});
const crystalMat=new T.MeshPhysicalMaterial({color:0x95b5d7,metalness:.38,roughness:.18,clearcoat:1,transparent:true,opacity:.66});const crystalGroup=new T.Group();scene.add(crystalGroup);
let seed=29;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
for(let i=0;i<24;i++){let a=rand()*Math.PI*2,r=7+rand()*18;const g=new T.IcosahedronGeometry(.6+rand()*1.7,0),m=new T.Mesh(g,crystalMat);m.position.set(Math.cos(a)*r,-.25+rand()*1.2,Math.sin(a)*r-3);m.scale.set(.55+rand(),.7+rand()*2,.7+rand());m.rotation.set(rand()*3,rand()*3,rand());crystalGroup.add(m)}
const pts=[];for(let i=0;i<1100;i++)pts.push(rand()*50-25,rand()*17-1,rand()*50-25);const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(pts,3));scene.add(new T.Points(geom,new T.PointsMaterial({color:0xc2dcff,size:.035,transparent:true,opacity:.55})));
const eye=new T.CatmullRomCurve3([new T.Vector3(10,6.5,15),new T.Vector3(8,4.7,12),new T.Vector3(3.9,3.5,9),new T.Vector3(1.8,2.45,3.9)]);const targetPath=new T.CatmullRomCurve3([new T.Vector3(0,1.2,0),new T.Vector3(1.4,1.3,-.4),new T.Vector3(1.8,2,-1.6),new T.Vector3(1.8,2.35,-1.5)]);
draw=t=>{const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;if(renderer.domElement.width!==Math.floor(w*renderer.getPixelRatio())||renderer.domElement.height!==Math.floor(h*renderer.getPixelRatio())){renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
lid.rotation.x=lerp(1.46,-.13,smooth(t/.44));const a=smooth(t/.83);cam.position.copy(eye.getPoint(a));cam.lookAt(targetPath.getPoint(a));crystalGroup.rotation.y=t*.18;
if(t>.36&&t<.77&&Number.isFinite(video.duration)){screenMat.map=videoReady?videoTex:tex;const v=clamp((t-.36)/.41)*Math.max(0,video.duration-.1);if(!video.seeking&&Math.abs(video.currentTime-v)>.25)video.currentTime=v;}
else {screenMat.map=tex;screen(t);}grainMaterial.uniforms.u_time.value=t*37;renderer.render(scene,cam)};
canvas.addEventListener('webglcontextlost',()=>{canvas.classList.remove('ready');draw=null;mirror.dispose();grain.geometry.dispose();grainMaterial.dispose();renderer.dispose()});draw(p);canvas.classList.add('ready');
}catch(e){canvas.classList.remove('ready');draw=null}}
}

/* V21: original procedural station city; no external actions or assets. */
{
const area=document.querySelector('#u21-explore');
if(area){
const q=s=>area.querySelector(s),stations=[...document.querySelectorAll('#u20-index nav a[href^="#universe-"]')].map(a=>{const el=document.getElementById(a.hash.slice(1));return {name:a.querySelector('strong').textContent,href:a.hash,steps:el?[...el.querySelectorAll('.u20-step')].map(s=>({phase:s.querySelector('.u20-mono').textContent,title:s.querySelector('h3').textContent,detail:s.querySelector('p').textContent})):[],benefit:el?.querySelector('footer p')?.textContent||''}}).filter(s=>s.steps.length===4);
const canvas=q('.u21-canvas'),view=q('.u21-viewport'),list=q('.u21-stations'),motion=matchMedia('(prefers-reduced-motion:reduce)');
let selected=-1,phase=0,highlight=()=>{},redraw=()=>{},cleanup=()=>{},starting=false,loaded=false,inView=false;
const buttons=stations.map((s,i)=>{const b=document.createElement('button');b.type='button';b.textContent=String(i+1).padStart(2,'0')+' / '+s.name;b.setAttribute('aria-pressed','false');b.addEventListener('click',()=>select(i));list.append(b);return b});
function show(){if(selected<0)return;const s=stations[selected],step=s.steps[phase];q('.u21-name').textContent=s.name;q('.u21-phase').textContent=phase===3?'04 / ERGEBNIS — DEMO':step.phase+' — DEMO';q('.u21-task').textContent=step.title;q('.u21-detail').textContent=step.detail+(phase===3&&s.benefit?' Nutzen: '+s.benefit:'');q('.u21-next').disabled=phase===3;q('.u21-next').textContent=phase===2?'Ergebnis ansehen':phase===3?'Mission abgeschlossen':'Nächster Schritt';q('.u21-reset').disabled=false;q('.u21-more').href=s.href;q('.u21-more').textContent='Leistungswelt öffnen ↗';area.querySelectorAll('.u21-progress i').forEach((el,i)=>el.classList.toggle('on',i<=phase))}
function select(i){if(!stations[i])return;selected=i;phase=0;buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));show();highlight(i)}
q('.u21-next').addEventListener('click',()=>{if(selected>=0&&phase<3){phase++;show()}});q('.u21-reset').addEventListener('click',()=>{if(selected>=0){phase=0;show()}});
if(stations.length)select(0);
const media=matchMedia('(min-width: 700px)');
const observer=new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;if(inView){start();redraw()}},{rootMargin:'80px'});observer.observe(view);
motion.addEventListener?.('change',()=>{if(motion.matches)cleanup();else if(inView)start()});media.addEventListener?.('change',()=>{if(!media.matches)cleanup();else if(inView)start()});
async function start(){
if(starting||loaded||motion.matches||!media.matches||!stations.length)return;starting=true;
let renderer;
try{
const T=await import('./vendor/three.module.js');const {Water}=await import('./upstream/Water.mjs');if(motion.matches||!media.matches)return;
renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
const scene=new T.Scene();scene.background=new T.Color(0x080e17);scene.fog=new T.FogExp2(0x080e17,.013);
const camera=new T.PerspectiveCamera(42,1,.1,120);scene.add(new T.HemisphereLight(0xc9e7ff,0x263040,2.2));const sun=new T.DirectionalLight(0xe4f6ff,3.8);sun.position.set(6,12,8);scene.add(sun);const rim=new T.DirectionalLight(0x428cff,2.5);rim.position.set(-8,6,-6);scene.add(rim);
const mat=(color,metalness=.5,roughness=.3)=>new T.MeshStandardMaterial({color,metalness,roughness});
const obsidian=mat(0x172432,.8,.25),ice=mat(0x7daccd,.55,.2),dark=mat(0x101b2a,.7,.35);
const put=(g,m,x,y,z,parent=scene)=>{const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);parent.add(mesh);return mesh};
// Official Three.js Water, with a locally generated periodic normal texture.
const normals=new Uint8Array(64*64*4);
for(let y=0;y<64;y++)for(let x=0;x<64;x++){const a=x*Math.PI/32,b=y*Math.PI/32;const dx=.25*Math.cos(a*3+b*2)+.18*Math.cos(a*7-b*4),dy=.25*Math.sin(a*3+b*2)-.18*Math.sin(a*7-b*4);const len=Math.hypot(dx,dy,1),k=(y*64+x)*4;normals[k]=Math.round(127.5*(1+dx/len));normals[k+1]=Math.round(127.5*(1+dy/len));normals[k+2]=Math.round(127.5*(1+1/len));normals[k+3]=255;}
const normalMap=new T.DataTexture(normals,64,64);normalMap.wrapS=normalMap.wrapT=T.RepeatWrapping;normalMap.minFilter=normalMap.magFilter=T.LinearFilter;normalMap.needsUpdate=true;
const ocean=new Water(new T.PlaneGeometry(95,95),{textureWidth:256,textureHeight:256,waterNormals:normalMap,sunDirection:new T.Vector3(6,12,8).normalize(),sunColor:0xb8deff,waterColor:0x102f48,distortionScale:2.5,fog:true});ocean.rotation.x=-Math.PI/2;ocean.position.y=-1.85;scene.add(ocean);
put(new T.CylinderGeometry(11,8.5,2.1,10),obsidian,0,-1.2,0);put(new T.CylinderGeometry(10.55,10.55,.18,64),dark,0,-.08,0);
const ringMat=new T.MeshBasicMaterial({color:0x416b91});for(const rad of [3.4,6.7,9.5]){const ring=put(new T.TorusGeometry(rad,.025,6,96),ringMat,0,.03,0);ring.rotation.x=Math.PI/2}
put(new T.CylinderGeometry(1.45,2,1.2,8),obsidian,0,.6,0);const core=put(new T.OctahedronGeometry(1.5),new T.MeshStandardMaterial({color:0xb8deff,emissive:0x407ac9,emissiveIntensity:.7,metalness:.4,roughness:.16}),0,2.25,0);core.rotation.y=.4;
const targets=[],markers=[],towerMats=[],ray=new T.Raycaster(),pointer=new T.Vector2();
stations.forEach((s,i)=>{const a=i/stations.length*Math.PI*2-Math.PI/2,x=Math.cos(a)*7.1,z=Math.sin(a)*7.1;
const group=new T.Group();group.position.set(x,0,z);group.rotation.y=-a;scene.add(group);const h=2.2+(i%3)*.65;const material=mat(0x51728e,.6,.24);towerMats.push(material);
put(new T.CylinderGeometry(1.3,1.55,.32,6),obsidian,0,.16,0,group);
const tower=put(new T.BoxGeometry(1.45,h,1.45),material,0,h/2+.3,0,group);tower.userData.station=i;targets.push(tower);
const roof=put(new T.OctahedronGeometry(.95),ice,0,h+.66,0,group);roof.userData.station=i;targets.push(roof);
for(let k=0;k<3;k++)put(new T.BoxGeometry(.92,.065,.025),new T.MeshBasicMaterial({color:0x8bc4ef}),0,.63+k*.48,.74,group);
const labelCanvas=document.createElement('canvas');labelCanvas.width=128;labelCanvas.height=128;const ctx=labelCanvas.getContext('2d');ctx.fillStyle='#122235';ctx.beginPath();ctx.arc(64,64,52,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#b1dfff';ctx.lineWidth=4;ctx.stroke();ctx.fillStyle='#ffffff';ctx.font='bold 48px monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(i+1).padStart(2,'0'),64,67);
const tex=new T.CanvasTexture(labelCanvas);tex.colorSpace=T.SRGBColorSpace;const sprite=new T.Sprite(new T.SpriteMaterial({map:tex,depthTest:false}));sprite.position.set(0,h+1.6,0);sprite.scale.set(1.2,1.2,1);sprite.userData.station=i;group.add(sprite);targets.push(sprite);markers.push(sprite);
const road=put(new T.BoxGeometry(.12,.025,4.1),ringMat,x*.66,.05,z*.66);road.rotation.y=Math.PI/2-a;
});
// V22: procedural crystal shader, rover and responsive cinematic orbit.
const crystalUniforms={uTime:{value:0},uGrowth:{value:0}};
const crystalShader=new T.ShaderMaterial({uniforms:crystalUniforms,vertexShader:`
varying vec3 vNormal;varying vec3 vPos;uniform float uGrowth;
void main(){vNormal=normalize(normalMatrix*normal);vPos=position;vec3 p=position;p.y*=max(.02,uGrowth);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}
`,fragmentShader:`
varying vec3 vNormal;varying vec3 vPos;uniform float uTime;
void main(){float rim=pow(1.-abs(normalize(vNormal).z),2.);float veins=pow(.5+.5*sin(vPos.y*19.+vPos.x*11.+sin(vPos.z*8.)),12.);vec3 c=mix(vec3(.035,.11,.19),vec3(.39,.75,.98),rim);c+=veins*vec3(.17,.33,.43)+.025*sin(uTime*2.+vPos.y*3.);gl_FragColor=vec4(c,1.);}
`});
const shards=new T.Group();scene.add(shards);
let seed=422;const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};
for(let i=0;i<78;i++){const a=random()*Math.PI*2,r=8.6+random()*2.2,h=.5+random()*2.7;
const shard=put(new T.ConeGeometry(.15+random()*.42,h,5),crystalShader,Math.cos(a)*r,h*.45,Math.sin(a)*r,shards);shard.rotation.set((random()-.5)*.4,random()*6.28,(random()-.5)*.4);}
const rover=new T.Group();scene.add(rover);rover.position.set(0,.27,5);
put(new T.BoxGeometry(.85,.32,1.3),mat(0xb2d9ec,.6,.22),0,.22,0,rover);
put(new T.BoxGeometry(.52,.3,.62),dark,0,.49,-.13,rover);
for(const x of [-.47,.47])for(const z of [-.42,.42]){const wheel=put(new T.CylinderGeometry(.23,.23,.18,12),dark,x,.16,z,rover);wheel.rotation.z=Math.PI/2}
for(const x of [-.26,.26])put(new T.BoxGeometry(.16,.1,.03),new T.MeshBasicMaterial({color:0xcaf4ff}),x,.25,-.67,rover);
const dustPositions=[];for(let i=0;i<450;i++)dustPositions.push((random()-.5)*30,random()*8,(random()-.5)*30);
const dustGeo=new T.BufferGeometry();dustGeo.setAttribute('position',new T.Float32BufferAttribute(dustPositions,3));
const dust=new T.Points(dustGeo,new T.PointsMaterial({color:0xa6e5ff,size:.045,transparent:true,opacity:.65}));scene.add(dust);
const streams=new T.Group();scene.add(streams);
const streamMat=new T.MeshBasicMaterial({color:0xa9e8ff});
stations.forEach((s,i)=>{const a=i/stations.length*Math.PI*2-Math.PI/2;const m=put(new T.SphereGeometry(.075,8,6),streamMat,0,.35,0,streams);m.userData.a=a});
let angle=.48,drawPending=false,actualAngle=angle,nearest=-1,last=0,age=0;
const drive=q('.u22-drive');const keys=new Set();
const {default: Keyboard}=await import('./upstream/bruno-keyboard.mjs');
function nearestStation(){let d=Infinity,index=-1;stations.forEach((s,i)=>{const a=i/stations.length*Math.PI*2-Math.PI/2;const dd=Math.hypot(rover.position.x-Math.cos(a)*7.1,rover.position.z-Math.sin(a)*7.1);if(dd<d){d=dd;index=i}});return d<2.8?index:-1}
function move(dx,dz){const nx=rover.position.x+dx,nz=rover.position.z+dz;if(Math.hypot(nx,nz)>9.7||Math.hypot(nx,nz)<2.1)return;rover.position.x=nx;rover.position.z=nz;rover.rotation.y=Math.atan2(-dx,-dz);const n=nearestStation();if(n!==nearest){nearest=n;q('.u21-hint').textContent=n>=0?'Station in Reichweite: '+stations[n].name+' – Enter zum Öffnen.':'Rover bewegen oder Gebäude anklicken.'}}
const directions={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]};
function direction(k){return {ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',ArrowUp:'up',w:'up',ArrowDown:'down',s:'down'}[k]}
const keyDown=e=>{if(e.altKey||e.ctrlKey||e.metaKey)return;const d=direction(e.key);if(d){e.preventDefault();keys.add(d);redraw()}else if(e.key==='Enter'&&nearest>=0){e.preventDefault();select(nearest)}};
const keyUp=e=>keys.delete(direction(e.key));const clearKeys=()=>keys.clear();
const driveClick=e=>{const b=e.target.closest('[data-drive]');if(!b)return;const d=b.dataset.drive;if(d==='enter'){if(nearest>=0)select(nearest);else q('.u21-hint').textContent='Fahre näher an eine Station.'}else if(directions[d]){move(...directions[d].map(x=>x*.75));redraw()}};
canvas.tabIndex=0;canvas.setAttribute('aria-hidden','false');canvas.setAttribute('aria-label','3D-Stadt: Pfeiltasten oder WASD bewegen den Rover; Enter öffnet eine nahe Station.');
const keyboard=new Keyboard(canvas);
keyboard.events.on('down',(_code,_key,e)=>keyDown(e));
keyboard.events.on('up',(_code,_key,e)=>{if(e)keyUp(e);else clearKeys()});
drive.addEventListener('click',driveClick);drive.hidden=false;

const render=(now)=>{drawPending=false;if(!loaded||!inView){last=0;return;}const dt=last?Math.min(.045,(now-last)/1000):.016;last=now;age+=dt;const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
if(renderer.domElement.width!==Math.floor(w*renderer.getPixelRatio())||renderer.domElement.height!==Math.floor(h*renderer.getPixelRatio())){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
for(const d of keys)if(directions[d])move(...directions[d].map(x=>x*3.8*dt));actualAngle+=(angle-actualAngle)*Math.min(1,dt*7);camera.position.set(Math.sin(actualAngle)*29,21,Math.cos(actualAngle)*29);camera.lookAt(0,1,0);ocean.material.uniforms.time.value=age;crystalUniforms.uTime.value=age;crystalUniforms.uGrowth.value=Math.min(1,age*.65);core.rotation.y+=dt*.3;dust.rotation.y+=dt*.018;streams.children.forEach((m,i)=>{const t=(age*.45+i*.17)%1,r=1.6+t*5.5;m.position.set(Math.cos(m.userData.a)*r,.35+Math.sin(t*Math.PI)*.6,Math.sin(m.userData.a)*r)});renderer.render(scene,camera);redraw()};
redraw=()=>{if(!drawPending){drawPending=true;requestAnimationFrame(render)}};
highlight=i=>{towerMats.forEach((m,j)=>{m.emissive.setHex(i===j?0x4c9fe9:0x000000);m.emissiveIntensity=i===j?.85:0});markers.forEach((m,j)=>m.scale.setScalar(i===j?1.55:1.2));q('.u21-status').textContent=stations[i].name;redraw()};
const orbit=e=>{const b=e.target.closest('button[data-orbit]');if(!b)return;const n=Number(b.dataset.orbit);angle=n===0?.48:angle+n*.38;redraw()};q('.u21-orbit').addEventListener('click',orbit);
let down=null;const pointerDown=e=>{if(e.button!==0||e.pointerType==='touch')return;down={x:e.clientX,y:e.clientY,a:angle,moved:false};canvas.setPointerCapture?.(e.pointerId)};
const pointerMove=e=>{if(!down)return;const dx=e.clientX-down.x;if(Math.abs(dx)>5)down.moved=true;if(down.moved){angle=down.a-dx*.006;redraw()}};
const pick=e=>{const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(targets,false)[0];if(hit)select(hit.object.userData.station)};
const pointerUp=e=>{if(down&&!down.moved)pick(e);down=null};const cancel=()=>{down=null};
canvas.addEventListener('pointerdown',pointerDown);canvas.addEventListener('pointermove',pointerMove);canvas.addEventListener('pointerup',pointerUp);canvas.addEventListener('pointercancel',cancel);const resize=new ResizeObserver(redraw);resize.observe(view);
const onLost=e=>{e.preventDefault();cleanup()};canvas.addEventListener('webglcontextlost',onLost);
cleanup=()=>{if(!loaded)return;loaded=false;drive.hidden=true;canvas.removeAttribute('tabindex');canvas.setAttribute('aria-hidden','true');keyboard.dispose();drive.removeEventListener('click',driveClick);clearKeys();resize.disconnect();q('.u21-orbit').removeEventListener('click',orbit);canvas.removeEventListener('pointerdown',pointerDown);canvas.removeEventListener('pointermove',pointerMove);canvas.removeEventListener('pointerup',pointerUp);canvas.removeEventListener('pointercancel',cancel);canvas.removeEventListener('webglcontextlost',onLost);const resources=new Set();scene.traverse(o=>{if(o.geometry)resources.add(o.geometry);if(o.material){resources.add(o.material);if(o.material.map)resources.add(o.material.map)}});resources.forEach(r=>r.dispose?.());ocean.dispose();normalMap.dispose();renderer.dispose();view.classList.remove('has-world');q('.u21-orbit').hidden=true;q('.u21-status').textContent='Kartenansicht';q('.u21-hint').textContent='Wähle eine Station aus der Liste.';highlight=()=>{};redraw=()=>{}};
loaded=true;view.classList.add('has-world');q('.u21-orbit').hidden=false;q('.u21-hint').textContent='Rover mit Pfeiltasten (3D-Fläche fokussieren) oder Buttons bewegen; ziehen zum Drehen.';highlight(Math.max(0,selected));redraw();
}catch(e){renderer?.dispose();view.classList.remove('has-world');q('.u21-orbit').hidden=true;q('.u21-status').textContent='Kartenansicht';}finally{starting=false}
}
}
}

// V22: local desktop panels, progressive motion and pointer-reactive lighting.
{
const root=document.querySelector('#u20'),motion=matchMedia('(prefers-reduced-motion:reduce)');
if(root){
const desktop=root.querySelector('.u22-desktop');
const apps={tasks:['Aufträge','Wähle eine Station und bearbeite eine Beispielmission in vier Schritten.'],agents:['Agenten','Beispielrollen: Analyse, Planung, Ausführung und Qualitätsprüfung. Keine Live-Agentenverbindung.'],results:['Ergebnisse','In jeder Mission zeigt der letzte Schritt das mögliche Ergebnis und den Unternehmensnutzen.']};
desktop?.addEventListener('click',e=>{const b=e.target.closest('[data-app]');if(!b||!apps[b.dataset.app])return;desktop.querySelectorAll('[data-app]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));const [title,detail]=apps[b.dataset.app];desktop.querySelector('.u22-app strong').textContent=title;desktop.querySelector('.u22-app p').textContent=detail;});
const items=[...root.querySelectorAll('.u20-world-copy header,.u20-step,.u20-end')];
const reveal=new IntersectionObserver(entries=>{for(const e of entries){if(e.isIntersecting){e.target.classList.add('u22-seen');reveal.unobserve(e.target)}}},{threshold:.08});
if(!motion.matches){items.forEach(el=>{el.classList.add('u22-reveal');reveal.observe(el)})}
motion.addEventListener?.('change',()=>{if(motion.matches){reveal.disconnect();items.forEach(el=>el.classList.remove('u22-reveal'))}});
const fine=matchMedia('(pointer:fine)');
root.addEventListener('pointermove',e=>{if(motion.matches||!fine.matches)return;const stage=e.target.closest('.u20-world-stage,.u20-pin,.u21-viewport');if(!stage)return;const r=stage.getBoundingClientRect();stage.style.setProperty('--u22-x',((e.clientX-r.left)/r.width*100)+'%');stage.style.setProperty('--u22-y',((e.clientY-r.top)/r.height*100)+'%');stage.classList.add('u22-lit')},{passive:true});
}
}

// V23: real MIT-licensed Codrops magnetic motion, scoped to portfolio CTAs.
import('./upstream/magnetic.mjs').then(({mountMagneticButtons})=>mountMagneticButtons(document.querySelector('#u20'))).catch(()=>{});

// V24: custom lightweight optical displacement on existing portfolio images.
{
const root=document.querySelector('#u20'),motion=matchMedia('(prefers-reduced-motion: no-preference) and (hover:hover) and (pointer:fine)');
if(root){
const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('width','0');svg.setAttribute('height','0');svg.setAttribute('aria-hidden','true');svg.style.position='absolute';
const defs=document.createElementNS(ns,'defs'),filter=document.createElementNS(ns,'filter'),noise=document.createElementNS(ns,'feTurbulence'),disp=document.createElementNS(ns,'feDisplacementMap');
filter.id='mos-v24-optical';filter.setAttribute('x','-10%');filter.setAttribute('y','-10%');filter.setAttribute('width','120%');filter.setAttribute('height','120%');noise.setAttribute('type','fractalNoise');noise.setAttribute('baseFrequency','.013 .026');noise.setAttribute('numOctaves','2');noise.setAttribute('result','wave');disp.setAttribute('in','SourceGraphic');disp.setAttribute('in2','wave');disp.setAttribute('scale','0');disp.setAttribute('xChannelSelector','R');disp.setAttribute('yChannelSelector','G');filter.append(noise,disp);defs.append(filter);svg.append(defs);root.append(svg);
let current=null,last=null,amount=0,target=0,frame=0;
function reset(){cancelAnimationFrame(frame);frame=0;if(current)current.classList.remove('u24-optical');current=null;last=null;amount=target=0;disp.setAttribute('scale','0')}
function tick(){frame=0;amount+=(target-amount)*.18;target*=.84;disp.setAttribute('scale',String(amount));if(amount>.15||target>.15)frame=requestAnimationFrame(tick);else{amount=target=0;disp.setAttribute('scale','0')}}
root.addEventListener('pointermove',e=>{if(!motion.matches)return;const stage=e.target.closest('.u20-world-stage');const image=stage?.querySelector(':scope > img');if(!image){reset();return}if(current!==image){reset();current=image;current.classList.add('u24-optical')}if(last)target=Math.min(23,Math.hypot(e.clientX-last.x,e.clientY-last.y)*.65);last={x:e.clientX,y:e.clientY};if(!frame)frame=requestAnimationFrame(tick)},{passive:true});root.addEventListener('pointerleave',reset);motion.addEventListener('change',reset);addEventListener('blur',reset);addEventListener('scroll',reset,{passive:true});
}
}
