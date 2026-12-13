// Particle sculpture morphs between three MASCHINE OS symbols.
export function makeParticleSculpture(T,seed){
 const n=3600,rng=seed,position=new Float32Array(n*3),velocity=new Float32Array(n*3),targets=[new Float32Array(n*3),new Float32Array(n*3),new Float32Array(n*3)],color=new Float32Array(n*3);
 for(let i=0;i<n;i++){const k=i*3,a=rng()*Math.PI*2,b=rng()*Math.PI*2;
 // orbital intelligence, cube lattice, connected nodes
 const R=1.15+.37*Math.cos(b);targets[0].set([R*Math.cos(a),.37*Math.sin(b),R*Math.sin(a)],k);
 const face=i%6,u=(rng()-.5)*2.1,v=(rng()-.5)*2.1,sign=face%2?1:-1;targets[1].set(face<2?[sign*1.05,u,v]:face<4?[u,sign*1.05,v]:[u,v,sign*1.05],k);
 const branch=i%6,s=rng(),phi=branch*Math.PI/3,rr=.15+1.25*s;targets[2].set([Math.cos(phi)*rr+(rng()-.5)*.27,Math.sin(phi)*rr+(rng()-.5)*.27,(rng()-.5)*.5],k);
 position.set(targets[0].subarray(k,k+3),k);color.set([.65,.78,.88],k)}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(position,3));geo.setAttribute('color',new T.BufferAttribute(color,3));
 const mat=new T.PointsMaterial({vertexColors:true,size:.035,sizeAttenuation:true,transparent:true,opacity:.93,depthWrite:false});const points=new T.Points(geo,mat);let active=0;
 function setShape(i){if(i===active)return;active=i;for(let k=0;k<velocity.length;k++)velocity[k]+=(rng()-.5)*3}
 function update(dt,px,py,interact){const target=targets[active],drag=Math.exp(-dt*3.1);for(let i=0;i<n;i++){const k=i*3,x=position[k]-px*2,y=position[k+1]+py*1.5,d=Math.hypot(x,y);for(let axis=0;axis<3;axis++){const q=k+axis;let force=(target[q]-position[q])*10;if(interact&&d<.65&&axis<2)force+=(axis===0?x:y)/Math.max(.05,d)*(.65-d)*15;velocity[q]=(velocity[q]+force*dt)*drag;position[q]+=velocity[q]*dt}const speed=Math.min(1,Math.hypot(velocity[k],velocity[k+1],velocity[k+2])*.3);color[k]=.65+.35*speed;color[k+1]=.78+.22*speed;color[k+2]=.88+.12*speed}geo.attributes.position.needsUpdate=true;geo.attributes.color.needsUpdate=true;points.rotation.y+=dt*.15}
 return {points,setShape,update};
}
