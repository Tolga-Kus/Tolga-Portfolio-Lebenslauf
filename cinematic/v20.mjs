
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
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.35;
const scene=new T.Scene();scene.background=new T.Color(0x080a10);scene.fog=new T.FogExp2(0x080a10,.025);const cam=new T.PerspectiveCamera(42,1,.05,160);
scene.add(new T.HemisphereLight(0xd8ebff,0x10131e,2.4));
const light=(color,intensity,x,y,z)=>{const l=new T.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l)};
light(0xd2e9ff,5,4,8,7);light(0x5189ff,3,-8,3,-4);light(0xffffff,2,2,7,-8);
const metal=new T.MeshStandardMaterial({color:0x596573,metalness:.8,roughness:.27}),dark=new T.MeshStandardMaterial({color:0x111722,metalness:.6,roughness:.34}),key=new T.MeshStandardMaterial({color:0x222c3c,metalness:.3,roughness:.6});
const ground=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshStandardMaterial({color:0x080b12,metalness:.45,roughness:.4}));ground.rotation.x=-Math.PI/2;ground.position.y=-1.05;scene.add(ground);
const laptop=new T.Group();laptop.position.set(1.8,-.25,0);scene.add(laptop);
const box=(group,w,h,d,x,y,z,mat)=>{const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);group.add(mesh);return mesh};
box(laptop,6.8,.18,4.25,0,0,0,metal);box(laptop,6.65,.05,4.1,0,.11,0,dark);
for(let y=0;y<5;y++)for(let x=0;x<13;x++)box(laptop,.38,.045,.30,-2.62+x*.43,.16,-1.15+y*.36,key);
box(laptop,2.2,.03,1.05,0,.15,1.34,metal);
const lid=new T.Group();lid.position.set(0,.12,-2.1);laptop.add(lid);box(lid,6.8,4.1,.14,0,2.05,0,metal);box(lid,6.65,3.98,.045,0,2.05,.085,dark);
const texCanvas=document.createElement('canvas');texCanvas.width=1024;texCanvas.height=600;const ctx=texCanvas.getContext('2d');const tex=new T.CanvasTexture(texCanvas);tex.colorSpace=T.SRGBColorSpace;
function screen(t){ctx.fillStyle='#0c1421';ctx.fillRect(0,0,1024,600);ctx.fillStyle='#172334';ctx.fillRect(0,0,215,600);ctx.fillStyle='#c9e5ff';ctx.font='bold 22px Arial';ctx.fillText('MASCHINE OS',25,55);ctx.font='18px Arial';['Jarvis','Agenten','Missionen','Freigaben','Ergebnisse'].forEach((x,i)=>{ctx.fillStyle=i===Math.floor(t*4)?'#385b7e':'#223047';ctx.fillRect(20,105+i*63,175,48);ctx.fillStyle='#d5e5f5';ctx.fillText(x,35,135+i*63)});ctx.fillStyle='#b8d9ff';ctx.font='bold 32px Arial';ctx.fillText('JARVIS / COMMAND CENTER',250,65);ctx.strokeStyle='#7dbbff';ctx.lineWidth=2;for(let i=0;i<5;i++){ctx.beginPath();ctx.arc(620,270,45+i*28,0,Math.PI*2);ctx.stroke();}ctx.fillStyle='#93caff';ctx.beginPath();ctx.arc(620,270,35,0,Math.PI*2);ctx.fill();ctx.font='20px Arial';ctx.fillStyle='#d5e5f5';ctx.fillText('ARBEITSPROBE / SIMULATION',440,480);tex.needsUpdate=true}
screen(0);const screenMat=new T.MeshBasicMaterial({map:tex,toneMapped:false});const display=new T.Mesh(new T.PlaneGeometry(6.43,3.72),screenMat);display.position.set(0,2.05,.115);lid.add(display);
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
else {screenMat.map=tex;screen(t);}renderer.render(scene,cam)};
canvas.addEventListener('webglcontextlost',()=>{canvas.classList.remove('ready');draw=null});draw(p);canvas.classList.add('ready');
}catch(e){canvas.classList.remove('ready');draw=null}}
}
