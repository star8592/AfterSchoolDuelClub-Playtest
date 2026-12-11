// R231: crescent moon-blades for Q07 "教室里的第二个月亮".
// One reusable InstancedMesh, no per-cast geometry/material allocation,
// no dynamic lights, exact target-tip tracking, reduced-motion budget.
export function createSpiritBlades(T,root,{reducedMotion=false}={}){
 const count=reducedMotion?5:9;
 const shape=new T.Shape();
 shape.moveTo(0,1.28);
 shape.bezierCurveTo(.78,.98,.88,-.12,.10,-.82);
 shape.bezierCurveTo(.43,-.31,.40,.55,0,1.28);
 const geometry=new T.ExtrudeGeometry(shape,{
  depth:.075,bevelEnabled:true,bevelSegments:2,steps:1,
  bevelSize:.035,bevelThickness:.035,curveSegments:16
 });
 geometry.translate(0,0,-.0375);
 const pos=geometry.attributes.position,colors=new Float32Array(pos.count*3);
 for(let i=0;i<pos.count;i++){
  const y=T.MathUtils.clamp((pos.getY(i)+.82)/2.1,0,1);
  const edge=T.MathUtils.clamp(Math.abs(pos.getZ(i))/.075,0,1);
  colors[i*3]=.32+.45*y+.18*edge;
  colors[i*3+1]=.58+.34*y;
  colors[i*3+2]=.88+.12*(1-y);
 }
 geometry.setAttribute('color',new T.BufferAttribute(colors,3));geometry.computeVertexNormals();
 const material=new T.MeshPhongMaterial({color:0xffffff,vertexColors:true,
  emissive:0x173f91,specular:0xffffff,shininess:115,side:T.DoubleSide,forceSinglePass:true,
  transparent:true,opacity:.96,depthWrite:false});
 const mesh=new T.InstancedMesh(geometry,material,count);
 mesh.name='R231_LUNAR_CRESCENT_BLADES';mesh.frustumCulled=false;mesh.visible=false;
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(mesh);
 const dummy=new T.Object3D(),axis=new T.Vector3(0,1,0),direction=new T.Vector3();
 const side=new T.Vector3(),up=new T.Vector3(0,1,0),origin=new T.Vector3(),dest=new T.Vector3();
 const roll=new T.Quaternion(),from=new T.Vector3(),to=new T.Vector3();
 let active=false,guardMode=false,emitted=0,released=0,last=null;
 const smooth=x=>{x=T.MathUtils.clamp(x,0,1);return x*x*(3-2*x)};
 function start({guard=false}={}){clear();active=true;guardMode=guard;emitted++;last={progress:0,blades:count,guard};mesh.visible=true;}
 function clear(){if(active)released++;active=false;guardMode=false;mesh.visible=false;}
 function update(t,hit,source,target,targets=[],{guard=guardMode}={}){
  if(!active||!source||!target)return;
  from.copy(source);to.copy(target);
  direction.copy(to).sub(from);direction.y=0;
  if(direction.lengthSq()<1e-5)direction.set(1,0,0);direction.normalize();
  side.crossVectors(direction,up).normalize();
  const list=targets.length?targets:[to];
  const fade=1-smooth((t-hit-.10)/.62),formation=smooth(t/(hit*.38));
  const flight=smooth((t-hit*.38)/(hit*.62)),endpoints=[];
  for(let i=0;i<count;i++){
   const offset=i-(count-1)/2,angle=offset*.31+t*(.34+(i%3)*.07);
   origin.copy(from).addScaledVector(side,Math.sin(angle)*(.42+Math.abs(offset)*.105));
   origin.y+=.62+Math.cos(angle)*.25+Math.abs(offset)*.035;
   origin.z+=Math.cos(angle)*(.42+Math.abs(offset)*.105)*.55;
   const selfOrbit=guard||(!guard&&list.length>1&&list[list.length-1].role==='self'&&i>=count-2);
   const dst=selfOrbit?list.find(x=>x.role==='self')||list[0]:list[0];
   dest.set(dst.x,dst.y,dst.z);
   let u;
   if(selfOrbit){
    const a=t*(guard?.95:.82)+i*(Math.PI*2/count),r=(guard?.78:.48)+.10*Math.sin(t*2+i);
    dummy.position.set(dest.x+Math.cos(a)*r,
     dest.y+Math.sin(a*(guard?1.4:1.3))*(guard?.55:.34),
     dest.z+Math.sin(a)*r*(guard?.72:.65));
    direction.set(-Math.sin(a),.25*Math.cos(a),Math.cos(a)).normalize();u=formation;
   }else{
    const stagger=Math.abs(offset)*.032;
    u=smooth((t-hit*.38-stagger)/(hit*.62-stagger));
    dummy.position.lerpVectors(origin,dest,u);
    dummy.position.y+=Math.sin(Math.PI*u)*(.40+Math.abs(offset)*.025);
    direction.copy(dest).sub(dummy.position);
    if(direction.lengthSq()<1e-5)direction.copy(to).sub(from);
    direction.normalize();
   }
   dummy.quaternion.setFromUnitVectors(axis,direction);
   roll.setFromAxisAngle(axis,offset*.16+t*(1.4+(i%2)*.45));dummy.quaternion.multiply(roll);
   const scale=(.40+Math.min(1,t/.22)*.14)*fade*(dst.role==='pending'?1-u:1);dummy.scale.setScalar(Math.max(.001,scale));
   if(!selfOrbit)dummy.position.addScaledVector(direction,-1.28*scale*u);
   dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
   const tip=dummy.position.clone().addScaledVector(direction,1.28*scale);
   endpoints.push({uid:dst.uid??null,role:dst.role||'enemy',progress:u,tip:tip.toArray()});
  }
  mesh.instanceMatrix.needsUpdate=true;mesh.visible=fade>0;material.opacity=.96*fade;
  last={progress:guard?formation:flight,formation,guard,source:from.toArray(),target:to.toArray(),endpoints};
 }
 return {start,update,clear,dispose(){clear();mesh.removeFromParent();geometry.dispose();material.dispose()},
  get stats(){return {active,emitted,released,count,triangles:geometry.index?geometry.index.count/3:geometry.attributes.position.count/3,draws:mesh.visible?1:0,last}}};
}
