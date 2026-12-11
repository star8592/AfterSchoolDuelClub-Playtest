// Pooled deterministic forked lightning: one triangle ribbon per branch,
// white core and violet corona in a single shader/mesh, no new lights.
export function createElectricArcFX(THREE,root,{capacity=4,reducedMotion=false}={}){
 const branches=reducedMotion?5:6,segments=reducedMotion?12:24,vertices=branches*segments*6;
 const slots=Array.from({length:capacity},()=>{
  const positions=new Float32Array(vertices*3),uv=new Float32Array(vertices*2);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  for(let i=0;i<vertices;i+=6)uv.set([-1,0,1,0,-1,1,1,0,1,1,-1,1],i*2);
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  const uniforms={opacity:{value:0},seed:{value:0}};
  const m=new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
   vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
   fragmentShader:'varying vec2 vUv;uniform float opacity;uniform float seed;void main(){float d=abs(vUv.x);float core=exp(-13.0*d*d);float glow=exp(-3.0*d*d);vec3 c=mix(vec3(.33,.25,1.),vec3(.92,.99,1.),core);gl_FragColor=vec4(c,(.36*glow+.64*core)*opacity);}'});
  const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=16;root.add(mesh);
  return {mesh,g,m,positions,uniforms,a:new Float32Array(3),c:new Float32Array(3),active:false,sourceX:0,targetX:0,y:0,z:0,serial:0,tick:-1};
 });
 let emitted=0,released=0,skipped=0,lastAnchor=null,tracked=0;
 const noise=(n)=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)-.5;};
 function start({sourceX,targetX,y=1.15,z=0,sourceY=y,sourceZ=z,targetY=y,targetZ=z,serial=0,targetUid=null,targets=null,resolve=null,arrivalSec=.46}){
  const s=slots.find(x=>!x.active);if(!s){skipped++;return null;}
  const initial=targets?.length?targets.slice(0,5):[{x:targetX,y:targetY,z:targetZ,uid:targetUid}];
  Object.assign(s,{active:true,sourceX,sourceY,sourceZ,targets:initial,resolve,arrivalSec,serial,tick:-1,progress:0});
  lastAnchor={serial,source:[sourceX,sourceY,sourceZ],target:[initial[0].x,initial[0].y,initial[0].z],targetUid:initial[0].uid??null,targetUids:initial.map(x=>x.uid).filter(Boolean),progress:0};s.mesh.visible=true;s.uniforms.opacity.value=0;emitted++;return s;
 }
 function update(s,elapsed,duration){
  if(!s?.active)return;
  const t=Math.max(0,Math.min(1,elapsed/duration));
  const tick=Math.floor(elapsed*(reducedMotion?12:24));
  const flicker=.88+.12*Math.sin(tick*2.9+s.serial);
  s.uniforms.opacity.value=Math.min(1,t/.08)*Math.min(1,(1-t)/.28)*flicker;
  if(tick===s.tick)return;s.tick=tick;
  if(s.resolve){
   const next=s.resolve();
   if(next?.source){s.sourceX=next.source.x;s.sourceY=next.source.y;s.sourceZ=next.source.z;tracked++;}
   // Preserve the initial destination of a removed unit until the effect expires.
   if(next?.targets?.length){
    for(let k=0;k<s.targets.length;k++){
     const old=s.targets[k],current=next.targets.find(x=>old.uid?x.uid===old.uid:!x.uid);
     if(current)s.targets[k]=current;
    }
    // The scene may reconcile a newly summoned unit after the spell event.
    // Adopt authoritative late UID anchors, never keep the anonymous fallback
    // as an extra target once genuine unit anchors are available.
    const real=next.targets.filter(x=>x.uid);
    if(real.length){
     if(!s.targets.some(x=>x.uid)&&!next.targets.some(x=>!x.uid))s.targets.length=0;
     for(const x of real)if(!s.targets.some(old=>old.uid===x.uid)&&s.targets.length<5)s.targets.push(x);
    }
   }
  }
  const progress=Math.min(1,elapsed/s.arrivalSec);
  s.progress=progress;
  lastAnchor={serial:s.serial,source:[s.sourceX,s.sourceY,s.sourceZ],target:[s.targets[0].x,s.targets[0].y,s.targets[0].z],
   targetUid:s.targets[0].uid??null,targetUids:s.targets.map(x=>x.uid).filter(Boolean),progress};
  let p=0;
  const a=s.a,c=s.c,first=s.targets[0];
  function point(b,i,out){
   const u=i/segments,real=b<s.targets.length;
   const target=real?s.targets[b]:first;
   // Real branches fork from a shared trunk; decorative branches remain local.
   const fork=b===0?0:real?.35:.12+(b%4)*.15;
   const end=real?1:Math.min(1,fork+.22+(b%3)*.12);
   const q=Math.max(0,Math.min(1,(progress-fork)/(end-fork)));
   const t=u*q;
   const fx=s.sourceX+(first.x-s.sourceX)*fork,fy=s.sourceY+(first.y-s.sourceY)*fork,fz=s.sourceZ+(first.z-s.sourceZ)*fork;
   const ex=real?target.x:s.sourceX+(first.x-s.sourceX)*end;
   const ey=real?target.y:s.sourceY+(first.y-s.sourceY)*end;
   const ez=real?target.z:s.sourceZ+(first.z-s.sourceZ)*end;
   const wave=Math.sin(t*Math.PI);
   const jag=wave*noise(i+b*31+tick*13+s.serial)*.32;
   const diverge=real?0:wave*(.42+b*.09)*(b%2?1:-1);
   out[0]=fx+(ex-fx)*t;out[1]=fy+(ey-fy)*t+jag+diverge;
   out[2]=fz+(ez-fz)*t+wave*noise(b*19+i+tick)*.24;
   if(progress<=fork){out[0]=s.sourceX;out[1]=s.sourceY;out[2]=s.sourceZ;}
  }
  for(let b=0;b<branches;b++){
   point(b,0,a);
   for(let i=0;i<segments;i++){
    point(b,i+1,c);const width=b===0?.205:.115;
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
 function release(s){if(!s?.active)return;s.active=false;s.mesh.visible=false;s.uniforms.opacity.value=0;s.resolve=null;s.targets=null;released++;}
 return {start,update,release,dispose(){for(const s of slots){release(s);s.mesh.removeFromParent();s.g.dispose();s.m.dispose();}},get stats(){return {capacity,branches,segments,active:slots.filter(s=>s.active).length,emitted,released,skipped,lastAnchor,tracked,drawCallsPerActiveEffect:1};}};
}
