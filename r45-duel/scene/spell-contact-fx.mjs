/**
 * R121 — target-anchored physical spell contact. Never mutates game rules.
 * Different geometries / movement envelopes for the fifteen elements,
 * deliberately not one recolored sphere. No third-party effect assets.
 */
import {ELEMENTS} from './spell-response-contract.mjs?v=r232.1';
const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t)};
export function createSpellContactFX(THREE,scene,{reducedMotion=false,flashBus=null}={}){
 const root=new THREE.Group();root.name='R121_Elemental_Real_Target_Contacts';
 scene.add(root);
 const active=[];const pool=[];const MAX=8,POOL_MAX=8;
 let poolHits=0,poolMisses=0,poolEvictions=0;
 // Stable scene light: dynamic light count must not vary on every hit.
 const sharedLight=flashBus?flashBus.channel('#ffffff',reducedMotion?1.6:2.3):new THREE.PointLight('#ffffff',0,reducedMotion?1.6:2.3,2);
 sharedLight.position.y=1.14;if(!flashBus)root.add(sharedLight);
 let spawned=0,expired=0,rejected=0,peak=0;
 function add(parent,geometry,color,opacity=.82,glow=false){
  const material=new THREE.MeshBasicMaterial({color,transparent:true,opacity,
   depthWrite:false,side:THREE.DoubleSide,
   blending:glow?THREE.AdditiveBlending:THREE.NormalBlending});
  const mesh=new THREE.Mesh(geometry,material);
  parent.add(mesh);mesh.userData.baseOpacity=opacity;
  return mesh;
 }
 function shardCloud(group,color,accent,n,shape='crystal'){
  const geom=shape==='flake'?new THREE.OctahedronGeometry(.14,0):
    shape==='leaf'?new THREE.ConeGeometry(.13,.48,5):
    shape==='rock'?new THREE.DodecahedronGeometry(.17,0):
    new THREE.TetrahedronGeometry(.15,0);
  const material=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,
   opacity:.85,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});
  const mesh=new THREE.InstancedMesh(geom,material,n);
  mesh.name='R234_Batched_Target_Shard_Cloud';mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const phases=new Float32Array(n),angles=new Float32Array(n),dummy=new THREE.Object3D();
  for(let i=0;i<n;i++){
   const a=i*Math.PI*2/n;angles[i]=a;phases[i]=i;
   dummy.position.set(Math.cos(a)*.34,.65+(.21*(i%4)),Math.sin(a)*.32);
   dummy.rotation.set(0,0,0);dummy.scale.setScalar(1);dummy.updateMatrix();
   mesh.setMatrixAt(i,dummy.matrix);
   mesh.setColorAt(i,new THREE.Color(i%2?color:accent));
  }
  mesh.instanceMatrix.needsUpdate=true;
  mesh.userData={role:'batched-shards',baseOpacity:.85,angles,phases,dummy};
  group.add(mesh);return mesh;
 }
 // Distinct 3D silhouettes and dynamics for each actual element, built
 // entirely from original geometry. The 32 pre-existing casting motifs
 // remain separate in magic-arsenal.mjs; this is the real TARGET payoff.
 function addElementForm(group,parts,element,color,accent,variant){
  // Repeated element silhouettes share one GPU draw per contact. Geometry is
  // normalized once; each shard keeps its own transform, phase and tint.
  if(element==='wood'||element==='wind'){
   const count=reducedMotion?2:4;
   const geometry=element==='wind'?new THREE.ConeGeometry(.055,.82,5):new THREE.CylinderGeometry(.055,.095,1,5);
   const material=new THREE.MeshBasicMaterial({color,transparent:true,
    opacity:element==='wind'?.60:.90,depthWrite:false,side:THREE.DoubleSide,
    blending:element==='wind'?THREE.AdditiveBlending:THREE.NormalBlending});
   const mesh=new THREE.InstancedMesh(geometry,material,count);
   mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
   const homes=new Float32Array(count*3),phases=new Float32Array(count),dummy=new THREE.Object3D();
   for(let i=0;i<count;i++){
    homes.set([0,.30+i*.36,0],i*3);phases[i]=i;
    const a=i*Math.PI*.5;dummy.position.set(Math.cos(a)*.34,.30+i*.36,Math.sin(a)*.34);dummy.rotation.set(.18,a,element==='wind'?.22:-.12);
    dummy.scale.set(1,1,1);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
    mesh.setColorAt(i,new THREE.Color(i%2?accent:color));
   }
   mesh.instanceMatrix.needsUpdate=true;
   mesh.userData={role:'batched-forms',form:element,homes,phases,dummy,baseOpacity:element==='wind'?.60:.90};
   group.add(mesh);parts.push(mesh);return;
  }
  let geometry,positions=[],scales=[],colors=[];
  const limit=reducedMotion?3:6;
  if(element==='fire'||element==='ice'){
   geometry=new THREE.ConeGeometry(1,1,element==='ice'?5:7);
   const count=limit;
   for(let i=0;i<count;i++){
    const a=(i+(element==='fire'?variant*.12:0))*Math.PI*2/count;
    positions.push([Math.cos(a)*.38,.70,Math.sin(a)*(element==='fire'?.25:.38)]);
    scales.push([element==='fire'?.16+(i%2)*.04:.13,
     element==='fire'?.56+(i%3)*.10:.75+(i%3)*.18,
     element==='fire'?.16+(i%2)*.04:.13]);
    colors.push(i%2?accent:color);
   }
  }else if(['water','absurd','shadow','earth','metal','mind'].includes(element)){
   geometry=element==='earth'?new THREE.DodecahedronGeometry(1,0):
    element==='metal'||element==='mind'?new THREE.OctahedronGeometry(1,0):
    new THREE.SphereGeometry(1,9,7);
   for(let i=0;i<limit;i++){
    const a=i*Math.PI*2/limit;
    positions.push([Math.cos(a)*(element==='earth'||element==='metal'?.49:.36),
     .52+(i%3)*.25,Math.sin(a)*(element==='earth'||element==='metal'?.33:.38)]);
    const r=element==='absurd'?.25:element==='shadow'?.20:.21;
    scales.push([r,r,r]);colors.push(i%2?accent:color);
   }
  }else if(element==='light'||element==='electric'){
   geometry=new THREE.CylinderGeometry(.04,.07,1,5);
   const count=element==='light'?limit:(reducedMotion?2:4);
   for(let i=0;i<count;i++){
    const a=i*Math.PI*2/count;
    positions.push([Math.cos(a)*(element==='light'?.36:.29),
     element==='light'?1.06+Math.sin(a)*.26:.95,
     Math.sin(a)*(element==='light'?.39:.29)]);
    scales.push([element==='light'?.7:.55,element==='light'?.88:.78,.7]);
    colors.push(element==='electric'?accent:i%2?accent:color);
   }
  }else if(element==='space'||element==='sound'){
   geometry=new THREE.BoxGeometry(1,1,1);
   const count=reducedMotion?2:5;
   for(let i=0;i<count;i++){
    const a=i*Math.PI*.25;
    const w=element==='space'?.12:.045,h=element==='space'?.55:.28+i*.14;
    positions.push([Math.cos(a)*.48,1.14+Math.sin(a)*.32,Math.sin(a)*.26]);
    scales.push([w,h,.06]);colors.push(i%2?accent:color);
   }
  }else if(element==='time'){
   geometry=new THREE.BoxGeometry(1,1,1);
   for(let i=0;i<14;i++){
    const tick=i<12,a=tick?i*Math.PI/6:0;
    positions.push(tick?[Math.sin(a)*.51,1.08+Math.cos(a)*.51,.13]:[0,1.20,.16]);
    const h=tick?(i%3===0?.15:.08):(i===12?.48:.30);
    scales.push([.03,h,.024]);colors.push(tick?(i%3===0?accent:color):accent);
   }
  }
  if(!geometry||!positions.length)return;
  const material=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,
   opacity:element==='shadow'?.24:element==='water'||element==='absurd'?.50:.82,
   depthWrite:false,side:THREE.DoubleSide,
   blending:['fire','light','electric','mind'].includes(element)?THREE.AdditiveBlending:THREE.NormalBlending});
  const mesh=new THREE.InstancedMesh(geometry,material,positions.length);
  mesh.name='R234_Batched_'+element+'_Contact_Forms';mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const homes=new Float32Array(positions.length*3),baseScales=new Float32Array(scales.length*3),phases=new Float32Array(positions.length),dummy=new THREE.Object3D();
  for(let i=0;i<positions.length;i++){
   homes.set(positions[i],i*3);baseScales.set(scales[i],i*3);phases[i]=i;
   dummy.position.set(...positions[i]);dummy.scale.set(...scales[i]);
   dummy.rotation.set(0,0,0);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
   mesh.setColorAt(i,new THREE.Color(colors[i]));
  }
  mesh.instanceMatrix.needsUpdate=true;
  mesh.userData={role:'batched-forms',form:element,homes,baseScales,phases,dummy,baseOpacity:material.opacity};
  group.add(mesh);parts.push(mesh);
 }
 function play(signature,anchor,now=0,{kind='host',compact=false}={}){
  const element=ELEMENTS[signature?.element];
  if(!element||!Number.isFinite(now)||!anchor||!Number.isFinite(anchor.x)||
     !Number.isFinite(anchor.y)||!Number.isFinite(anchor.z)){
   rejected++;return false;
  }
  const variant=[...String(signature.signature||signature.id)].reduce(
    (v,c)=>(v*31+c.charCodeAt(0))%997,7)%17;
  const poolKey=[signature.element,signature.id,variant,kind,compact?1:0].join(':');
  const cachedIndex=pool.findIndex(item=>item.poolKey===poolKey);
  if(cachedIndex>=0){
   const cached=pool.splice(cachedIndex,1)[0];
   cached.group.traverse(object=>{
    const base=object.userData.r234BaseTransform;if(!base)return;
    object.position.copy(base.position);object.rotation.copy(base.rotation);
    object.scale.copy(base.scale);object.visible=base.visible;
    if(object.material&&Number.isFinite(base.opacity))object.material.opacity=base.opacity;
   });
   cached.group.position.set(anchor.x,anchor.y,anchor.z);
   cached.group.visible=true;root.add(cached.group);
   cached.started=now;cached.duration=reducedMotion?.46:
    signature.element==='ice'||signature.element==='time'?1.02:.82;
   cached.target=kind;active.push(cached);poolHits++;spawned++;
   while(active.length>MAX)disposeOne(active.shift());
   peak=Math.max(peak,active.length);
   return true;
  }
  poolMisses++;
  const group=new THREE.Group();group.name='R121_CONTACT_'+signature.element+'_'+signature.id;
  group.position.set(anchor.x,anchor.y,anchor.z);root.add(group);
  const color=element.color;const accent=new THREE.Color(color).lerp(new THREE.Color(0xffffff),.53);
  const parts=[];
  let shape='crystal';
  if(['fire','wood','wind'].includes(signature.element))shape='leaf';
  if(['water','ice','sound','time','mind','space'].includes(signature.element))shape='flake';
  if(['earth','absurd','shadow'].includes(signature.element))shape='rock';
  const count=compact?(reducedMotion?2:3):reducedMotion?5:signature.element==='electric'?11:8;
  // The stable card signature drives individualized burst phase/shape.
  const shards=shardCloud(group,color,accent,count,shape);
  shards.userData.angles=Float32Array.from(shards.userData.angles,a=>a+variant*.047);
  parts.push(shards);
  if(!compact)addElementForm(group,parts,signature.element,color,accent,variant);
  if(signature.element==='electric'){
   for(let i=0;i<4;i++){
    const pts=[[-.34,1.8,-.05],[-.1+(i%2)*.11,1.36,.04],[.20,1.15,-.1],[.07,.72,.12]];
    const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(
      pts.map(p=>new THREE.Vector3(...p))),
     new THREE.LineBasicMaterial({color,transparent:true,opacity:.9,
       depthWrite:false,blending:THREE.AdditiveBlending}));
    line.rotation.y=i*Math.PI*.5;group.add(line);
    line.userData={role:'bolt',baseOpacity:.9,phase:i};parts.push(line);
   }
  }
  group.traverse(object=>{
   object.userData.r234BaseTransform={position:object.position.clone(),
    rotation:object.rotation.clone(),scale:object.scale.clone(),
    visible:object.visible,opacity:object.material?.opacity};
  });
  const duration=reducedMotion?.46:signature.element==='ice'||signature.element==='time'?1.02:.82;
  active.push({group,parts,element:signature.element,started:now,duration,
   id:signature.id,target:kind,poolKey});
  spawned++;
  while(active.length>MAX)disposeOne(active.shift());
  peak=Math.max(peak,active.length);
  return true;
 }
 function disposeOne(fx){
  fx.group.removeFromParent();fx.group.visible=false;
  expired++;
  if(pool.length<POOL_MAX){pool.push(fx);return;}
  poolEvictions++;
  fx.group.traverse(o=>{o.geometry?.dispose?.();o.material?.dispose?.()});
 }
 function update(now){
  let brightest=null,peak=0;
  for(let i=active.length-1;i>=0;i--){
   const a=active[i],elapsed=now-a.started;
   if(elapsed<0)continue;
   if(elapsed>=a.duration){disposeOne(a);active.splice(i,1);continue}
   const t=elapsed/a.duration,appear=smooth(t/.13),fade=1-smooth((t-.60)/.40),strength=appear*fade;
   if(strength>peak){peak=strength;brightest=a;}
   const frozen=a.element==='ice'||a.element==='time';
   for(const p of a.parts){
    const {role,phase=0,angle=0,baseOpacity=.8}=p.userData;
    if(role==='batched-forms'){
     const {form,homes,baseScales,phases,dummy}=p.userData;
     for(let k=0;k<p.count;k++){
      const j=k*3,phase=phases[k],hx=homes[j],hy=homes[j+1],hz=homes[j+2];
      let x=hx,y=hy,z=hz,rx=0,ry=0,rz=0,sx=baseScales[j],sy=baseScales[j+1],sz=baseScales[j+2];
      if(form==='fire'){y+=t*.88; sx*=.55+(1-t)*.7;sy*=.55+(1-t)*.7;sz*=.55+(1-t)*.7;ry=t*2.8+phase*.7;}
      else if(form==='ice'){sx*=.66+.34*smooth(t/.22);sy*=.66+.34*smooth(t/.22);sz*=.66+.34*smooth(t/.22);}
      else if(form==='earth'){y-=.67*smooth(t/.48);rz=t*3;}
      else if(form==='wood'){ry=t*1.4+phase*.5;sx*=.5+.52*smooth(t/.26);sy*=.5+.52*smooth(t/.26);sz*=.5+.52*smooth(t/.26);}
      else if(form==='wind'){ry=t*1.4+phase*.5;sx*=.85+.15*Math.sin(t*8+phase);sy*=.85+.15*Math.sin(t*8+phase);}
      else if(form==='water'){y+=.34*Math.sin(t*10+phase);sx*=.60+.52*smooth(t/.22);sy*=.60+.52*smooth(t/.22);sz*=.60+.52*smooth(t/.22);}
      else if(form==='electric'){ry=t*.8+phase;rz=.13*Math.sin(t*27+phase);}
      else if(form==='space'){rx=t*.4;ry=t*.8+phase*.3;sx*=.58+1.2*smooth(t/.72);sy*=.58+1.2*smooth(t/.72);sz*=.58+1.2*smooth(t/.72);}
      else if(form==='absurd'){y+=Math.abs(Math.sin(t*11+phase))*t*.68;sx*=.55+Math.abs(Math.sin(t*9+phase))*.6;sy*=.55+Math.abs(Math.sin(t*9+phase))*.6;sz*=.55+Math.abs(Math.sin(t*9+phase))*.6;}
      else if(form==='light'){ry=t*.7+phase*.4;}
      else if(form==='time'){rz=t*(phase===12?4:phase===13?-2:0);}
      else if(form==='metal'||form==='mind'||form==='sound'||form==='shadow'){ry=t*.8+phase*.4;}
      dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx*fade,sy*fade,sz*fade);dummy.updateMatrix();p.setMatrixAt(k,dummy.matrix);
     }
     p.instanceMatrix.needsUpdate=true;p.material.opacity=p.userData.baseOpacity*strength;
    }else if(role==='batched-shards'){
     const radial=frozen?.37:.37+1.17*smooth(t/.72);
     const {angles,phases,dummy}=p.userData;
     for(let k=0;k<p.count;k++){
      const phase=phases[k],angle=angles[k];
      dummy.position.x=Math.cos(angle)*radial;
      dummy.position.z=Math.sin(angle)*radial*.75;
      if(a.element==='water')dummy.position.y=.25+.62*Math.abs(Math.sin(t*9+phase));
      else if(a.element==='wind')dummy.position.y=.42+t*1.15+.20*Math.sin(t*17+phase);
      else if(a.element==='fire')dummy.position.y=.45+t*1.37;
      else if(a.element==='electric')dummy.position.y=.52+.92*Math.abs(Math.sin(t*19+phase));
      else if(a.element==='earth')dummy.position.y=.84-1.2*smooth(t);
      else if(frozen)dummy.position.y=.40+(phase%5)*.24;
      else dummy.position.y=.52+.55*smooth(t)+.12*Math.sin(t*13+phase);
      dummy.rotation.set(0,0,t*(frozen?.2:5)+(phase*.67));
      dummy.scale.setScalar((.40+.93*smooth(t/.27))*fade);
      dummy.updateMatrix();p.setMatrixAt(k,dummy.matrix);
     }
     p.instanceMatrix.needsUpdate=true;p.material.opacity=baseOpacity*strength;
    }else if(role==='bolt'){
     p.visible=t<.69&&(Math.floor(t*21+phase)%3!==0);
     p.material.opacity=baseOpacity*strength;
    }else if(role==='form'){
     const home=p.userData.home;
     const wobble=reducedMotion?0:1;
     p.material.opacity=baseOpacity*strength;
     if(a.element==='fire'){
      p.position.y=home[1]+t*.88*wobble;
      p.scale.setScalar(.55+(1.0-t)*.7);
      p.rotation.y=t*2.8+phase*.7;
     }else if(a.element==='earth'){
      p.position.y=home[1]-.67*smooth(t/.48);
      p.rotation.z=t*3*wobble;
     }else if(a.element==='ice'||a.element==='time'){
      p.position.y=home[1];
      p.rotation.z=a.element==='time'&&phase>=12?
       t*(phase===12?4:-2)*wobble:0;
      p.scale.setScalar(.66+.34*smooth(t/.22));
     }else if(a.element==='wood'){
      p.rotation.y=t*1.4*wobble;
      p.scale.setScalar(.5+.52*smooth(t/.26));
     }else if(a.element==='wind'){
      p.rotation.y+=.12*wobble;
      p.scale.setScalar(.67+.39*smooth(t/.38));
     }else if(a.element==='water'){
      p.position.y=home[1]+.34*Math.sin(t*10+phase)*wobble;
      p.scale.setScalar(.60+.52*smooth(t/.22));
     }else if(a.element==='electric'){
      p.visible=(Math.floor(t*27+phase)%3!==0);
      p.rotation.z+=.13*wobble;
     }else if(a.element==='space'){
      p.rotation.x+=.06*wobble;
      p.rotation.y+=.12*wobble;
      p.scale.setScalar(.58+1.2*smooth(t/.72));
     }else if(a.element==='absurd'){
      p.position.y=home[1]+Math.abs(Math.sin(t*11+phase))*t*.68*wobble;
      p.scale.setScalar(.55+Math.abs(Math.sin(t*9+phase))*.6);
     }else{
      p.position.y=home[1]+Math.sin(t*5+phase)*.09*wobble;
      p.rotation.y+=.045*wobble;
      p.scale.setScalar(.75+.4*smooth(t));
     }
    }else{
     const radial=frozen?.37:.37+1.17*smooth(t/.72);
     p.position.x=Math.cos(angle)*radial;
     p.position.z=Math.sin(angle)*radial*.75;
     if(a.element==='water')p.position.y=.25+.62*Math.abs(Math.sin(t*9+phase));
     else if(a.element==='wind')p.position.y=.42+t*1.15+.20*Math.sin(t*17+phase);
     else if(a.element==='fire')p.position.y=.45+t*1.37;
     else if(a.element==='electric')p.position.y=.52+.92*Math.abs(Math.sin(t*19+phase));
     else if(a.element==='earth')p.position.y=.84-1.2*smooth(t);
     else if(frozen)p.position.y=.40+(phase%5)*.24;
     else p.position.y=.52+.55*smooth(t)+.12*Math.sin(t*13+phase);
     p.rotation.z=t*(frozen?.2:5)+(phase*.67);
     p.scale.setScalar((.40+.93*smooth(t/.27))*fade);
     p.material.opacity=baseOpacity*strength;
    }
   }
  }
  sharedLight.intensity=(reducedMotion?.7:2.5)*peak;
  if(brightest){
   sharedLight.color.set(ELEMENTS[brightest.element].color);
   sharedLight.position.set(brightest.group.position.x,brightest.group.position.y+1.14,
    brightest.group.position.z);
  }
 }
 function reset(){while(active.length)disposeOne(active.pop());sharedLight.intensity=0;}
 function dispose(){
  reset();
  while(pool.length){const fx=pool.pop();fx.group.traverse(o=>{o.geometry?.dispose?.();o.material?.dispose?.()});}
  root.removeFromParent();
 }
 return {play,update,reset,dispose,get stats(){return{
  elements:Object.keys(ELEMENTS).length,spawned,expired,rejected,active:active.length,
  peak,activeElements:active.map(x=>x.element),poolSize:pool.length,poolHits,poolMisses,poolEvictions,
  sharedDynamicLights:flashBus?0:1,ruleMutations:0
 }}};
}
