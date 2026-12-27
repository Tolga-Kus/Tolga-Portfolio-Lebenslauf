// Original implementation based on the publicly documented visual principle, no Igloo assets.
export function makeTransition(T,renderer){
 const a=new T.WebGLRenderTarget(1,1,{depthBuffer:true,type:T.HalfFloatType}),b=new T.WebGLRenderTarget(1,1,{depthBuffer:true,type:T.HalfFloatType});
 const scene=new T.Scene(),camera=new T.Camera(),geometry=new T.PlaneGeometry(2,2);
 const uniforms={a:{value:a.texture},b:{value:b.texture},p:{value:0},time:{value:0}};
 const material=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,toneMapped:true,
 vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`uniform sampler2D a,b;uniform float p,time;varying vec2 vUv;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){vec2 uv=vUv;float jag=noise(uv*vec2(22.,8.))*.075+noise(uv*vec2(130.,90.))*.027;
 float edge=uv.y+.16*(uv.x-.5)+jag;float cut=mix(-.24,1.3,p);float d=edge-cut;
 float mask=1.-smoothstep(-.012,.012,d);float band=1.-smoothstep(0.,.135,abs(d));
 float shift=(hash(floor(uv*vec2(42.,65.)))-.5)*.045*band;vec2 q=vec2(shift,.014*band);
 vec2 pa=clamp(uv+vec2(0.,p*.065)+q,0.,1.),pb=clamp(uv-vec2(0.,(1.-p)*.065)-q,0.,1.);
 vec3 ca=texture2D(a,pa).rgb,cb=texture2D(b,pb).rgb;vec3 c=mix(ca,cb,mask);
 float chroma=band*.011;c.r=mix(texture2D(a,clamp(pa+vec2(chroma,0.),0.,1.)).r,texture2D(b,clamp(pb+vec2(chroma,0.),0.,1.)).r,mask);
 c.b=mix(texture2D(a,clamp(pa-vec2(chroma,0.),0.,1.)).b,texture2D(b,clamp(pb-vec2(chroma,0.),0.,1.)).b,mask);
 c=mix(c,vec3(.76,.87,.94),band*.32+noise(uv*vec2(240.,170.))*band*.15);
 float vignette=smoothstep(.22,.74,length(uv-.5));c*=1.-vignette*.105;c+=(hash(floor(uv*vec2(1440.,900.))+floor(time*13.))-.5)*.018;
 gl_FragColor=vec4(max(c,vec3(0.)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});const quad=new T.Mesh(geometry,material);quad.frustumCulled=false;scene.add(quad);
 return {resize(w,h){a.setSize(Math.max(1,w),Math.max(1,h));b.setSize(Math.max(1,w),Math.max(1,h))},
 render(world,from,to,p,t){uniforms.p.value=p;uniforms.time.value=t;renderer.setRenderTarget(a);renderer.render(world,from);renderer.setRenderTarget(b);renderer.render(world,to);renderer.setRenderTarget(null);renderer.render(scene,camera)},dispose(){a.dispose();b.dispose();geometry.dispose();material.dispose()}};
}
