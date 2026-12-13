// Original MASCHINE OS screen-space cursor distortion. Uses our tested flow solver.
import {FlowField} from './v26-flow.mjs';
export function createScreenPaint(T,renderer){
const field=new FlowField(80,48),bytes=new Uint8Array(field.n*4);
const flowTexture=new T.DataTexture(bytes,field.w,field.h,T.RGBAFormat,T.UnsignedByteType);flowTexture.minFilter=flowTexture.magFilter=T.LinearFilter;flowTexture.colorSpace=T.NoColorSpace;flowTexture.generateMipmaps=false;
const target=new T.WebGLRenderTarget(1,1,{depthBuffer:true,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
const scene=new T.Scene(),camera=new T.Camera(),geom=new T.PlaneGeometry(2,2);
const material=new T.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,uniforms:{image:{value:target.texture},flow:{value:flowTexture},amount:{value:.65}},
vertexShader:'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}',
fragmentShader:`uniform sampler2D image;uniform sampler2D flow;uniform float amount;varying vec2 vUv;
void main(){
vec2 p=vUv;vec2 v=(texture2D(flow,vec2(p.x,1.-p.y)).rg*255.-128.)/127.;
v.y=-v.y;vec2 d=v*.038*amount;
vec4 color=texture2D(image,clamp(p-d,0.,1.));
float edge=length(v)*.15;
vec3 rgb=mix(color.rgb,vec3(texture2D(image,clamp(p-d*1.13,0.,1.)).r,color.g,texture2D(image,clamp(p-d*.87,0.,1.)).b),min(.45,edge));
gl_FragColor=vec4(rgb,color.a);
#include <colorspace_fragment>
}`});
scene.add(new T.Mesh(geom,material));
let previous=null,accum=0,energy=0;
function encode(){for(let i=0;i<field.n;i++){const k=i*4;bytes[k]=Math.round(128+Math.max(-1,Math.min(1,field.u[i]/4))*127);bytes[k+1]=Math.round(128+Math.max(-1,Math.min(1,field.v[i]/4))*127);bytes[k+2]=0;bytes[k+3]=255}flowTexture.needsUpdate=true}
encode();
return {
 resize(w,h){target.setSize(Math.max(1,w),Math.max(1,h));previous=null},
 pointer(x,y){const X=Math.max(1,Math.min(field.w-2,x*field.w)),Y=Math.max(1,Math.min(field.h-2,y*field.h));if(previous){const dx=X-previous.x,dy=Y-previous.y;if(Math.hypot(dx,dy)>.1){field.inject(X,Y,Math.max(-5,Math.min(5,dx*.9)),Math.max(-5,Math.min(5,dy*.9)),[0,0,0],4);energy=1}}previous={x:X,y:Y}},
 resetPointer(){previous=null},reset(){field.reset();energy=0;previous=null;encode()},
 begin(w,h){renderer.setRenderTarget(target);renderer.setScissorTest(false);renderer.setViewport(0,0,w,h);renderer.clear()},
 finish(w,h,dt){accum+=dt;if(accum>=.033){if(energy>.002){field.step(Math.min(1.5,accum/.033));for(let i=0;i<field.n;i++){field.u[i]*=.94;field.v[i]*=.94}energy*=.94;encode()}else if(energy>0){field.reset();energy=0;encode()}accum=0}renderer.setRenderTarget(null);renderer.setScissorTest(false);renderer.setViewport(0,0,w,h);renderer.clear();renderer.render(scene,camera)},
 dispose(){target.dispose();flowTexture.dispose();geom.dispose();material.dispose()}
};
}
