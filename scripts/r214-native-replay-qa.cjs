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
window.run=(name,f)=>{
 mixer.stopAllAction();
 const a=g.animations.find(x=>x.name===name);if(!a)throw Error(name);
 const action=mixer.clipAction(a).reset().setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();mixer.setTime(a.duration*f);
 obj.updateMatrixWorld(true);obj.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update()});
 const floor=new T.Box3().setFromObject(obj,true).min.y;
 const hand=pos('RightHand').sub(pos('Spine2')).z;
 r.render(scene,camera);
 return {name,f,floor,hand,draws:r.info.render.calls,triangles:r.info.render.triangles,hips:obj.getObjectByName('Hips').position.toArray()};
};
window.ready=true;window.clips=g.animations.map(a=>a.name);
</script></body></html>`;
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});try{
const p=await b.newPage({viewport:{width:960,height:480}}),errors=[],requests=[];p.on('pageerror',e=>errors.push(String(e)));p.on('request',r=>requests.push(r.url()));await p.route('**/r214-lab.html',r=>r.fulfill({body:html,contentType:'text/html'}));await p.route('**/Student-R214-baked.glb',r=>r.fulfill({path:root+'/Student-R214-baked.glb',contentType:'application/octet-stream'}));
await p.goto('https://playmoru.com/AfterSchoolDuelClub-Playtest/r45-duel/scene/r214-lab.html');await p.waitForFunction(()=>window.ready===true,null,{timeout:40000});
console.log('CLIPS',JSON.stringify(await p.evaluate(()=>window.clips)));const expected=require(root+'/baked-poses.json');
for(const [n,poses] of Object.entries(expected)){
 const rows=[];for(let i=0;i<=80;i++){const f=i/80;const x=await p.evaluate(({n,f})=>window.run('R214_'+n,f),{n,f});if(!Number.isFinite(x.floor)||!Number.isFinite(x.hand))throw Error('invalid native pose');rows.push(x);}
 const maxKeyError=Math.max(...rows.filter((_,i)=>i%2===0).map((x,i)=>Math.abs(x.hand-poses[i].handFront[0])));
 const minFloor=Math.min(...rows.map(x=>x.floor)),maxFloor=Math.max(...rows.map(x=>x.floor));
 console.log('NATIVE',JSON.stringify({name:n,samples:rows.length,minFloor,maxFloor,maxKeyError,draws:rows[0].draws,triangles:rows[0].triangles}));
 if(maxKeyError>.015||minFloor<-.025||maxFloor>.08)throw Error('native replay mismatch '+n);
}
console.log('ERRORS',JSON.stringify(errors),'sourceAssetRequests',requests.filter(x=>x.includes('UAL2')).length);if(errors.length)throw Error('browser errors');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
