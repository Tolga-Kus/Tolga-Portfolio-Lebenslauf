import * as THREE from 'three';
import Application from '../Application';

export default class PortfolioLabs {
  application: Application;
  group: THREE.Group;
  constructor(){
    this.application=new Application();
    this.group=new THREE.Group();
    this.group.name='MASCHINE OS / Personal Labs';
    this.application.scene.add(this.group);
    const targets: THREE.Object3D[]=[];
    const make=(name:string,subtitle:string,x:number,href:string,color:string)=>{
      const root=new THREE.Group();root.name=name;root.position.set(x,1450,650);
      const canvas=document.createElement('canvas');canvas.width=768;canvas.height=400;
      const ctx=canvas.getContext('2d')!;
      ctx.fillStyle='#101d23';ctx.fillRect(0,0,768,400);ctx.strokeStyle=color;ctx.lineWidth=7;ctx.strokeRect(12,12,744,376);
      ctx.fillStyle=color;ctx.font='bold 33px monospace';ctx.fillText('MASCHINE OS / LAB',38,67);
      ctx.fillStyle='#eef7f7';ctx.font='bold 44px sans-serif';ctx.fillText(name,38,151,692);
      ctx.font='25px sans-serif';ctx.fillText(subtitle,38,219,692);
      ctx.fillStyle=color;ctx.font='bold 31px monospace';ctx.fillText('ÖFFNEN  >',38,333);
      const texture=new THREE.CanvasTexture(canvas);texture.encoding=THREE.sRGBEncoding;
      const mesh=new THREE.Mesh(new THREE.PlaneGeometry(880,458),new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}));
      mesh.userData.href=href;root.add(mesh);targets.push(mesh);
      const frame=new THREE.Mesh(new THREE.BoxGeometry(910,490,28),new THREE.MeshBasicMaterial({color:0x263e48}));frame.position.z=-20;root.add(frame);
      this.group.add(root);
    };
    make('BEATBOX FUTURE LAB','Workshops / Rhythmus / Kreativität',-1900,'../lab/beatbox.html','#b7f176');
    make('ENGINEERING CAMPUS','Studium / Softwareentwicklung',1900,'../lab/studium.html','#82d7fa');
    const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
    let downX=0,downY=0;
    window.addEventListener('pointerdown',e=>{downX=e.clientX;downY=e.clientY});
    window.addEventListener('pointerup',e=>{
      if(e.button!==0||Math.hypot(e.clientX-downX,e.clientY-downY)>8)return;
      const el=e.target as HTMLElement;
      if(el.tagName!=='CANVAS')return;
      const r=el.getBoundingClientRect();if(!r.width||!r.height)return;
      pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);
      ray.setFromCamera(pointer,this.application.camera.instance);
      const hits=ray.intersectObjects(targets,false);
      if(hits.length){
        // Respect existing foreground geometry.
        const first=ray.intersectObjects(this.application.scene.children,true).find(h=>h.object.visible&&!(h.object as any).material?.transparent);
        if(first&&first.distance+10<hits[0].distance)return;
        location.assign(new URL(hits[0].object.userData.href,location.href).href);
      }
    });
    document.documentElement.dataset.portfolioLabs='2';
  }
}