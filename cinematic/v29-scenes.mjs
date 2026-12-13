// Original procedural scenes. No Lusion models, textures or proprietary bundles.
import {makeBodies,stepBodies} from './v29-physics.mjs';
export function createV29Scenes(T,scene,material){
const group=new T.Group();scene.add(group);const bodies=makeBodies();const objects=[];const blue=new T.MeshPhysicalMaterial({color:0x2844f2,metalness:.18,roughness:.22,clearcoat:1,clearcoatRoughness:.14});const pearl=new T.MeshPhysicalMaterial({color:0xe9edff,metalness:.25,roughness:.24,clearcoat:1});const silver=new T.MeshPhysicalMaterial({color:0x92a6e5,metalness:.82,roughness:.19,clearcoat:1});
const geo=new T.CapsuleGeometry(.145,.52,8,18);
for(let i=0;i<bodies.length;i++){const o=new T.Group(),mat=[blue,pearl,silver][i%3];for(let a=0;a<3;a++){const m=new T.Mesh(geo,mat);if(a===0)m.rotation.z=Math.PI/2;if(a===2)m.rotation.x=Math.PI/2;o.add(m)}o.scale.setScalar(.85+(i%4)*.13);group.add(o);objects.push(o)}
const about=new T.Group();scene.add(about);about.visible=false;
const glass=new T.MeshPhysicalMaterial({color:0xabbcff,metalness:.12,roughness:.12,clearcoat:1,iridescence:.45,iridescenceIOR:1.35,envMapIntensity:1.6});
const core=new T.Mesh(new T.IcosahedronGeometry(.83,4),glass);about.add(core);
const ringGeo=new T.TorusGeometry(1.35,.105,18,120);const rings=[];for(let i=0;i<5;i++){const r=new T.Mesh(ringGeo,i%2?silver:blue);r.rotation.set(i*.62,i*.48,i*.12);r.scale.setScalar(1+i*.11);about.add(r);rings.push(r)}
const points=[];for(let i=0;i<36;i++){const a=i*2.399963,z=1-2*(i+.5)/36,r=Math.sqrt(1-z*z),m=new T.Mesh(new T.SphereGeometry(.055,8,8),pearl);m.position.set(r*Math.cos(a)*2.1,z*2.1,r*Math.sin(a)*2.1);about.add(m);points.push(m)}
return {group,about,update(dt,t,px,py,active,wide,which,progress,hold){group.visible=which==='home';about.visible=which==='about';const scale=wide?1:.73;group.scale.setScalar(scale);about.scale.setScalar(scale);const x=wide?2.45:0,y=wide?0:1.0;group.position.set(x,y,0);about.position.set(x,y,0);if(which==='home'){stepBodies(bodies,dt*(hold?.25:1),{x:px*4-x,y:-py*3-y,active},t);objects.forEach((m,i)=>{const b=bodies[i];m.position.set(b.x,b.y,b.z);m.rotation.set(t*.17+b.phase,t*.13+b.phase*.7,Math.sin(t*.3+b.phase)*.7)});group.rotation.y=progress*.4}else if(which==='about'){about.rotation.y=t*.22+progress*.45;about.rotation.x+=(py*.3-about.rotation.x)*.04;rings.forEach((r,i)=>{r.rotation.z=t*(.1+i*.035)+i*.12});core.scale.setScalar(1+Math.sin(t*1.4)*.045)}}};
}
