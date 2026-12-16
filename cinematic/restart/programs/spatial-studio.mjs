import {spatialManifest,cameraTarget,roomAt,roomOrbitCamera} from './spatial-catalog.mjs';
const $=id=>document.getElementById(id);
const floor=$('floor'),room=$('room'),roof=$('roof'),light=$('light'),canvas=$('scene'),status=$('render-status'),open=$('open-room');
let engine=null;
const angle=$('angle'),angleLabel=$('angle-label');
function selection(){
 const level=Number(floor.value),id=room.value;
 $('selection').textContent=floor.selectedOptions[0].textContent+' · '+(id?roomAt(id).name:'Etagenübersicht');
 open.hidden=!id;
 if(id){const r=roomAt(id);open.href=r.route;open.textContent=r.action;}
 angle.disabled=!id;angleLabel.textContent=angle.value+'°';
 engine?.update(level,id||null,roof.checked,Number(light.value)/100,Number(angle.value));
}
for(const input of [floor,room,roof,light,angle])input.addEventListener('input',selection);
$('reset').addEventListener('click',()=>{floor.value='0';room.value='';roof.checked=true;light.value='80';angle.value='45';selection();});
selection();
try{
 const T=await import('../cinematic-assets/vendor/three.module.js');
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
 const scene=new T.Scene();scene.background=new T.Color(0x101b2a);
 const camera=new T.PerspectiveCamera(42,1,.1,100);
 const target=new T.Vector3(),desiredTarget=new T.Vector3(),desiredPosition=new T.Vector3();
 const sun=new T.DirectionalLight(0xffe6c6,2.4);sun.position.set(6,15,7);
 const ambient=new T.HemisphereLight(0xcbe6ff,0x263344,1.3);scene.add(sun,ambient);
 const floorGroups=[],roomMeshes=[];
 const box=(w,h,d,x,y,z,color,parent,opacity=1)=>{
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,roughness:.65,transparent:opacity<1,opacity}));
  mesh.position.set(x,y,z);parent.add(mesh);return mesh;
 };
 box(30,.15,26,0,-.24,0,0x233141,scene);
 for(const level of spatialManifest.floors){
  const g=new T.Group();g.position.y=level*spatialManifest.height;scene.add(g);floorGroups.push(g);
  box(10,.2,7,0,0,0,0x75889b,g);
  for(const r of spatialManifest.rooms){
   const tile=box(r.width,.12,r.depth,r.x,.18,r.z,r.color,g);
   roomMeshes.push({level,id:r.id,mesh:tile,base:r.color});
   box(1.7,.12,.8,r.x,.95,r.z,0x3e4655,g);
   for(const dx of [-.65,.65])box(.12,.7,.12,r.x+dx,.52,r.z,0x65717a,g);
   box(.65,.55,.65,r.x,.43,r.z+.65,0x202c3b,g);
  }
  for(const x of [-4.95,4.95])box(.10,2.8,7,x,1.5,0,0x91bacb,g,.20);
  box(10,2.8,.10,0,1.5,-3.45,0x91bacb,g,.20);
 }
 const top=box(10,.28,7,0,spatialManifest.floors.length*spatialManifest.height,0,0x607382,scene);
 let raf=0;const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const render=()=>{
  raf=0;const a=reduced.matches?1:.13;
  camera.position.lerp(desiredPosition,a);target.lerp(desiredTarget,a);camera.lookAt(target);
  renderer.render(scene,camera);
  if(camera.position.distanceTo(desiredPosition)>.015||target.distanceTo(desiredTarget)>.015)raf=requestAnimationFrame(render);
 };
 const request=()=>{if(!raf)raf=requestAnimationFrame(render);};
 function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();request();}
 engine={update(level,id,cut,day,azimuth){
  const p=roomOrbitCamera(level,id,azimuth);desiredPosition.fromArray(p.position);desiredTarget.fromArray(p.target);
  for(let i=0;i<floorGroups.length;i++)floorGroups[i].visible=!cut||i<=level;
  top.visible=!cut;
  for(const item of roomMeshes){item.mesh.material.color.setHex(item.base);item.mesh.material.emissive.setHex(item.level===level&&item.id===id?item.base:0);item.mesh.material.emissiveIntensity=.45;}
  scene.background.setRGB(.018+.15*day,.03+.18*day,.07+.22*day);
  sun.intensity=.12+2.6*day;ambient.intensity=.3+1.1*day;request();
 }};
 camera.position.fromArray(cameraTarget(0).position);target.fromArray(cameraTarget(0).target);
 canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();engine=null;if(raf)cancelAnimationFrame(raf);status.textContent='3D-Kontext verloren. Raumwahl und Links bleiben verfügbar.';});
 const ray=new T.Raycaster(),pointer=new T.Vector2();
 canvas.addEventListener('click',event=>{
  if(!engine)return;
  const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
  pointer.set((event.clientX-rect.left)/rect.width*2-1,-((event.clientY-rect.top)/rect.height)*2+1);
  ray.setFromCamera(pointer,camera);
  // Only tiles on exposed, selectable levels participate. Closed roof must be opened first.
  if(!roof.checked)return;
  const candidates=roomMeshes.filter(item=>item.level===Number(floor.value));
  const hit=ray.intersectObjects(candidates.map(item=>item.mesh),false)[0];
  if(hit){const item=candidates.find(x=>x.mesh===hit.object);if(item){room.value=item.id;selection();}}
 });
 const observer=new ResizeObserver(resize);observer.observe(canvas);
 window.addEventListener('pagehide',()=>{observer.disconnect();if(raf)cancelAnimationFrame(raf);renderer.dispose();},{once:true});
 selection();resize();status.textContent='3D-Geometrie geladen · Etagen, Räume und Beleuchtung steuerbar.';
}catch(error){status.textContent='3D-Ansicht auf diesem Gerät nicht verfügbar. Nutzen Sie die Raumwahl und die direkten Programmlinks.';}
