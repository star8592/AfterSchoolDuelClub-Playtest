/**
 * R207 — pooled procedural campus swarm / debris / chain / eclipse VFX.
 *
 * Inspired by the batching and effect timelines in the MIT-licensed
 * iamtechartist/moth-lantern-game-vfx reference. Independent GLSL/WebGL
 * implementation to preserve the current Three.js WebGL renderer.
 * One draw call per active effect. Positions live in vertex shader: only
 * time, opacity and mode uniforms change each frame.
 * Never modifies combat rules, models, skeletons or camera.
 */
const MODE=Object.freeze({dream:1,papers:2,lamp:3,lightning:4,cosmic:5,chili:6,tidal:7,steam:8,tornado:9,volcano:10});
export const isCinematicMotif=motif=>Object.hasOwn(MODE,motif);
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{const t=clamp(x);return t*t*(3-2*t);};
export function createCinematicSwarmFX(THREE,root,{capacity=4,particles=144,reducedMotion=false}={}){
 const count=reducedMotion?Math.min(particles,72):particles;
 const geometry=new THREE.BufferGeometry();
 const xyz=new Float32Array(count*3),seed=new Float32Array(count);
 for(let i=0;i<count;i++){
  const a=i*2.3999632297, r=Math.sqrt((i+.5)/count);
  xyz[3*i]=Math.cos(a)*r;xyz[3*i+1]=((i*73)%149)/149;
  xyz[3*i+2]=Math.sin(a)*r;
  seed[i]=((i*167+23)%997)/997;
 }
 geometry.setAttribute('position',new THREE.BufferAttribute(xyz,3));
 geometry.setAttribute('aSeed',new THREE.BufferAttribute(seed,1));
 const vertex=`
 attribute float aSeed;
 uniform float uAge;
 uniform float uMode;
 uniform float uSize;
 uniform float uSpan;
 uniform float uDirection;
 varying float vLife;
 varying float vSeed;
 varying float vMode;
 void main(){
  float t=clamp(uAge,0.0,1.0);
  float a=aSeed*6.2831853;
  float r=length(position.xz);
  vec3 p=vec3(0.0);
  if(uMode<1.5){ // dream: animated moths gather into a moving cloak
   float spiral=a+uAge*10.0*(aSeed>.5?1.0:-1.0);
   float gather=smoothstep(0.0,0.32,t);
   float spread=smoothstep(0.68,1.0,t);
   float band=mix(1.65,0.55+0.18*r,gather)+spread*1.4;
   p=vec3(cos(spiral)*band,0.25+position.y*2.0+0.15*sin(spiral*2.0),
          sin(spiral)*band*0.72);
  }else if(uMode<2.5){ // papers: blown sheets form a breaking ribbon
   float ribbon=a*1.8+uAge*9.0;
   float arrive=smoothstep(0.05,0.70,t);
   float trail=uDirection*uSpan*(arrive-1.0);
   p=vec3(trail+cos(ribbon)*(0.35+1.05*r),0.35+position.y*1.7+0.7*sin(ribbon*0.6),
          sin(ribbon)*0.9+uAge*0.5);
  }else if(uMode<3.5){ // lamp: implosion, ignition, ember detonation
   float outward=smoothstep(0.16,0.64,t);
   float radius=mix(1.3*(1.0-t),2.8*outward,r);
   p=vec3(cos(a)*radius,1.0+sin(a*3.0)*radius*0.48, sin(a)*radius*0.55);
  }else if(uMode<4.5){ // chain: traveling zigzag electric filaments
   float along=fract(aSeed*13.0+uAge*1.7);
   float link=floor(aSeed*5.0);
   float lane=link-2.0;
   float edge=sin(along*3.14159265);
   p=vec3(uDirection*(along-1.0)*uSpan,1.12+edge*(0.2+lane*0.16)+
          sin(along*37.0+link*5.0)*0.19,
          edge*(lane*0.18+sin(along*31.0+link*7.0)*0.17));
  }else if(uMode<5.5){ // cosmic: the eclipse closes, then stars escape
   float close=1.0-smoothstep(0.0,0.55,t);
   float spread=smoothstep(0.57,1.0,t);
   float radius=0.56+1.7*close+spread*(0.8+1.35*r);
   float angle=a+uAge*2.1;
   p=vec3(cos(angle)*radius,1.15+sin(angle)*radius*0.75,position.y*0.7-0.35);
  }else if(uMode<6.5){ // chili: turbulent fire tongues rise from the ground
   float life=fract(position.y+t*1.75);
   float width=(1.0-life)*(.5+.55*r);
   p=vec3(cos(a+life*2.0)*width+.20*sin(life*12.0+a),.1+life*2.8,sin(a)*width);
  }else if(uMode<7.5){ // water: advancing curved breaker and falling spray
   float surge=smoothstep(.04,.65,t);
   float travel=uDirection*uSpan*(surge-1.0);
   float crest=sin(position.y*3.14159);
   p=vec3(travel+1.1*(position.y-.5),.12+1.7*crest+sin(a*2.0)*.18,sin(a)*1.2*r);
   p.y*=1.0-smoothstep(.58,.98,t)*.82;
  }else if(uMode<8.5){ // cold steam: fog crystals fan out and descend
   float drift=smoothstep(.05,.78,t);
   p=vec3(cos(a)*r*(.22+1.7*drift),.7+position.y*1.6-.8*t*t,sin(a)*r*(.22+1.3*drift));
  }else if(uMode<9.5){ // wind: conical vortex with individual debris trajectories
   float h=position.y;float spin=a+t*19.0+h*12.0;
   float width=.16+h*1.2;
   p=vec3(cos(spin)*width,0.12+h*2.9,sin(spin)*width);
  }else{ // volcano: ballistic fragments, not an expanding halo
   float flight=max(0.0,t-.10)*1.1;
   float speed=1.0+2.0*r;
   p=vec3(cos(a)*speed*flight,.45+(2.7+position.y*2.0)*flight-3.4*flight*flight,sin(a)*speed*flight);
  }
  float envelope=smoothstep(0.0,0.12,t)*(1.0-smoothstep(0.72,1.0,t));
  vLife=envelope*(0.66+0.34*sin(aSeed*27.0+uAge*90.0));
  vSeed=aSeed;vMode=uMode;
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  gl_Position=projectionMatrix*mv;
  // Make the silhouette legible in the existing wide arena. A small point
  // budget is still cheaper than thousands of overlapping luminous sprites.
  float sizeMode=uMode<1.5?1.35:uMode<2.5?1.20:uMode>4.5?0.85:0.95;
  // Cap luminous sprite footprint: 24px instead of 32px cuts the
  // worst-case blended fragment area by ~44% without reducing particle count.
  gl_PointSize=clamp(uSize*sizeMode*(0.65+0.45*aSeed)*22.0/max(1.0,-mv.z),3.0,24.0);
 }`;
 const fragment=`
 precision highp float;
 uniform vec3 uColor;
 uniform float uOpacity;
 varying float vLife;
 varying float vSeed;
 varying float vMode;
 uniform float uAge;
 void main(){
  vec2 p=gl_PointCoord-0.5;
  // Most motifs are radially bounded. Reject square-corner fragments before
  // the motif-specific sin/exp work; papers retain their full sheet corners.
  if(vMode<1.5 || vMode>4.5) { if(dot(p,p)>0.245) discard; }
  float d=length(p);
  float core=exp(-26.0*d*d);
  float shape=core;
  if(vMode<1.5){
   float flap=0.10+0.12*abs(sin(uAge*39.0+vSeed*23.0));
   float dx=abs(p.x)-flap;
   float dy=p.y-0.12*abs(p.x);
   float wing=exp(-65.0*dx*dx-45.0*dy*dy);
   float body=exp(-260.0*p.x*p.x-24.0*p.y*p.y);
   shape=max(body,wing*0.92);
  }else if(vMode<2.5){
   float angle=vSeed*6.28318+uAge*7.0;
   vec2 q=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*p;
   float width=0.11+0.10*abs(sin(uAge*18.0+vSeed*19.0));
   shape=(1.0-smoothstep(width,width+0.05,abs(q.x)))*(1.0-smoothstep(0.22,0.28,abs(q.y)));
   float ink=step(0.35,fract(q.y*15.0))*step(abs(q.x),width*.72);
   shape*=0.75+0.25*ink;
  }else if(vMode<3.5){
   shape=max(core,exp(-45.0*p.x*p.x-12.0*p.y*p.y)*0.65);
  }else if(vMode<4.5){
   shape=max(core,exp(-18.0*p.x*p.x-85.0*p.y*p.y)*0.80);
  }else if(vMode<5.5){
   float cross=exp(-220.0*p.x*p.x-14.0*p.y*p.y)+exp(-14.0*p.x*p.x-220.0*p.y*p.y);
   shape=max(core*0.85,cross*0.7);
  }else if(vMode<6.5){
   float w=.16*(1.0-clamp(p.y+.5,0.0,1.0))+.035;
   shape=exp(-p.x*p.x/(w*w))*smoothstep(-.5,-.24,p.y)*(1.0-smoothstep(.18,.48,p.y));
  }else if(vMode<7.5){
   shape=exp(-35.0*p.x*p.x-8.0*p.y*p.y)*(1.0-smoothstep(.38,.5,d));
  }else if(vMode<8.5){
   float angle=atan(p.y,p.x);float crystal=abs(cos(angle*3.0));
   shape=(1.0-smoothstep(.26,.48,d))*max(core*.5,smoothstep(.80,.99,crystal));
  }else if(vMode<9.5){
   shape=exp(-9.0*p.x*p.x-110.0*p.y*p.y)*(1.0-smoothstep(.35,.49,abs(p.x)));
  }else{
   shape=(1.0-smoothstep(.28,.47,abs(p.x)+abs(p.y)*.8));
  }
  float alpha=shape*vLife*uOpacity;
  if(alpha<0.01)discard;
  vec3 rgb=uColor*(0.68+0.52*core);
  if(vMode>1.5&&vMode<2.5){
   // Dark printed lines on parchment, not another luminous white square.
   float a=vSeed*6.28318+uAge*7.0;
   vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*p;
   float ink=step(0.78,fract(q.y*15.0))*step(abs(q.x),0.09);
   rgb=mix(rgb,vec3(0.15,0.11,0.08),ink*0.8);
  }
  if(vMode>5.5&&vMode<6.5)rgb=mix(vec3(.85,.12,.015),vec3(1.0,.85,.24),core);
  if(vMode>6.5&&vMode<7.5)rgb=mix(vec3(.08,.38,.73),vec3(.62,.94,1.0),core);
  if(vMode>9.5)rgb=mix(vec3(.34,.08,.025),vec3(1.0,.39,.04),core);
  gl_FragColor=vec4(rgb,alpha);
 }`;
 const signatureColors={dream:'#b5b7ff',papers:'#f3e1b2',lamp:'#ffab52',lightning:'#c6a5ff',cosmic:'#8fc9ff',chili:'#ff6b26',tidal:'#5bb8ee',steam:'#c6efff',tornado:'#c8e2ce',volcano:'#ff7733'};
 const slots=Array.from({length:capacity},()=>{
  const uniforms={uAge:{value:0},uMode:{value:1},uSize:{value:reducedMotion?8:15},
   uOpacity:{value:0},uColor:{value:new THREE.Color('#ffc891')},
   uSpan:{value:3.44},uDirection:{value:1}};
  const material=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,
   uniforms,transparent:true,depthWrite:false,depthTest:true,
   blending:THREE.AdditiveBlending});
  const mesh=new THREE.Points(geometry,material);
  mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=15;
  root.add(mesh);
  return {mesh,uniforms,inUse:false,mode:null};
 });
 let emitted=0,released=0,skipped=0;
 function start(motif,worldPosition,color,{sourceX=worldPosition.x-3.44}={}){
  const mode=MODE[motif];
  if(!mode)return null;
  const slot=slots.find(s=>!s.inUse);
  if(!slot){skipped++;return null;}
  slot.inUse=true;slot.mode=motif;slot.mesh.visible=true;
  slot.mesh.position.set(worldPosition.x,worldPosition.y,worldPosition.z);
  slot.uniforms.uMode.value=mode;
  const distance=worldPosition.x-sourceX;
  slot.uniforms.uSpan.value=Math.max(0.15,Math.abs(distance));
  slot.uniforms.uDirection.value=distance<0?-1:1;
  slot.uniforms.uColor.value.set(signatureColors[motif]||color);
  slot.mesh.material.blending=(['dream','papers','tidal','steam','tornado','volcano'].includes(motif))?THREE.NormalBlending:THREE.AdditiveBlending;
  slot.uniforms.uOpacity.value=0;
  slot.uniforms.uAge.value=0;
  emitted++;return slot;
 }
 function update(slot,elapsed,duration){
  if(!slot||!slot.inUse)return;
  const t=clamp(elapsed/duration);
  slot.uniforms.uAge.value=t;
  slot.uniforms.uOpacity.value=ease(t/.14)*(1-ease((t-.75)/.25))*(reducedMotion?.60:.94);
 }
 function release(slot){
  if(!slot||!slot.inUse)return;
  slot.inUse=false;slot.mesh.visible=false;slot.mode=null;
  slot.uniforms.uOpacity.value=0;released++;
 }
 function dispose(){
  slots.forEach(s=>{release(s);s.mesh.removeFromParent();s.mesh.material.dispose();});
  geometry.dispose();
 }
 return {start,update,release,dispose,
  get stats(){return{capacity,particlesPerEffect:count,drawCallsPerActiveEffect:1,
   active:slots.filter(s=>s.inUse).length,emitted,released,skipped};}};
}
