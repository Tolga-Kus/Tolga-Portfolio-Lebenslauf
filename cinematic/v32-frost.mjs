// Original MASCHINE OS frost/transition composite. One bounded full-screen pass.
export function frostComposite(T,renderer){
 const target=new T.WebGLRenderTarget(1,1,{depthBuffer:true,minFilter:T.LinearFilter,magFilter:T.LinearFilter,type:T.HalfFloatType});
 const scene=new T.Scene(),camera=new T.Camera(),material=new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:{image:{value:target.texture},time:{value:0},energy:{value:0},res:{value:new T.Vector2(1,1)}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`
 uniform sampler2D image;uniform float time;uniform float energy;uniform vec2 res;varying vec2 vUv;
 float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
 void main(){vec2 uv=vUv,center=uv-.5;float r=length(center);float wave=sin(r*25.-time*2.7)*exp(-r*2.)*energy*.004;vec2 d=center*(.002+energy*.014+wave);
 vec4 base=texture2D(image,clamp(uv,0.,1.));vec3 c=vec3(texture2D(image,clamp(uv+d,0.,1.)).r,base.g,texture2D(image,clamp(uv-d,0.,1.)).b);
 float edge=smoothstep(.22,.74,r);float n=hash(floor(uv*res)+floor(time*13.))-.5;
 c=mix(c,vec3(.69,.81,.9),edge*energy*.12);c*=1.-edge*.105;c+=n*.018;
 gl_FragColor=vec4(max(c,vec3(0.)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});const geometry=new T.PlaneGeometry(2,2),quad=new T.Mesh(geometry,material);quad.frustumCulled=false;scene.add(quad);
 return {resize(w,h){target.setSize(Math.max(1,w),Math.max(1,h));material.uniforms.res.value.set(w,h)},render(world,cam,t,e){material.uniforms.time.value=t;material.uniforms.energy.value=e;renderer.setRenderTarget(target);renderer.render(world,cam);renderer.setRenderTarget(null);renderer.render(scene,camera)},dispose(){target.dispose();material.dispose();geometry.dispose()}};
}
export function iceVeins(material){
 material.onBeforeCompile=shader=>{
 shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vIceLocal;').replace('#include <begin_vertex>','#include <begin_vertex>\nvIceLocal=position;');
 shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
 varying vec3 vIceLocal;
 float cell(vec3 p){vec3 a=abs(fract(p)-.5);return min(a.x,min(a.y,a.z));}
 `).replace('#include <color_fragment>',`#include <color_fragment>
 vec3 p=vIceLocal*3.4;vec3 warp=vec3(sin(p.y*1.7+p.z),sin(p.z*2.1-p.x),sin(p.x*1.4+p.y))*.27;
 float crack=1.-smoothstep(.013,.065,cell(p+warp));
 float frost=pow(.5+.5*sin(p.x*2.7+p.y*1.9+sin(p.z*3.2)),9.);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.94,.98),clamp(crack*.24+frost*.18,0.,.45));
 `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
 roughnessFactor=clamp(roughnessFactor+crack*.18+frost*.08,0.,1.);
 `);
 };
 material.customProgramCacheKey=()=> 'mos-ice-veins-v32';
 return material;
}
