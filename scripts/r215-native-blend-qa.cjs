const {chromium}=require('/mnt/disk1/Code/AelOS/node_modules/playwright');
const root='/tmp/asdc-r211-candidate-lab';
const html=`<!doctype html><html><script type="importmap">{"imports":{"three":"../assets/three/build/three.module.js","three/addons/":"../assets/three/examples/jsm/"}}</script><body style="margin:0"><script type="module">
import * as T from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const g=await new GLTFLoader().loadAsync('Student-R214-baked.glb');
const obj=g.scene,stage=new T.Group();stage.add(obj);
const scene=new T.Scene();scene.add(stage);scene.background=new T.Color('#34465b');scene.add(new T.HemisphereLight(0xffffff,0x9c8a70,2.2));const l=new T.DirectionalLight(0xfff1dd,3);l.position.set(3,5,4);scene.add(l);
const box=new T.Box3().setFromObject(obj),size=box.getSize(new T.Vector3());stage.scale.setScalar(1.6/size.y);stage.position.y=-box.min.y*stage.scale.y;
const mixer=new T.AnimationMixer(obj);
const r=new T.WebGLRenderer({antialias:true});r.setSize(960,480);document.body.appendChild(r.domElement);
const camera=new T.PerspectiveCamera(35,2,.01,100);camera.position.set(1.6,1.7,4.2);camera.lookAt(0,.85,0);
const pos=n=>obj.getObjectByName(n).getWorldPosition(new T.Vector3());
window.runBlend=(name,fade)=>{
 mixer.stopAllAction();mixer.setTime(0);
 const idle=mixer.clipAction(g.animations.find(x=>x.name==='Idle')).reset().play();
 const clip=g.animations.find(x=>x.name===name);
 const act=mixer.clipAction(clip).reset().setLoop(T.LoopOnce,1);act.clampWhenFinished=true;
 const frames=[];const dt=1/60;
 let prev=null;let phase='idle';let local=0;
 for(let i=0;i<Math.ceil((clip.duration+1.4)/dt);i++){
  if(i===18){act.play();if(fade>0)idle.crossFadeTo(act,fade,false);else idle.stop();phase='attack';local=0}
  if(phase==='attack'&&local>=Math.max(.01,clip.duration-fade)){idle.reset().play();if(fade>0)act.crossFadeTo(idle,fade,false);else act.stop();phase='recover'}
  mixer.update(dt);local+=dt;obj.updateMatrixWorld(true);obj.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update()});
  const foot=new T.Box3().setFromObject(obj,true).min.y;
  const hand=pos('RightHand');const hip=pos('Hips');
  const speed=prev?hand.distanceTo(prev.hand)/dt:0,hipSpeed=prev?hip.distanceTo(prev.hip)/dt:0;
  prev={hand,hip};frames.push({phase,foot,speed,hipSpeed});
 }
 r.render(scene,camera);
 return {name,fade,samples:frames.length,minFloor:Math.min(...frames.map(x=>x.foot)),maxFloor:Math.max(...frames.map(x=>x.foot)),maxHandSpeed:Math.max(...frames.map(x=>x.speed)),maxHipSpeed:Math.max(...frames.map(x=>x.hipSpeed)),finite:frames.every(x=>Object.values(x).filter(y=>typeof y==='number').every(Number.isFinite))};
};
window.ready=true;window.clips=g.animations.map(a=>a.name);
</script></body></html>`;
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});try{
const p=await b.newPage({viewport:{width:960,height:480}}),errors=[],requests=[];p.on('pageerror',e=>errors.push(String(e)));p.on('request',r=>requests.push(r.url()));await p.route('**/r214-lab.html',r=>r.fulfill({body:html,contentType:'text/html'}));await p.route('**/Student-R214-baked.glb',r=>r.fulfill({path:root+'/Student-R214-baked.glb',contentType:'application/octet-stream'}));
await p.goto('https://playmoru.com/AfterSchoolDuelClub-Playtest/r45-duel/scene/r214-lab.html');await p.waitForFunction(()=>window.ready===true,null,{timeout:40000});
for(const n of ['OverhandThrow','Melee_Hook','Hit_Knockback','Yes'])for(const fade of [0,.12,.20]){
 const out=await p.evaluate(({n,fade})=>window.runBlend('R214_'+n,fade),{n,fade});
 console.log('BLEND',JSON.stringify(out));if(!out.finite)throw Error('nonfinite');
}
console.log('ERRORS',JSON.stringify(errors),'sourceAssetRequests',requests.filter(x=>x.includes('UAL2')).length);if(errors.length)throw Error('browser errors');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
