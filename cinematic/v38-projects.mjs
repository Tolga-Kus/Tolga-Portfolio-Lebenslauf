// Original MASCHINE OS project sculptures, visual simulations only.
export const PROJECT_IDS=['logistik','office','sales','shop','social','web','dev','automation','production','control'];
export function makeProject(T,id){
 const group=new T.Group(), moving=[],signals=[];
 const metal=new T.MeshStandardMaterial({color:0x54758b,metalness:.7,roughness:.27});
 const snow=new T.MeshStandardMaterial({color:0xd9e8ef,metalness:.13,roughness:.35});
 const dark=new T.MeshStandardMaterial({color:0x1e3547,metalness:.45,roughness:.32});
 const accent=new T.MeshStandardMaterial({color:0x8be4ff,emissive:0x268eb9,emissiveIntensity:.75,roughness:.28});
 const glass=new T.MeshPhysicalMaterial({color:0xa3cbdf,metalness:.1,roughness:.17,clearcoat:1,transparent:true,opacity:.66});
 const boxGeo=new T.BoxGeometry(1,1,1),sphereGeo=new T.SphereGeometry(1,12,8),cylGeo=new T.CylinderGeometry(1,1,1,12);
 const mesh=(g,m,x=0,y=0,z=0,sx=1,sy=sx,sz=sx,parent=group)=>{const a=new T.Mesh(g,m);a.position.set(x,y,z);a.scale.set(sx,sy,sz);parent.add(a);return a};
 const box=(x,y,z,sx,sy,sz,m=snow,p=group)=>mesh(boxGeo,m,x,y,z,sx,sy,sz,p);
 const ball=(x,y,z,r,m=accent,p=group)=>mesh(sphereGeo,m,x,y,z,r,r,r,p);
 const cyl=(x,y,z,r,ht,m=metal,p=group)=>mesh(cylGeo,m,x,y,z,r,ht,r,p);
 const bar=(a,b,r=.045,m=metal,p=group)=>{const from=new T.Vector3(...a),to=new T.Vector3(...b),v=to.clone().sub(from);const o=cyl(0,0,0,r,v.length(),m,p);o.position.copy(from.add(to).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return o};
 const ring=(x,y,z,r,m=metal,p=group)=>mesh(new T.TorusGeometry(r,.045,8,36),m,x,y,z,1,1,1,p);
 const sub=(x=0,y=0,z=0)=>{const p=new T.Group();p.position.set(x,y,z);group.add(p);return p};
 const track=(obj,fn)=>moving.push({obj,fn});
 const light=(x,y,z,r=.06)=>{const o=ball(x,y,z,r);signals.push(o);return o};
 const base=()=>{box(0,-.84,0,3.8,.12,2.1,dark);box(0,-.75,0,3.65,.06,1.98,snow);for(let i=0;i<5;i++)box(-1.45+i*.72,-.71,1,.43,.025,.035,accent)};
 base();
 if(id==='logistik'){
  for(const x of [-1.4,1.4]){for(const z of [-.7,.1])for(const dx of [-.26,.26])box(x+dx,.08,z,.07,1.6,.07,metal);for(let l=0;l<3;l++){box(x,-.51+l*.49,-.3,.65,.065,.91,metal);for(let k=0;k<2;k++)box(x+(k-.5)*.29,-.34+l*.49,-.3,.24,.25,.44,k%2?snow:glass)}}
  box(0,-.33,0,1.65,.14,.56,dark);for(let n=0;n<10;n++){const roller=cyl(-.76+n*.168,-.22,0,.065,.55,metal);roller.rotation.x=Math.PI/2;track(roller,(o,t)=>{o.rotation.y=t*1.6})}
  const cargo=box(0,-.02,0,.32,.32,.36,snow);track(cargo,(o,t,s)=>{o.position.x=-.67+1.34*((t*.24+s*.2)%1)});
  for(const x of [-.36,.36])box(x,.24,0,.07,1.05,.07,metal);box(0,.78,0,.78,.09,.13,accent);light(0,.88,0);
 }else if(id==='office'){
  const desk=sub(0,-.07,0);box(0,-.48,0,3.2,.12,1.35,metal,desk);
  for(const x of [-1.35,1.35])box(x,-.67,0,.09,.38,1.1,dark,desk);
  box(-.33,.25,-.36,1.66,1.01,.12,dark,desk);box(-.33,.25,-.285,1.49,.86,.025,glass,desk);box(-.33,-.33,-.36,.12,.27,.12,metal,desk);box(-.33,-.45,-.32,.48,.06,.37,metal,desk);
  for(let i=0;i<5;i++){box(-.76,.53-i*.13,-.26,.46+(i%3)*.14,.033,.016,accent,desk)}
  box(-.33,-.38,.29,1.04,.055,.34,snow,desk);
  for(let a=0;a<3;a++)for(let k=0;k<9;k++)box(-.78+k*.112,-.345,.19+a*.1,.079,.014,.068,dark,desk);
  for(let n=0;n<4;n++){const p=sub(1.02,.04+n*.13,.09);box(0,0,0,.67,.06,.45,snow,p);box(0,.034,.02,.4,.014,.035,metal,p);track(p,(o,t,s)=>{o.position.y=.04+n*.13+.035*Math.sin(t*2+n+s)})}
 }else if(id==='sales'){
  const levels=[1.55,1.23,.9,.57];for(let i=0;i<4;i++){const o=mesh(new T.CylinderGeometry(levels[i]*.72,levels[i]*.43,.34,6,1,true),i%2?glass:metal,0,.79-i*.42,0);o.rotation.y=i*.4;track(o,(m,t)=>{m.rotation.y=t*.15+i*.4})}
  for(let i=0;i<11;i++){const p=ball(0,0,0,.065);track(p,(o,t,s)=>{const v=(i/11+t*.22)%1,a=i*2.4+t;o.position.set((1-v)*.95*Math.cos(a),1.2-v*1.65,(1-v)*.95*Math.sin(a))})}
  for(let i=0;i<4;i++)box(-1.4+i*.35,-.68,1,.18,.1+i*.11,.15,accent);
 }else if(id==='shop'){
  for(let i=0;i<3;i++){const x=-1.05+i*1.05,p=sub(x,.05,-.2);box(0,0,0,.73,.85,.77,i===1?glass:snow,p);box(0,0,.39,.11,.86,.02,metal,p);box(0,.44,0,.11,.02,.78,metal,p);box(.18,.12,.41,.26,.16,.02,dark,p);track(p,(o,t,s)=>{o.position.y=.05+.055*Math.sin(t*1.5+i+s)})}
  const cart=sub(0,-.49,.66);box(0,.13,0,1.1,.07,.45,metal,cart);for(const x of [-.51,.51])box(x,.29,0,.055,.28,.45,metal,cart);for(const x of [-.38,.38]){const wheel=cyl(x,-.02,0,.12,.11,dark,cart);wheel.rotation.x=Math.PI/2;}track(cart,(o,t)=>{o.position.x=.5*Math.sin(t*.6)});
 }else if(id==='social'){
  for(let i=0;i<3;i++){const p=sub(-1.05+i*1.05,.17,-.12+Math.abs(i-1)*.2);p.rotation.y=(i-1)*-.25;box(0,0,0,.73,1.49,.12,dark,p);box(0,0,.067,.65,1.33,.025,glass,p);box(0,.37,.09,.54,.42,.022,i===1?accent:metal,p);for(let l=0;l<4;l++)box(-.02,-.04-l*.11,.09,.46-(l%2)*.12,.038,.018,snow,p);const pulse=ball(0,-.55,.09,.061,accent,p);track(pulse,(o,t)=>{o.scale.setScalar(.061*(1+.25*Math.sin(t*2+i)))})}
  for(let i=0;i<12;i++){const p=ball(0,0,0,.04);track(p,(o,t)=>{const a=i/12*Math.PI*2+t*.25;o.position.set(1.7*Math.cos(a),.65+.24*Math.sin(a*2),.65*Math.sin(a))})}
 }else if(id==='web'){
  for(let i=0;i<3;i++){const p=sub((i-1)*.66,.25+(2-i)*.08,(i-1)*.33);box(0,0,0,1.9,1.28,.085,i===2?dark:metal,p);box(0,.49,.055,1.73,.17,.025,snow,p);for(let k=0;k<3;k++)ball(-.73+k*.13,.49,.08,.037,accent,p);box(-.43,.05,.058,.69,.52,.025,glass,p);for(let k=0;k<4;k++)box(.36,.22-k*.15,.06,.72-(k%2)*.17,.052,.025,accent,p);track(p,(o,t,s)=>{o.position.y=.25+(2-i)*.08+.05*Math.sin(t+i+s);o.rotation.y=.07*Math.sin(t*.6+i)})}
 }else if(id==='dev'){
  const chip=sub(0,.18,0);box(0,0,0,1.61,.3,1.35,dark,chip);box(0,.18,0,1.27,.09,1.07,metal,chip);box(0,.24,0,.83,.035,.68,accent,chip);
  for(let i=0;i<8;i++){const x=-.68+i*.19;for(const z of [-.84,.84])box(x,-.04,z,.064,.13,.32,snow,chip)}
  for(let i=0;i<6;i++)for(const x of [-.99,.99])box(x,-.04,-.48+i*.19,.28,.13,.06,snow,chip);
  for(let i=0;i<4;i++){const r=ring(0,.43+i*.15,0,.58+i*.12,i%2?accent:metal);r.rotation.x=Math.PI/2;track(r,(o,t)=>{o.rotation.z=t*(.3+i*.08)})}
  track(chip,(o,t,s)=>{o.rotation.y=t*.23;o.position.y=.18+.06*Math.sin(t+s)});
 }else if(id==='automation'){
  const pts=[[-1.42,.0,0],[-.65,.65,-.26],[.18,.13,0],[.9,.65,-.3],[1.43,0,0],[-.12,-.42,.6]];
  const edges=[[0,1],[1,2],[2,3],[3,4],[2,5],[5,4]];
  pts.forEach((v,i)=>{const p=sub(...v);box(0,0,0,.39,.39,.39,i===2?accent:metal,p);const r=ring(0,0,.23,.26,accent,p);track(r,(o,t)=>{o.rotation.z=t*.4+i})});
  edges.forEach(([a,b],i)=>{bar(pts[a],pts[b],.035,metal);const p=ball(0,0,0,.08);track(p,(o,t,s)=>{const q=(t*.35+i*.16+s*.11)%1;o.position.set(...pts[a].map((v,k)=>v+(pts[b][k]-v)*q))})});
 }else if(id==='production'){
  const p=sub(0,.25,0);box(-.18,0,0,1.26,.81,.8,dark,p);box(-.18,.45,0,.6,.11,.48,metal,p);
  for(let i=0;i<3;i++){const lens=cyl(.52+i*.15,0,0,.38-i*.045,.23,i===2?glass:metal,p);lens.rotation.z=Math.PI/2}
  const r=ring(.97,0,0,.28,accent,p);r.rotation.y=Math.PI/2;track(r,(o,t)=>{o.rotation.z=t*.55});
  box(-.1,-.48,0,.31,.16,.3,metal,p);for(let i=0;i<3;i++){const a=i*Math.PI*2/3;bar([0,-.23,0],[.8*Math.cos(a),-.72,.7*Math.sin(a)],.045,metal)}
  track(p,(o,t)=>{o.rotation.y=.25*Math.sin(t*.8);o.rotation.z=.04*Math.sin(t*.6)});
 }else if(id==='control'){
  const hub=ball(0,.2,0,.41,accent);track(hub,(o,t)=>{o.rotation.y=t*.5});
  for(let i=0;i<3;i++){const r=ring(0,.2,0,.64+i*.31,i%2?metal:accent);r.rotation.set(.5+i*.68,.4*i,0);track(r,(o,t)=>{o.rotation.z=t*(.18+i*.06)})}
  for(let i=0;i<7;i++){const a=i/7*Math.PI*2;const p=sub(1.45*Math.cos(a),-.32,1.02*Math.sin(a));box(0,0,0,.31,.56,.27,metal,p);light(1.45*Math.cos(a),.02,1.02*Math.sin(a));bar([0,.2,0],[1.45*Math.cos(a),-.13,1.02*Math.sin(a)],.024,snow)}
 }
 return {group,update(t,step){for(const a of moving)a.fn(a.obj,t,step);for(let i=0;i<signals.length;i++)signals[i].visible=(Math.floor(t*2)+i+step)%5!==0;accent.emissiveIntensity=.45+step*.16+.12*Math.sin(t*2);group.rotation.y=.1*Math.sin(t*.28+step*.5)}};
}
