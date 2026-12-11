// WebGL2 compatibility implementation, not the upstream GPU fluid simulator.
// Pooled deforming fireball with trailing flame and angular rising rock geometry.
export function createProjectileFX(T,root,{reducedMotion=false}={}){
 const geom=new T.IcosahedronGeometry(1,reducedMotion?1:2);
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{age:{value:0},alpha:{value:0}},
 vertexShader:`uniform float age;varying vec3 p;varying vec3 n;void main(){p=position;n=normal;float f=1.+.12*sin(position.y*13.+age*21.)*sin(position.x*9.-age*17.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position*f,1.);}`,
 fragmentShader:`uniform float age,alpha;varying vec3 p,n;void main(){float f=.5+.5*sin(p.y*12.-age*18.+sin(p.x*9.)*2.+p.z*5.);float g=.5+.5*sin(p.x*19.+p.z*13.+age*9.);vec3 c=mix(vec3(.91,.085,.008),vec3(1.,.85,.18),smoothstep(.17,.83,f*.7+g*.3));float rim=pow(1.-abs(n.z),2.);gl_FragColor=vec4(mix(c,vec3(1.,.3,.02),rim*.45),alpha);}`});
 const ball=new T.Mesh(geom,mat);ball.visible=false;root.add(ball);
 const tail=new T.InstancedMesh(geom,new T.MeshBasicMaterial({color:0xff5416,transparent:true,opacity:.5,depthWrite:false,blending:T.AdditiveBlending}),reducedMotion?5:10);
 tail.frustumCulled=false;tail.visible=false;root.add(tail);
 const rockGeo=new T.CylinderGeometry(.045,.27,1,5,1,false);
 const rockMat=new T.MeshPhongMaterial({color:0x87634b,flatShading:true,shininess:8});
 const rocks=new T.InstancedMesh(rockGeo,rockMat,reducedMotion?8:16);rocks.frustumCulled=false;rocks.visible=false;root.add(rocks);
 const iceGeo=new T.CylinderGeometry(0,.18,1,5,1,false);
 const ice=new T.InstancedMesh(iceGeo,new T.MeshPhongMaterial({color:0x9adfff,emissive:0x16476d,flatShading:true,shininess:95,transparent:true,opacity:.85,depthWrite:false}),reducedMotion?7:14);
 ice.visible=false;ice.frustumCulled=false;root.add(ice);
 const missiles=new T.InstancedMesh(geom,new T.MeshBasicMaterial({color:0xb3a1ff,transparent:true,opacity:.96}),reducedMotion?5:6);
 missiles.frustumCulled=false;missiles.visible=false;root.add(missiles);
 const dummy=new T.Object3D(),source=new T.Vector3(),target=new T.Vector3(),position=new T.Vector3(),axis=new T.Vector3(0,1,0),direction=new T.Vector3();

 let mode=null,emitted=0,released=0,last=null,launched=false;
 function start(kind){clear();mode=kind;launched=false;emitted++;last={kind,progress:0};}
 function clear(){if(mode)released++;mode=null;ball.visible=tail.visible=rocks.visible=ice.visible=missiles.visible=false;}
 function update(t,hit,from,to,targets=[]){
  if(!mode||!from||!to)return;
  if(!launched||mode==='spikes')source.copy(from);if(t>=hit*.7)launched=true;target.copy(to);const q=T.MathUtils.clamp((t-hit*.7)/(hit*.3),0,1);
  const fade=1-T.MathUtils.clamp((t-hit)/.55,0,1);
  if(mode==='fireball'){
   ball.visible=fade>0;tail.visible=q>0&&fade>0;
   position.lerpVectors(source,target,q);position.y+=.4*Math.sin(q*Math.PI);ball.position.copy(position);
   const size=t<hit?.12+.29*Math.min(1,t/(hit*.7)):.42+.9*(1-fade);
   ball.scale.setScalar(size);mat.uniforms.age.value=t;mat.uniforms.alpha.value=fade*.94;
   for(let i=0;i<tail.count;i++){
    const k=Math.max(0,q-i*.055);dummy.position.lerpVectors(source,target,k);dummy.position.y+=.4*Math.sin(k*Math.PI)+.08*Math.sin(i*2.4+t*15);
    dummy.scale.setScalar((.18+.16*(1-i/tail.count))*fade);dummy.updateMatrix();tail.setMatrixAt(i,dummy.matrix);
   }
   tail.instanceMatrix.needsUpdate=true;
  }else if(mode==='spikes'){
   rocks.visible=t<hit+.7;
   for(let i=0;i<rocks.count;i++){
    const u=i/(rocks.count-1),rise=T.MathUtils.clamp((t-hit*.38-u*hit*.62)/.14,0,1);
    const h=(.48+u*.75)*rise*Math.max(.001,1-Math.max(0,t-hit)/.7);
    dummy.position.lerpVectors(source,target,u);dummy.position.y=h*.48;dummy.position.z+=.23*Math.sin(i*2.4);
    dummy.rotation.set(.16*Math.sin(i),i*2.4,.18*Math.cos(i));dummy.scale.set(.8,h,.8);dummy.updateMatrix();rocks.setMatrixAt(i,dummy.matrix);
   }
   rocks.instanceMatrix.needsUpdate=true;
  }
  const endpoints=[];
  if(mode==='ice'){
   const fade=1-T.MathUtils.clamp((t-hit-.25)/.8,0,1);ice.visible=fade>0;
   const rise=T.MathUtils.clamp(t/hit,0,1);
   for(let i=0;i<ice.count;i++){
    const a=i*2.39996,r=.65+.18*(i%3),h=(.6+.65*(i%5)/4)*rise;
    dummy.position.set(target.x+Math.cos(a)*r,target.y-.55+h*.48,target.z+Math.sin(a)*r);
    dummy.rotation.set(.2*Math.cos(a),a,.2*Math.sin(a));dummy.scale.set(.7*fade,h*fade,.7*fade);
    dummy.updateMatrix();ice.setMatrixAt(i,dummy.matrix);
   }ice.instanceMatrix.needsUpdate=true;ice.material.opacity=.85*fade;
  }else if(mode==='missiles'){
   missiles.visible=fade>0;
   const list=targets.length?targets:[target];
   for(let i=0;i<missiles.count;i++){
    const dst=list[i%list.length],delay=i*.045;
    const u=T.MathUtils.clamp((t-hit*.46-delay)/(hit*.54-delay),0,1);
    dummy.position.set(source.x+(dst.x-source.x)*u,source.y+(dst.y-source.y)*u,source.z+(dst.z-source.z)*u);
    const arch=Math.sin(Math.PI*u);dummy.position.y+=arch*(.48+i*.12);dummy.position.z+=arch*Math.sin(i*2.4)*.6;
    direction.set(dst.x-source.x,dst.y-source.y,dst.z-source.z).normalize();
    dummy.quaternion.setFromUnitVectors(axis,direction);dummy.scale.set(.10*fade,.32*fade,.10*fade);dummy.updateMatrix();missiles.setMatrixAt(i,dummy.matrix);
    endpoints.push({uid:dst.uid??null,progress:u,position:dummy.position.toArray()});
   }missiles.instanceMatrix.needsUpdate=true;
  }
  last={kind:mode,progress:q,source:source.toArray(),target:target.toArray(),position:position.toArray(),endpoints};

 }
 return {start,update,clear,get stats(){return {active:mode,emitted,released,last,draws:mode==='fireball'?2:['spikes','ice','missiles'].includes(mode)?1:0}}};
}
