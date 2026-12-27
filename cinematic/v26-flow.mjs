// Original MASCHINE OS CPU fluid solver: semi-Lagrangian advection + Jacobi pressure projection.
export class FlowField{
 constructor(w=144,h=88){this.w=w;this.h=h;this.n=w*h;for(const k of ['u','v','r','g','b','tu','tv','tr','tg','tb','p','q','div'])this[k]=new Float32Array(this.n)}
 sample(a,x,y){const w=this.w,h=this.h;x=Math.max(0,Math.min(w-1.001,x));y=Math.max(0,Math.min(h-1.001,y));const ix=x|0,iy=y|0,dx=x-ix,dy=y-iy,i=iy*w+ix;return (a[i]*(1-dx)+a[i+1]*dx)*(1-dy)+(a[i+w]*(1-dx)+a[i+w+1]*dx)*dy}
 inject(x,y,dx,dy,color,radius=6){const {w,h}=this;const x0=Math.max(1,Math.floor(x-radius*2)),x1=Math.min(w-2,Math.ceil(x+radius*2)),y0=Math.max(1,Math.floor(y-radius*2)),y1=Math.min(h-2,Math.ceil(y+radius*2));for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){const f=Math.exp(-((i-x)**2+(j-y)**2)/(radius*radius)),k=j*w+i;this.u[k]=Math.max(-8,Math.min(8,this.u[k]+dx*f));this.v[k]=Math.max(-8,Math.min(8,this.v[k]+dy*f));this.r[k]=Math.min(4,this.r[k]+color[0]*f);this.g[k]=Math.min(4,this.g[k]+color[1]*f);this.b[k]=Math.min(4,this.b[k]+color[2]*f)}}
 advect(src,dst,u,v,dt,decay){const {w,h}=this;for(let j=0;j<h;j++)for(let i=0;i<w;i++){const k=j*w+i;dst[k]=this.sample(src,i-u[k]*dt,j-v[k]*dt)*decay}}
 boundaries(){const {w,h,u,v}=this;for(let x=0;x<w;x++){v[x]=0;v[(h-1)*w+x]=0}for(let y=0;y<h;y++){u[y*w]=0;u[y*w+w-1]=0}}
 step(dt=1){const {w,h}=this;this.advect(this.u,this.tu,this.u,this.v,dt,.986);this.advect(this.v,this.tv,this.u,this.v,dt,.986);[this.u,this.tu]=[this.tu,this.u];[this.v,this.tv]=[this.tv,this.v];this.boundaries();const {u,v,div}=this;div.fill(0);this.p.fill(0);this.q.fill(0);
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const k=y*w+x;div[k]=.5*(u[k+1]-u[k-1]+v[k+w]-v[k-w])}
 for(let t=0;t<14;t++){const p=this.p,q=this.q;for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const k=y*w+x;q[k]=(p[k-1]+p[k+1]+p[k-w]+p[k+w]-div[k])*.25}[this.p,this.q]=[q,p]}
 const p=this.p;for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const k=y*w+x;u[k]-=.5*(p[k+1]-p[k-1]);v[k]-=.5*(p[k+w]-p[k-w])}this.boundaries();
 for(const [a,b] of [['r','tr'],['g','tg'],['b','tb']]){this.advect(this[a],this[b],u,v,dt,.995);[this[a],this[b]]=[this[b],this[a]]}}
 paint(out){for(let i=0;i<this.n;i++){const k=i*4;const r=this.r[i],g=this.g[i],b=this.b[i];out[k]=Math.min(255,17+236*(1-Math.exp(-r)));out[k+1]=Math.min(255,19+236*(1-Math.exp(-g)));out[k+2]=Math.min(255,32+223*(1-Math.exp(-b)));out[k+3]=255}}
 reset(){for(const k of ['u','v','r','g','b','tu','tv','tr','tg','tb','p','q','div'])this[k].fill(0)}
}
