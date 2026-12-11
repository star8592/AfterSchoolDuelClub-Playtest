// A fixed pool of deforming surfaces, in addition to the sparse spray/embers.
// All deformation and color animation runs in the vertex/fragment shaders.
export function createElementalSurfaces(THREE,root,{capacity=4,reducedMotion=false}={}){
 const nx=reducedMotion?12:24,ny=reducedMotion?6:12,layers=3;
 const positions=[],uvs=[],layer=[],indices=[];
 for(let k=0;k<layers;k++){
  const base=positions.length/3;
  for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
   positions.push(x/nx-.5,y/ny,0);uvs.push(x/nx,y/ny);layer.push(k);
  }
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
   const a=base+y*(nx+1)+x,b=a+1,c=a+nx+1,d=c+1;
   indices.push(a,b,c,b,d,c);
  }
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
 geometry.setAttribute('aLayer',new THREE.Float32BufferAttribute(layer,1));
 geometry.setIndex(indices);
 const vertex=`
 attribute float aLayer;
 uniform float uAge,uMode,uDirection;
 varying vec2 vUv;varying float vLayer;varying float vMode;varying float vAge;
 void main(){
  float u=uv.x*2.-1.,v=uv.y,t=uAge,k=aLayer;
  vec3 p;
  if(uMode<1.5||uMode>2.5){
   // Three intersecting tapered flame sheets. Bend and flare vertically.
   float width=(1.-v)*(.68+.18*sin(t*18.+k*2.))+ .035;
   float bend=.22*v*sin(v*8.-t*19.+k*2.);
   float a=k*1.04719755;
   float h=v*(2.55+.40*sin(u*4.-t*20.+k));
   if(uMode>2.5){float launch=smoothstep(.02,.3,t);h*=.35+1.15*launch*(1.-.65*smoothstep(.56,1.,t));width*=.65+.8*v; bend+=.35*v*sin(k*2.1+t*4.);}
   p=vec3((u*width+bend)*cos(a),h,(u*width+bend)*sin(a));
  }else{
   // A curved breaker rolls over itself, three layered water sheets.
   float theta=v*2.65;
   float spread=sin(v*3.14159);
   float surge=smoothstep(.04,.62,t);
   float collapse=1.-.76*smoothstep(.63,.99,t);
   p=vec3(uDirection*(.55*(cos(theta)-1.)+2.1*(surge-1.)+.12*k)+u*.42,
    .08+collapse*(1.48*spread+.12*sin(u*9.+t*19.+k)),
    u*(1.03+.16*spread)*(1.-.1*k));
  }
  vUv=uv;vLayer=k;vMode=uMode;vAge=t;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`;
 const fragment=`
 precision highp float;
 uniform float uOpacity;
 varying vec2 vUv;varying float vLayer;varying float vMode;varying float vAge;
 void main(){
  float u=abs(vUv.x*2.-1.),v=vUv.y,t=vAge;
  float alpha;vec3 c;
  if(vMode<1.5||vMode>2.5){
   float twist=.12*sin(v*16.-t*25.+vLayer*1.7);
   float edge=1.-smoothstep(.48+.23*sin(v*9.-t*17.),.97,u+twist);
   float tongue=.5+.5*sin(v*19.-t*27.+vUv.x*8.);
   alpha=edge*(1.-smoothstep(.66,1.,v))*(.52+.48*tongue);
   c=mix(vec3(.94,.045,.008),vec3(1.,.66,.035),pow(1.-v,1.8)*(1.-u*.7));
   if(vMode>2.5){float crust=smoothstep(.58,.83,sin(v*27.-t*19.+vUv.x*14.));c=mix(c,vec3(.18,.042,.015),crust*.72);}
  }else{
   float foam=smoothstep(.73,.94,v+.08*sin(vUv.x*22.-t*21.+vLayer));
   float ripple=.5+.5*sin(v*31.-t*30.+sin(vUv.x*12.));
   alpha=(1.-smoothstep(.78,1.,u))*(.18+.4*foam+.16*ripple);
   c=mix(vec3(.025,.28,.61),vec3(.72,.96,1.),max(foam,.32*ripple));
  }
  alpha*=uOpacity;
  if(alpha<.015)discard;
  gl_FragColor=vec4(c,alpha);
 }`;
 const slots=Array.from({length:capacity},()=>{
  const uniforms={uAge:{value:0},uMode:{value:1},uDirection:{value:1},uOpacity:{value:0}};
  const mat=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms,side:THREE.DoubleSide,transparent:true,depthWrite:false});
  const mesh=new THREE.Mesh(geometry,mat);mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=14;root.add(mesh);
  return {mesh,uniforms,active:false};
 });
 let emitted=0,released=0,skipped=0;
 function start(motif,position,direction=1){
  if(!['chili','tidal','volcano'].includes(motif))return null;
  const s=slots.find(x=>!x.active);if(!s){skipped++;return null;}
  s.active=true;s.mesh.visible=true;s.mesh.position.copy(position);
  s.uniforms.uMode.value=motif==='tidal'?2:motif==='volcano'?3:1;s.uniforms.uDirection.value=direction;
  s.uniforms.uAge.value=0;s.uniforms.uOpacity.value=0;
  s.mesh.material.blending=THREE.NormalBlending;
  emitted++;return s;
 }
 function update(s,elapsed,duration){
  if(!s?.active)return;
  const t=Math.min(1,Math.max(0,elapsed/duration));s.uniforms.uAge.value=t;
  s.uniforms.uOpacity.value=Math.min(1,t/.13)*Math.min(1,(1-t)/.3)*(reducedMotion?.65:.9);
 }
 function release(s){if(!s?.active)return;s.active=false;s.mesh.visible=false;released++;}
 function dispose(){for(const s of slots){release(s);s.mesh.removeFromParent();s.mesh.material.dispose();}geometry.dispose();}
 return {start,update,release,dispose,get stats(){return {capacity,triangles:indices.length/3,drawCallsPerActiveEffect:1,active:slots.filter(s=>s.active).length,emitted,released,skipped};}};
}
