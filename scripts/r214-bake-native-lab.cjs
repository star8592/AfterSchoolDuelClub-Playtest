const {chromium}=require('/mnt/disk1/Code/AelOS/node_modules/playwright');
const root='/tmp/asdc-r211-candidate-lab';
const html=`<!doctype html><html><script type="importmap">{"imports":{"three":"../assets/three/build/three.module.js","three/addons/":"../assets/three/examples/jsm/"}}</script><body style="margin:0"><script type="module">
import * as T from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const loader=new GLTFLoader();
const src=await loader.loadAsync('UAL2.glb'),dst=await loader.loadAsync('Student.glb');
const map={Hips:'pelvis',Spine:'spine_01',Spine1:'spine_02',Spine2:'spine_03',Neck:'neck_01',Head:'Head',LeftShoulder:'clavicle_l',LeftArm:'upperarm_l',LeftForeArm:'lowerarm_l',LeftHand:'hand_l',RightShoulder:'clavicle_r',RightArm:'upperarm_r',RightForeArm:'lowerarm_r',RightHand:'hand_r',LeftUpLeg:'thigh_l',LeftLeg:'calf_l',LeftFoot:'foot_l',LeftToeBase:'ball_l',RightUpLeg:'thigh_r',RightLeg:'calf_r',RightFoot:'foot_r',RightToeBase:'ball_r'};
const s=src.scene,d=dst.scene;const sm=new T.AnimationMixer(s),dm=new T.AnimationMixer(d);
const q=()=>new T.Quaternion(),v=()=>new T.Vector3();
s.updateMatrixWorld(true);d.updateMatrixWorld(true);
const find=(r,n)=>{const o=r.getObjectByName(n);if(!o)throw Error('missing '+n);return o};
const pairs=Object.entries(map).map(([a,b])=>{const db=find(d,a),sb=find(s,b);return {db,sb,dr:db.getWorldQuaternion(q()),sr:sb.getWorldQuaternion(q()),local:db.quaternion.clone()}});
function facing(r,l,rn){const a=find(r,l).getWorldPosition(v()),b=find(r,rn).getWorldPosition(v());return b.sub(a).setY(0).normalize()}
const sf=facing(s,'foot_l','ball_l'),df=facing(d,'LeftFoot','LeftToeBase');
const align=q().setFromUnitVectors(sf,df),inv=align.clone().invert();
const scene=new T.Scene();scene.background=new T.Color('#34465b');scene.add(new T.HemisphereLight(0xffffff,0x9c8a70,2.2));const light=new T.DirectionalLight(0xfff1dd,3);light.position.set(3,5,4);scene.add(light);
const stage=new T.Group();scene.add(stage);stage.add(d);const box=new T.Box3().setFromObject(d);const sz=box.getSize(v());stage.scale.setScalar(1.6/sz.y);stage.position.y=-box.min.y*1.6/sz.y;
const ground=new T.Mesh(new T.PlaneGeometry(20,20),new T.MeshStandardMaterial({color:0x647680}));ground.rotation.x=-Math.PI/2;scene.add(ground);
const r=new T.WebGLRenderer({antialias:true});r.setSize(960,480);document.body.appendChild(r.domElement);
const camera=new T.PerspectiveCamera(35,2,.01,100);camera.position.copy(df.clone().multiplyScalar(4.2).add(new T.Vector3(1.6,1.7,0)));camera.lookAt(0,.85,0);
window.info={restTRS:Object.fromEntries(pairs.map(p=>[p.db.name,{translation:p.db.position.toArray(),rotation:p.db.quaternion.toArray(),scale:p.db.scale.toArray()}])),pairs:pairs.length,sourceForward:sf.toArray(),targetForward:df.toArray(),clips:src.animations.map(a=>a.name)};
const stageY=stage.position.y;
const sp=find(s,'pelvis'),dp=find(d,'Hips');
const sourcePelvisRest=sp.getWorldPosition(v()),targetPelvisRest=dp.position.clone();
const sourceLeg=find(s,'thigh_l').getWorldPosition(v()).distanceTo(find(s,'foot_l').getWorldPosition(v()));
const targetLeg=find(d,'LeftUpLeg').getWorldPosition(v()).distanceTo(find(d,'LeftFoot').getWorldPosition(v()));
const ratio=targetLeg/sourceLeg;
function exactFloor(){d.updateMatrixWorld(true);d.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update()});return new T.Box3().setFromObject(d,true).min.y;}
window.run=async(name,f,correct=true)=>{
 stage.position.y=stageY;dp.position.copy(targetPelvisRest);stage.updateMatrixWorld(true);sm.stopAllAction();for(const p of pairs)p.db.quaternion.copy(p.local);d.updateMatrixWorld(true);
 const clip=src.animations.find(a=>a.name===name);if(!clip)throw Error(name);
 const action=sm.clipAction(clip);action.reset().play();sm.setTime(Math.min(clip.duration-.001,clip.duration*f));s.updateMatrixWorld(true);
 // Undo stage scaling for world quaternion calculation; it has no rotation.
 for(const p of pairs){
  const delta=p.sb.getWorldQuaternion(q()).multiply(p.sr.clone().invert());
  const desired=align.clone().multiply(delta).multiply(inv).multiply(p.dr);
  const parent=p.db.parent.getWorldQuaternion(q()).invert();
  p.db.quaternion.copy(parent.multiply(desired)).normalize();
  p.db.updateWorldMatrix(false,true);
 }
 const uncorrectedFloor=exactFloor();
 if(correct){
  // Transfer vertical pelvis trajectory in world units; keep gameplay root XZ.
  const vertical=(sp.getWorldPosition(v()).y-sourcePelvisRest.y)*ratio;
  const pelvisWorld=dp.getWorldPosition(v());pelvisWorld.y+=vertical;
  dp.position.copy(dp.parent.worldToLocal(pelvisWorld));dp.updateWorldMatrix(false,true);
  const beforeGround=exactFloor();
  // Offline contact projection, using actual deformed mesh vertices, not rest bounds.
  stage.position.y+=.012-beforeGround;stage.updateMatrixWorld(true);
 }
 const correctedFloor=exactFloor();
 const worldPelvis=dp.getWorldPosition(v());
 const correction=stage.position.y-stageY;
 stage.position.y=stageY;stage.updateMatrixWorld(true);
 dp.position.copy(dp.parent.worldToLocal(worldPelvis));dp.updateWorldMatrix(false,true);
 const bakedFloor=exactFloor();
 const bakePose={quaternions:Object.fromEntries(pairs.map(p=>[p.db.name,p.db.quaternion.toArray()])),hips:dp.position.toArray(),stageY:correction,bakedFloor};
 const moved=pairs.filter(p=>p.local.angleTo(p.db.quaternion)>.02).length;
 const R=find(d,'RightHand').getWorldPosition(v()),C=find(d,'Spine2').getWorldPosition(v());
 const L=find(d,'LeftHand').getWorldPosition(v());
 r.render(scene,camera);
 return {name,f,correct,bakePose,uncorrectedFloor,correctedFloor,rootY:stage.position.y-stageY,moved,handFront:[R.sub(C).dot(df),L.sub(C).dot(df)],draws:r.info.render.calls,finite:pairs.every(p=>p.db.quaternion.toArray().every(Number.isFinite))};
};window.ready=true;
</script></body></html>`;
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});try{
const p=await b.newPage({viewport:{width:960,height:480}}),errors=[];p.on('pageerror',e=>errors.push(String(e)));await p.route('**/r212-lab.html',r=>r.fulfill({body:html,contentType:'text/html'}));await p.route(/\/(Student|UAL2)\.glb$/,r=>r.fulfill({path:root+'/'+new URL(r.request().url()).pathname.split('/').pop(),contentType:'application/octet-stream'}));
await p.goto('https://playmoru.com/AfterSchoolDuelClub-Playtest/r45-duel/scene/r212-lab.html');await p.waitForFunction(()=>window.ready===true,null,{timeout:40000});console.log('INFO',JSON.stringify(await p.evaluate(()=>window.info)));
require('fs').writeFileSync(root+'/rest-trs.json',JSON.stringify((await p.evaluate(()=>window.info)).restTRS));
const clips={};
for(const n of ['OverhandThrow','Melee_Hook','Hit_Knockback','Yes']){
 const frames=[];for(let i=0;i<=40;i++){const t=await p.evaluate(({n,f})=>window.run(n,f),{n,f:i/40});if(!t.finite||Math.abs(t.bakePose.bakedFloor-.012)>.005)throw Error('invalid frame');frames.push(t);}
 clips[n]=frames;
 console.log('BAKED',n,frames.length,'max root',Math.max(...frames.map(f=>Math.abs(f.rootY))));
}
require('fs').writeFileSync(root+'/baked-poses.json',JSON.stringify(clips));
console.log('ERRORS',JSON.stringify(errors));if(errors.length)throw Error('browser errors');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
