// Pooled deterministic forked lightning: one triangle ribbon per branch,
// white core and violet corona in a single shader/mesh, no new lights.
export function createElectricArcFX(THREE,root,{capacity=4,reducedMotion=false}={}){
 const branches=reducedMotion?3:6,segments=24,vertices=branches*segments*6;
 const slots=Array.from({length:capacity},()=>{
  const positions=new Float32Array(vertices*3),uv=new Float32Array(vertices*2);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  for(let i=0;i<vertices;i+=6)uv.set([-1,0,1,0,-1,1,1,0,1,1,-1,1],i*2);
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  const uniforms={opacity:{value:0},seed:{value:0}};
  const m=new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
   vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
   fragmentShader:'varying vec2 vUv;uniform float opacity;uniform float seed;void main(){float d=abs(vUv.x);float core=exp(-24.0*d*d);float glow=exp(-3.2*d*d);vec3 c=mix(vec3(.28,.12,1.),vec3(.87,.97,1.),core);gl_FragColor=vec4(c,(.25*glow+.75*core)*opacity);}'});
  const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=16;root.add(mesh);
  return {mesh,g,m,positions,uniforms,a:new Float32Array(3),c:new Float32Array(3),active:false,sourceX:0,targetX:0,y:0,z:0,serial:0,tick:-1};
 });
 let emitted=0,released=0,skipped=0;
 const noise=(n)=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)-.5;};
 function start({sourceX,targetX,y=1.15,z=0,serial=0}){
  const s=slots.find(x=>!x.active);if(!s){skipped++;return null;}
  Object.assign(s,{active:true,sourceX,targetX,y,z,serial,tick:-1});s.mesh.visible=true;s.uniforms.opacity.value=0;emitted++;return s;
 }
 function update(s,elapsed,duration){
  if(!s?.active)return;
  const t=Math.max(0,Math.min(1,elapsed/duration));
  const tick=Math.floor(elapsed*(reducedMotion?12:24));
  const flicker=.75+.25*Math.sin(tick*2.9+s.serial);
  s.uniforms.opacity.value=Math.min(1,t/.08)*Math.min(1,(1-t)/.28)*flicker;
  if(tick===s.tick)return;s.tick=tick;
  let p=0;const span=s.targetX-s.sourceX;
  // Branches sprout from points along the full-length main bolt.
  const a=s.a,c=s.c;
  function point(b,i,out){
   const u=i/segments,begin=b===0?0:.12+(b%4)*.15,end=b===0?1:Math.min(1,begin+.22+(b%3)*.12);
   const x=s.sourceX+span*(begin+(end-begin)*u);
   const mainT=begin+(end-begin)*u;
   const main=Math.sin(mainT*3.14159)*(.15*noise(Math.round(mainT*segments)+tick*17+s.serial)+.1*Math.sin(mainT*21+tick));
   const diverge=b===0?0:Math.sin(u*3.14159)*(.42+b*.09)*(b%2?1:-1);
   const jag=(i===0||i===segments)?0:noise(i+b*31+tick*13+s.serial)*.23*Math.sin(u*3.14159);
   out[0]=x;out[1]=s.y+main+diverge+jag;out[2]=s.z+Math.sin(u*3.14159)*noise(b*19+i+tick)*.16;
  }
  for(let b=0;b<branches;b++){
   point(b,0,a);
   for(let i=0;i<segments;i++){
    point(b,i+1,c);const width=b===0?.105:.065;
    const dx=c[0]-a[0],dy=c[1]-a[1],len=Math.hypot(dx,dy)||1;
    const nx=-dy/len*width,ny=dx/len*width;
    const v=s.positions;
    const ax=a[0],ay=a[1],az=a[2],cx=c[0],cy=c[1],cz=c[2];
    v[p++]=ax-nx;v[p++]=ay-ny;v[p++]=az;
    v[p++]=ax+nx;v[p++]=ay+ny;v[p++]=az;
    v[p++]=cx-nx;v[p++]=cy-ny;v[p++]=cz;
    v[p++]=ax+nx;v[p++]=ay+ny;v[p++]=az;
    v[p++]=cx+nx;v[p++]=cy+ny;v[p++]=cz;
    v[p++]=cx-nx;v[p++]=cy-ny;v[p++]=cz;
    a.set(c);
   }
  }
  s.g.attributes.position.needsUpdate=true;
 }
 function release(s){if(!s?.active)return;s.active=false;s.mesh.visible=false;s.uniforms.opacity.value=0;released++;}
 return {start,update,release,dispose(){for(const s of slots){release(s);s.mesh.removeFromParent();s.g.dispose();s.m.dispose();}},get stats(){return {capacity,branches,segments,active:slots.filter(s=>s.active).length,emitted,released,skipped,drawCallsPerActiveEffect:1};}};
}
