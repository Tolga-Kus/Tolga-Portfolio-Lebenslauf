
import {begin,advance,decide} from './v21-state.mjs';
const root=document.querySelector('#u20'), dialog=document.querySelector('#f21-dialog');
if(root&&dialog){
const data=JSON.parse(document.querySelector('#f21-data').textContent);
const byId=new Map(data.map(x=>[x.id,x]));
const q=s=>document.querySelector(s),qa=s=>[...document.querySelectorAll(s)];
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let selected=data[0].id,state=begin(selected),drawMap=null;
const buttons=qa('[data-f21-select]'), launch=q('#f21-launch'),go=q('#f21-go');
function select(id){if(!byId.has(id))return;selected=id;const item=byId.get(id);q('#f21-selected').textContent=String(data.indexOf(item)+1).padStart(2,'0')+' / '+item.station;go.href='#universe-'+id;launch.dataset.f21Mission=id;buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.f21Select===id)));drawMap?.(id);}
buttons.forEach(b=>b.addEventListener('click',()=>select(b.dataset.f21Select)));
const next=q('#f21-next'),review=q('#f21-review'),output=q('#f21-output'),logBox=q('#f21-log');
function log(text){const p=document.createElement('p');p.textContent=text;logBox.append(p);logBox.scrollTop=logBox.scrollHeight;}
function update(){const item=byId.get(state.id),s=state.status;
qa('#f21-phases li').forEach((el,i)=>{el.classList.toggle('active',i===state.phase&&s!=='complete');el.classList.toggle('done',i<state.phase||s==='complete');if(i===state.phase&&s!=='complete')el.setAttribute('aria-current','step');else el.removeAttribute('aria-current')});
review.hidden=s!=='review';output.hidden=s!=='complete';next.hidden=s==='review';
next.textContent=s==='complete'||s==='deferred'?'Mission wiederholen ↻':s==='ready'?'Auftrag beginnen →':'Nächster Schritt →';
q('#f21-question').textContent=item.review;q('#f21-result').textContent=item.result;q('#f21-benefit').textContent=item.benefit;
}
function reset(id){state=begin(id);const item=byId.get(id);q('#f21-station').textContent=item.station+' / BEISPIELAUFTRAG';q('#f21-dialog-title').textContent=item.title;q('#f21-input').textContent=item.input;q('#f21-back').href='#universe-'+id;logBox.replaceChildren();log('Bereit. Auftrag starten, um den Ablauf zu verfolgen.');update();}
function open(id){if(!byId.has(id))return;select(id);reset(id);if(typeof dialog.showModal==='function'){if(!dialog.open)dialog.showModal();next.focus();}else{location.hash='mos-lab';}}
qa('[data-f21-mission]').forEach(b=>b.addEventListener('click',()=>open(b.dataset.f21Mission)));
next.addEventListener('click',()=>{if(['complete','deferred'].includes(state.status)){reset(state.id);return;}const before=state;state=advance(state);if(state===before)return;const item=byId.get(state.id);const entries=['01 / INPUT · '+item.input,'02 / JARVIS · '+item.plan,'03 / AGENTEN · '+item.work+' · '+item.check,'04 / KONTROLLE · wartet auf deine Entscheidung.'];log(entries[state.phase]);update();if(state.status==='review')q('#f21-approve').focus();});
function decision(ok){const before=state;state=decide(state,ok);if(before===state)return;log(ok?'05 / ERGEBNIS · Demo-Freigabe dokumentiert; keine externe Aktion.':'04 / KONTROLLE · zurückgestellt; keine Aktion ausgeführt.');update();next.focus();}
q('#f21-approve').addEventListener('click',()=>decision(true));q('#f21-reject').addEventListener('click',()=>decision(false));q('#f21-back').addEventListener('click',()=>dialog.close());
const canvas=q('#f21-map');let started=false,visible=false;
async function startMap(){if(started||reduce.matches)return;started=true;try{
 const T=await import('./vendor/three.module.js');
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.4;
 const scene=new T.Scene();scene.background=new T.Color(0x080c14);scene.fog=new T.FogExp2(0x080c14,.018);
 const camera=new T.PerspectiveCamera(42,1,.1,150);camera.position.set(0,20,25);camera.lookAt(0,0,0);
 scene.add(new T.HemisphereLight(0xd0e7ff,0x151d2b,2.1));const l=new T.DirectionalLight(0xb9dbff,4.2);l.position.set(3,17,12);scene.add(l);const r=new T.DirectionalLight(0x7898ff,3);r.position.set(-15,8,-9);scene.add(r);
 const metal=new T.MeshStandardMaterial({color:0x43536a,metalness:.78,roughness:.27}),floor=new T.MeshStandardMaterial({color:0x0f1929,metalness:.4,roughness:.4}),glow=new T.MeshBasicMaterial({color:0x8bcaff});
 const box=(g,w,h,d,x,y,z,mat=metal)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);g.add(m);return m;};
 const disk=new T.Mesh(new T.CylinderGeometry(11,11,.5,80),floor);disk.position.y=-.3;scene.add(disk);
 const ring=(radius,y)=>{const o=new T.Mesh(new T.TorusGeometry(radius,.035,8,90),glow);o.rotation.x=-Math.PI/2;o.position.y=y;scene.add(o);};ring(10.3,0);ring(5.2,.02);
 const core=new T.Mesh(new T.IcosahedronGeometry(2.2,1),new T.MeshPhysicalMaterial({color:0x9dc6eb,metalness:.5,roughness:.18,clearcoat:1,flatShading:true}));core.position.y=2.8;scene.add(core);
 const wire=new T.Mesh(new T.IcosahedronGeometry(2.38,1),new T.MeshBasicMaterial({color:0xc2e6ff,wireframe:true,transparent:true,opacity:.35}));wire.position.copy(core.position);scene.add(wire);
 const nodes=[];
 data.forEach((item,i)=>{const a=i*Math.PI*2/data.length,group=new T.Group();group.position.set(Math.sin(a)*8.2,.1,Math.cos(a)*8.2);group.rotation.y=a+Math.PI;scene.add(group);
 const accent=new T.MeshStandardMaterial({color:0x8cbbec,emissive:0x37639a,emissiveIntensity:.3,metalness:.3,roughness:.28});const base=box(group,3.2,.32,2.8,0,.1,0,accent);base.userData.id=item.id;
 const labelCanvas=document.createElement('canvas');labelCanvas.width=256;labelCanvas.height=128;const lc=labelCanvas.getContext('2d');lc.fillStyle='#101b2c';lc.fillRect(0,0,256,128);lc.strokeStyle='#a9d8ff';lc.lineWidth=4;lc.strokeRect(4,4,248,120);lc.font='bold 64px Arial';lc.textAlign='center';lc.fillStyle='#d9edff';lc.fillText(String(i+1).padStart(2,'0'),128,86);const labelTexture=new T.CanvasTexture(labelCanvas);labelTexture.colorSpace=T.SRGBColorSpace;const label=new T.Sprite(new T.SpriteMaterial({map:labelTexture,depthTest:false}));label.scale.set(1.7,.85,1);label.position.set(0,2.4,0);group.add(label);
 if(i===0){for(let j=0;j<4;j++)box(group,.8,.8,.8,(j%2-.5)*1.1,.7+Math.floor(j/2)*.7,.1,metal)}
 else if(i===3||i===8){box(group,2.2,.35,1.5,0,.6,0,metal);box(group,1.3,1.3,.9,0,1.25,0,accent)}
 else if(i===4||i===5){for(let j=0;j<3;j++){box(group,.65,1.55,.14,(j-1)*.86,1.2,0,metal);box(group,.57,1.34,.04,(j-1)*.86,1.2,.09,accent)}}
 else if(i===7){for(let j=0;j<3;j++){const v=new T.Mesh(new T.OctahedronGeometry(.55),accent);v.position.set((j-1)*.8,1,.1);group.add(v)}}
 else{box(group,2.5,.15,1.3,0,.8,.2,metal);box(group,1.65,1.1,.12,0,1.45,-.3,metal);box(group,1.5,.95,.04,0,1.45,-.22,accent);box(group,.1,.55,.1,0,.7,-.3,metal)}
 const line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(0,.15,0),new T.Vector3(group.position.x,.15,group.position.z)]),new T.LineBasicMaterial({color:0x416b9a}));scene.add(line);
 group.traverse(o=>{if(o.isMesh||o.isSprite)o.userData.id=item.id});nodes.push({group,accent,id:item.id,angle:a});});
 const ray=new T.Raycaster(),pointer=new T.Vector2();let angle=0,target=0,frame=0;
 function render(){frame=0;if(!visible||reduce.matches)return;const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;if(renderer.domElement.width!==Math.floor(w*renderer.getPixelRatio())||renderer.domElement.height!==Math.floor(h*renderer.getPixelRatio())){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}const delta=target-angle;angle+=delta*.16;camera.position.set(Math.sin(angle)*20,20,Math.cos(angle)*20);camera.lookAt(0,.6,0);core.rotation.y=angle*.5;wire.rotation.y=-angle*.4;renderer.render(scene,camera);frame=0;if(Math.abs(delta)>.002)frame=requestAnimationFrame(render);}
 drawMap=id=>{const n=nodes.find(x=>x.id===id);if(!n)return;nodes.forEach(x=>{x.accent.emissiveIntensity=x.id===id?1.8:.22;x.group.scale.setScalar(x.id===id?1.12:1)});let delta=n.angle-angle;delta=Math.atan2(Math.sin(delta),Math.cos(delta));target=angle+delta;if(!frame&&visible)frame=requestAnimationFrame(render);};
 canvas.addEventListener('click',e=>{const b=canvas.getBoundingClientRect();pointer.set((e.clientX-b.left)/b.width*2-1,-((e.clientY-b.top)/b.height)*2+1);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(nodes.map(n=>n.group),true).find(h=>h.object.userData.id);if(hit)select(hit.object.userData.id)});
 addEventListener('resize',()=>{if(!frame&&visible)frame=requestAnimationFrame(render)},{passive:true});
 canvas.addEventListener('webglcontextlost',()=>{canvas.classList.remove('ready');drawMap=null;});
 canvas.classList.add('ready');drawMap(selected);
 }catch(e){canvas.classList.remove('ready');drawMap=null;}}
 if('IntersectionObserver' in window){const obs=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible){startMap();drawMap?.(selected)}},{rootMargin:'100px'});obs.observe(canvas);}else{visible=true;startMap();}
 reduce.addEventListener?.('change',()=>{canvas.classList.toggle('ready',Boolean(drawMap)&&!reduce.matches);if(!reduce.matches&&visible){startMap();drawMap?.(selected)}});
 select(selected);
}
