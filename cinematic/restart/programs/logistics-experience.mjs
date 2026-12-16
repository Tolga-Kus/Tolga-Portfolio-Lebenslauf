// Reuse the published, pure RampenControl implementation. No network or persistence.
import {demoRows,summarize,exportCsv} from '../programs/ramp-register.mjs';
const $=id=>document.getElementById(id);
const source=demoRows(),data=summarize(source);
const buttons=[...document.querySelectorAll('[data-dock]')];
let index=0;
function render(){
 const row=data.rows[index],target=Number($('target').value);
 const gain=r=>Math.max(0,r.waitMinutes-target);
 $('delivery-id').textContent=row.id;$('delay').textContent=(row.delayMinutes>0?'+':'')+row.delayMinutes+' Min.';
 $('wait').textContent=row.waitMinutes+' Min.';$('handling').textContent=row.handlingMinutes+' Min.';
 $('recommendation').textContent=row.waitMinutes>=30?'Prüfhinweis: Wartezeit ab 30 Minuten. Rampenbelegung und Personalplanung untersuchen.':'Wartezeit unter 30 Minuten. Ablauf dokumentieren.';
 $('target-value').textContent=String(target);$('gain').textContent=gain(row)+' Min.';
 $('count').textContent=data.count;$('late').textContent=data.late;$('total-wait').textContent=data.totalWait+' Min.';
 $('total-gain').textContent=data.rows.reduce((n,r)=>n+gain(r),0)+' Min.';
 for(const [i,b] of buttons.entries())b.setAttribute('aria-pressed',String(i===index));
}
for(const [i,b] of buttons.entries())b.addEventListener('click',()=>{index=i;render();});
$('target').addEventListener('input',render);
$('export').addEventListener('click',()=>{
 const url=URL.createObjectURL(new Blob(['\ufeff',exportCsv(source)],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='rampencontrol-erlebnisdemo.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 $('export-status').textContent='CSV-Ausgangsdaten zum Import in RampenControl bereitgestellt.';
});
render();

// Original procedural warehouse, powered by the site's locally vendored Three.js (MIT).
// No third-party models, external requests or render loop. The 2D controls stay available.
const hall=$('hall-3d'), hallButton=$('open-3d'), hallStatus=$('hall-status');
let hallView=null;
function createHall(T){
 let renderer=null, observer=null, scene=null;
 const geometry=new Set(), materials=new Set();
 const spot=new T.Vector2(), ray=new T.Raycaster(), trucks=[], lights=[];
 const dispose=()=>{observer?.disconnect();for(const g of geometry)g.dispose();for(const m of materials)m.dispose();renderer?.dispose();};
 try{
  renderer=new T.WebGLRenderer({canvas:hall,antialias:true,alpha:false});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.5));
  scene=new T.Scene();scene.background=new T.Color(0x101e2b);
  scene.fog=new T.Fog(0x101e2b,30,62);
  const camera=new T.PerspectiveCamera(42,1,0.1,100);
  camera.position.set(13,15,24);camera.lookAt(0,0,-1);
  scene.add(new T.HemisphereLight(0xddf7ff,0x29354a,2.1));
  const key=new T.DirectionalLight(0xdbfff8,2.35);key.position.set(-7,12,8);scene.add(key);
  const mat=(color,emissive=0)=>{const m=new T.MeshStandardMaterial({color,emissive,roughness:.72});materials.add(m);return m;};
  const floor=mat(0x273945), steel=mat(0x536e7c), dark=mat(0x172b37), stripe=mat(0x77c8b8), rubber=mat(0x111819), windowMat=mat(0x76adbb);
  function box(parent,x,y,z,w,h,d,m){
   const g=new T.BoxGeometry(w,h,d);geometry.add(g);
   const item=new T.Mesh(g,m);item.position.set(x,y,z);parent.add(item);return item;
  }
  box(scene,0,-.17,0,26,.32,23,floor);
  box(scene,0,2.9,-6.5,23,5.8,.5,dark);
  box(scene,0,5.8,-5.7,23,.4,2.8,steel);
  for(let n=0;n<3;n++){
   const x=(n-1)*6.8;
   box(scene,x,1.7,-6.11,4.4,3.3,.25,steel);
   box(scene,x-2.95,2.25,-5.7,.25,4.5,.4,steel);
   box(scene,x,0,-4,4.1,.08,4.5,dark);
   for(const side of [-1,1])box(scene,x+2.2*side,.025,1.2,.1,.041,12,stripe);
   const signal=mat(0x40656e,0x16353e);lights.push(signal);
   box(scene,x,4.1,-6,2.2,.18,.18,signal);
   const truck=new T.Group();truck.position.set(x,0,0);truck.userData.dock=n;scene.add(truck);trucks.push(truck);
   const paint=mat([0x6ab5cd,0x5da89b,0xe29d6b][n]);
   box(truck,0,1.4,-.33,2.62,1.78,4.15,mat(0xe4e9e9));
   box(truck,0,1.18,2.72,2.5,1.35,1.75,paint);
   box(truck,0,1.49,3.61,1.95,.59,.045,windowMat);
   box(truck,0,.39,.62,2.72,.35,6.1,dark);
   for(const side of [-1,1])for(const z of [-1.4,.33,2.66]){
    const g=new T.CylinderGeometry(.39,.39,.27,12);geometry.add(g);
    const wheel=new T.Mesh(g,rubber);wheel.position.set(side*1.35,.4,z);wheel.rotation.z=Math.PI/2;truck.add(wheel);
   }
  }
  function draw(){
   const w=Math.max(1,hall.clientWidth),h=Math.max(1,hall.clientHeight);
   renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.render(scene,camera);
  }
  function select(n){lights.forEach((light,i)=>{light.color.setHex(i===n?0xc0fcef:0x40656e);light.emissive.setHex(i===n?0x4ab79d:0x16353e);});draw();}
  function pick(event){
   const rect=hall.getBoundingClientRect();
   if(!rect.width||!rect.height)return;
   spot.set((event.clientX-rect.left)/rect.width*2-1,-((event.clientY-rect.top)/rect.height)*2+1);
   ray.setFromCamera(spot,camera);
   const hit=ray.intersectObjects(trucks,true)[0];if(!hit)return;
   let node=hit.object;while(node&&!Number.isInteger(node.userData.dock))node=node.parent;
   if(node)buttons[node.userData.dock].click();
  }
  observer=new ResizeObserver(draw);observer.observe(hall);
  hall.addEventListener('click',pick);
  return {select,dispose(){hall.removeEventListener('click',pick);dispose();}};
 }catch(error){dispose();throw error;}
}
function fallback(message){
 hallView?.dispose();hallView=null;hall.hidden=true;
 hallButton.setAttribute('aria-expanded','false');hallButton.hidden=true;hallStatus.textContent=message;
}
hallButton.hidden=false;
hallButton.addEventListener('click',async()=>{
 if(hallView){
  hall.hidden=!hall.hidden;hallButton.setAttribute('aria-expanded',String(!hall.hidden));
  if(!hall.hidden)hallView.select(index);
  hallButton.textContent=hall.hidden?'3D-Halle öffnen':'3D-Halle schließen';
  return;
 }
 hallButton.disabled=true;
 try{
  const T=await import('../cinematic-assets/vendor/three.module.js');
  hall.hidden=false;hallView=createHall(T);hallView.select(index);
  hallButton.textContent='3D-Halle schließen';
  hallButton.setAttribute('aria-expanded','true');
  hallStatus.textContent='3D-Halle geladen. Die Rampentasten darunter steuern dieselbe Auswahl.';
 }catch{fallback('3D ist auf diesem Gerät nicht verfügbar. Nutzen Sie die Rampentasten darunter.');}
 finally{hallButton.disabled=false;}
});
hall.addEventListener('webglcontextlost',event=>{event.preventDefault();fallback('Die 3D-Ansicht wurde unterbrochen. Der Rampen-Leitstand bleibt nutzbar.');});
const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
if(motion.matches)hallStatus.textContent='Die 3D-Ansicht startet nur auf Wunsch. Die Kamera bleibt ruhig.';
for(const button of buttons)button.addEventListener('click',()=>{if(hallView&&!hall.hidden)hallView.select(index);});
