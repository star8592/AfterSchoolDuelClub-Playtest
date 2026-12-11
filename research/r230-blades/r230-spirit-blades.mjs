// Low-cost physical blade array. Inspired by Techartist's source timing,
// but independent WebGL2 geometry. No lights, no per-cast mesh construction.
export function createSpiritBlades(T,root,{reducedMotion=false}={}){
 const n=reducedMotion?5:9;
 const outline=new T.Shape();
 outline.moveTo(0,1.05);outline.lineTo(.14,.68);outline.lineTo(.105,.12);
 outline.lineTo(.27,.12);outline.lineTo(.27,.025);outline.lineTo(.073,.025);
 outline.lineTo(.055,-.28);outline.lineTo(-.055,-.28);outline.lineTo(-.073,.025);
 outline.lineTo(-.27,.025);outline.lineTo(-.27,.12);outline.lineTo(-.105,.12);
 outline.lineTo(-.14,.68);outline.closePath();
 const geo=new T.ExtrudeGeometry(outline,{depth:.035,bevelEnabled:true,bevelSize:.018,bevelThickness:.018,bevelSegments:1,steps:1});
 geo.translate(0,0,-.0175);
 const mat=new T.MeshPhongMaterial({color:0x91ffe1,emissive:0x16785d,shininess:100,flatShading:true,transparent:true,opacity:.94});
 const mesh=new T.InstancedMesh(geo,mat,n);mesh.frustumCulled=false;mesh.visible=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(mesh);
 const dummy=new T.Object3D(),axis=new T.Vector3(0,1,0),aim=new T.Vector3(),origin=new T.Vector3(),dest=new T.Vector3();
 const from=new T.Vector3(),to=new T.Vector3();
 let active=false,emitted=0,released=0,last=[];
 const ease=x=>{x=T.MathUtils.clamp(x,0,1);return x*x*(3-2*x)};
 function start(){clear();active=true;emitted++;mesh.visible=true;last=[];}
 function clear(){if(active)released++;active=false;mesh.visible=false;}
 function update(t,hit,source,target,targets=[]){
  if(!active)return;
  from.copy(source);to.copy(target);
  const list=targets.length?targets:[to],fade=1-ease((t-hit-.08)/.55);mat.opacity=.94*fade;
  const forward=to.clone().sub(from);forward.y=0;forward.normalize();
  const sx=-forward.z,sz=forward.x;
  last=[];
  for(let i=0;i<n;i++){
   const offset=i-(n-1)/2,delay=Math.abs(offset)*.035;
   const u=ease((t-hit*.55-delay)/(hit*.45-delay));
   const grow=ease((t-i*.025)/.33);
   origin.set(from.x+sx*offset*.28,from.y+1.22+.25*Math.cos(offset*.65),from.z+sz*offset*.28);
   const d=list[i%list.length];dest.set(d.x,d.y,d.z);
   dummy.position.lerpVectors(origin,dest,u);
   dummy.position.y+=Math.sin(u*Math.PI)*.55;
   aim.copy(dest).sub(dummy.position);if(aim.lengthSq()<.0001)aim.copy(dest).sub(origin);
   aim.normalize();dummy.quaternion.setFromUnitVectors(axis,aim);
   // Geometry tip, not mesh center, is the actual point of contact.
   const scale=.46*grow*Math.max(.001,fade);
   dummy.scale.setScalar(scale);dummy.position.addScaledVector(aim,-1.05*scale*u);
   dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
   last.push({uid:d.uid??null,progress:u,tip:dummy.position.clone().addScaledVector(aim,1.05*scale).toArray()});
  }
  mesh.instanceMatrix.needsUpdate=true;mesh.visible=fade>0;
 }
 return {start,update,clear,dispose(){clear();mesh.removeFromParent();geo.dispose();mat.dispose()},get stats(){return {active,emitted,released,count:n,triangles:geo.attributes.position.count/3*n,draws:mesh.visible?1:0,last}}};
}
