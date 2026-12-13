const root=document.querySelector('#studio-home');
if(root){
const hero=root.querySelector('.studio-hero'),visual=root.querySelector('.studio-visual'),canvas=root.querySelector('.studio-canvas'),status=root.querySelector('.studio-render-status');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let seen=true,renderer=null,scene=null,mesh=null,env=null,frame=0,stopped=false,started=false;
const pointer={x:0,y:0};let time=0,last=0;
const observe=new IntersectionObserver(entries=>{seen=entries[0].isIntersecting;if(seen){last=0;init();queue()}else{cancelAnimationFrame(frame);frame=0}},{rootMargin:'60px'});observe.observe(hero);
const reveal=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){e.target.classList.add('studio-in');reveal.unobserve(e.target)}},{threshold:.08});root.querySelectorAll('.studio-reveal').forEach(el=>reveal.observe(el));
hero.addEventListener('pointermove',e=>{const r=hero.getBoundingClientRect();pointer.x=(e.clientX-r.left)/r.width*2-1;pointer.y=(e.clientY-r.top)/r.height*2-1},{passive:true});hero.addEventListener('pointerleave',()=>{pointer.x=0;pointer.y=0});
let draw=null;function queue(){if(!frame&&seen&&!stopped&&!reduced.matches&&draw)frame=requestAnimationFrame(draw)}
async function init(){if(started||reduced.matches)return;started=true;try{
const T=await import('./vendor/three.module.js');if(reduced.matches){started=false;return}
renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.55));renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.35;
scene=new T.Scene();const camera=new T.PerspectiveCamera(35,1,.1,100);camera.position.set(0,0,9.5);
const ec=document.createElement('canvas');ec.width=512;ec.height=256;const ctx=ec.getContext('2d');const grad=ctx.createLinearGradient(0,0,0,256);grad.addColorStop(0,'#eafff6');grad.addColorStop(.4,'#789588');grad.addColorStop(.65,'#263b35');grad.addColorStop(1,'#a8b99a');ctx.fillStyle=grad;ctx.fillRect(0,0,512,256);
for(const [x,y,w,h,c] of [[20,25,170,45,'#ffffff'],[270,68,110,24,'#efffd5'],[440,110,45,95,'#fff8dd'],[110,174,90,25,'#38574d']]){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
env=new T.CanvasTexture(ec);env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace;scene.environment=env;
scene.add(new T.HemisphereLight(0xeaffeb,0x344c42,2));const key=new T.DirectionalLight(0xffffff,3.8);key.position.set(4,6,5);scene.add(key);const rim=new T.DirectionalLight(0xc8ffb0,2.4);rim.position.set(-5,-1,3);scene.add(rim);
const geom=new T.TorusKnotGeometry(1.42,.51,240,40,2,3);const position=geom.attributes.position;const original=Float32Array.from(position.array);
const mat=new T.MeshPhysicalMaterial({color:0xc2d0b5,metalness:.86,roughness:.19,clearcoat:1,clearcoatRoughness:.16,envMapIntensity:1.55});mesh=new T.Mesh(geom,mat);scene.add(mesh);
const accent=new T.Mesh(new T.TorusGeometry(2.45,.013,8,128),new T.MeshBasicMaterial({color:0xf1ffce,transparent:true,opacity:.65}));accent.rotation.set(.9,.2,-.4);scene.add(accent);
const points=[];for(let i=0;i<320;i++){const a=i*2.399963,r=2.6+(i%17)*.09;points.push(Math.cos(a)*r,Math.sin(a)*r,Math.sin(i*1.73)*1.5)}
const pg=new T.BufferGeometry();pg.setAttribute('position',new T.Float32BufferAttribute(points,3));const dust=new T.Points(pg,new T.PointsMaterial({color:0xf6ffdb,size:.025,transparent:true,opacity:.65}));scene.add(dust);
let w0=0,h0=0;
draw=now=>{frame=0;if(!seen||stopped||reduced.matches)return;const dt=last?Math.min(.045,(now-last)/1000):.016;last=now;time+=dt;const w=hero.clientWidth,h=hero.clientHeight;if(!w||!h)return;if(w!==w0||h!==h0){w0=w;h0=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
const narrow=w<800;const targetX=narrow?0:Math.min(3.1,camera.aspect*1.1);const targetY=narrow?1.12:0;const targetScale=narrow?.68:1;mesh.position.x+=(targetX-mesh.position.x)*.1;mesh.position.y+=(targetY-mesh.position.y)*.1;mesh.scale.setScalar(targetScale);mesh.rotation.x+=(pointer.y*.23+.28-mesh.rotation.x)*.035;mesh.rotation.y+=dt*.15;mesh.rotation.z+=(pointer.x*.18-.25-mesh.rotation.z)*.035;
for(let i=0;i<position.count;i++){const k=i*3,x=original[k],y=original[k+1],z=original[k+2],f=1+.043*Math.sin(x*3+y*2+time*1.2)+.023*Math.cos(z*5-time*1.7);position.setXYZ(i,x*f,y*f,z*f)}position.needsUpdate=true;geom.computeVertexNormals();
accent.position.copy(mesh.position);accent.scale.setScalar(targetScale);accent.rotation.z+=dt*.1;dust.position.copy(mesh.position);dust.scale.setScalar(targetScale);dust.rotation.z+=dt*.045;
renderer.render(scene,camera);visual.classList.add('is-ready');status.textContent='LIVE 3D / WEBGL';queue()};
canvas.addEventListener('webglcontextlost',()=>{stopped=true;visual.classList.remove('is-ready');status.textContent='STATIC VIEW';cancelAnimationFrame(frame);frame=0},{once:true});queue();
}catch(err){stopped=true;visual.classList.remove('is-ready');status.textContent='STATIC VIEW';console.warn('MASCHINE OS studio WebGL fallback',err)}}
reduced.addEventListener('change',()=>{if(reduced.matches){cancelAnimationFrame(frame);frame=0;visual.classList.remove('is-ready');status.textContent='REDUCED MOTION'}else{last=0;init();queue()}});
init();
}
