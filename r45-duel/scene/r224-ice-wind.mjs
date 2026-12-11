// Distinct physical silhouettes: faceted ice and a twisted moving funnel.
// Preallocated shared meshes; no per-cast geometry/material construction.
export function createIceWindFX(T,root,{capacity=4,reducedMotion=false}={}){
 const n=reducedMotion?9:18,radial=reducedMotion?16:28,levels=reducedMotion?8:16;
 const iceGeo=new T.CylinderGeometry(0,.25,1,5,1,false);
 const vortexGeo=new T.CylinderGeometry(1,.18,1,radial,levels,true);
 vortexGeo.translate(0,.5,0);
 const dummy=new T.Object3D(),colors=[0x8ce7ff,0xd5f6ff,0x569ed9];
 const slots=Array.from({length:capacity},()=>{
  const iceMat=new T.MeshPhongMaterial({color:0xa8e7ff,emissive:0x153e68,shininess:75,transparent:true,opacity:0,depthWrite:false,flatShading:true});
  const ice=new T.InstancedMesh(iceGeo,iceMat,n);ice.instanceMatrix.setUsage(T.DynamicDrawUsage);ice.frustumCulled=false;ice.visible=false;
  for(let i=0;i<n;i++)ice.setColorAt(i,new T.Color(colors[i%3]));
  const uniforms={age:{value:0},alpha:{value:0}};
  const windMat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
   vertexShader:`uniform float age;varying vec2 vUv;void main(){vUv=uv;vec3 p=position;float phase=p.y*8.-age*18.;float r=.72+.27*sin(phase);p.xz*=r;float a=age*12.+p.y*3.;p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;p.x+=.32*p.y*p.y*sin(age*5.);p.y*=2.9;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
   fragmentShader:`uniform float age,alpha;varying vec2 vUv;void main(){float y=vUv.y;float streak=.5+.5*sin(vUv.x*50.+y*31.-age*35.);float cloud=.5+.5*sin(vUv.x*17.-y*13.+age*11.);float edge=smoothstep(0.,.12,y)*(1.-smoothstep(.84,1.,y));float a=edge*alpha*(.15+.6*pow(streak,3.)+.19*cloud);vec3 col=mix(vec3(.19,.48,.55),vec3(.88,1.,.98),pow(streak,2.));gl_FragColor=vec4(col,a);}`});
  const wind=new T.Mesh(vortexGeo,windMat);wind.frustumCulled=false;wind.visible=false;
  root.add(ice,wind);return {ice,wind,iceMat,windMat,uniforms,active:false,kind:null,serial:0};
 });
 let emitted=0,released=0,skipped=0;
 function start(kind,position,serial=0){
  if(kind!=='ice'&&kind!=='wind')return null;
  const s=slots.find(x=>!x.active);if(!s){skipped++;return null}
  s.active=true;s.kind=kind;s.serial=serial;s.ice.position.copy(position);s.wind.position.copy(position);
  s.ice.visible=kind==='ice';s.wind.visible=kind==='wind';emitted++;return s;
 }
 function update(s,elapsed,duration){
  if(!s?.active)return;
  const t=Math.max(0,Math.min(1,elapsed/duration));
  const fade=Math.min(1,t/.15)*Math.min(1,(1-t)/.25);
  if(s.kind==='wind'){
   s.uniforms.age.value=elapsed;s.uniforms.alpha.value=fade*(reducedMotion?.48:.67);
   s.wind.scale.set(.65+.58*Math.min(1,t/.3),.74+.26*Math.min(1,t/.3),.65+.58*Math.min(1,t/.3));
   return;
  }
  for(let i=0;i<n;i++){
   const a=i*2.39996+(s.serial%7)*.21,r=.25+.78*(i%7)/6;
   const rise=Math.min(1,Math.max(0,(t-(i%5)*.025)/.27));
   const shatter=Math.max(0,(t-.63)/.37);
   const h=(.65+1.45*((i*13)%n)/n)*rise;
   dummy.position.set(Math.cos(a)*(r+shatter*.9),h*.48+shatter*.22,Math.sin(a)*(r+shatter*.9));
   dummy.rotation.set(.18*Math.sin(a)+shatter*a,.65*a,.28*Math.cos(a)+shatter*.9);
   dummy.scale.set((.55+(i%3)*.15)*(1-.65*shatter),Math.max(.001,h*(1-.7*shatter)),(.55+(i%3)*.15)*(1-.65*shatter));
   dummy.updateMatrix();s.ice.setMatrixAt(i,dummy.matrix);
  }
  s.ice.instanceMatrix.needsUpdate=true;s.iceMat.opacity=fade*.86;
 }
 function release(s){if(!s?.active)return;s.active=false;s.ice.visible=false;s.wind.visible=false;s.kind=null;released++;}
 return {start,update,release,dispose(){for(const s of slots){release(s);s.ice.removeFromParent();s.wind.removeFromParent();s.iceMat.dispose();s.windMat.dispose()}iceGeo.dispose();vortexGeo.dispose()},get stats(){return {capacity,active:slots.filter(s=>s.active).length,emitted,released,skipped,iceInstances:n,windTriangles:radial*levels*2,drawsPerEffect:1,activeKinds:slots.filter(s=>s.active).map(s=>s.kind)}}};
}
