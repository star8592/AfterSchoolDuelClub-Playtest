const {chromium}=require('/mnt/disk1/Code/AelOS/node_modules/playwright');
const root='/tmp/asdc-r211-candidate-lab';
const html=`<!doctype html><html><script type="importmap">{"imports":{"three":"../assets/three/build/three.module.js","three/addons/":"../assets/three/examples/jsm/"}}</script><body style="margin:0"><script type="module">
import * as T from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const g=await new GLTFLoader().loadAsync('Student-R216-sequences-120hz.glb');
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
const p=await b.newPage({viewport:{width:960,height:480}}),errors=[],requests=[];p.on('pageerror',e=>errors.push(String(e)));p.on('request',r=>requests.push(r.url()));await p.route('**/r214-lab.html',r=>r.fulfill({body:html,contentType:'text/html'}));await p.route('**/Student-R216-sequences-120hz.glb',r=>r.fulfill({path:root+'/Student-R216-sequences-120hz.glb',contentType:'application/octet-stream'}));
await p.goto('https://playmoru.com/AfterSchoolDuelClub-Playtest/r45-duel/scene/r214-lab.html');await p.waitForFunction(()=>window.ready===true,null,{timeout:40000});
console.log('CLIPS',JSON.stringify(await p.evaluate(()=>window.clips)));const expected=require(root+'/r216-sequences-120hz.json');
for(const [n,poses] of Object.entries(expected)){
 const rows=[];const count=(poses.length-1)*2;
 for(let i=0;i<=count;i++){const f=i/count;const x=await p.evaluate(({n,f})=>window.run('R216_'+n,f),{n,f});rows.push(x);}
 const minFloor=Math.min(...rows.map(x=>x.floor)),maxFloor=Math.max(...rows.map(x=>x.floor));
 const maxHipsError=Math.max(...rows.filter((_,i)=>i%2===0).map((x,i)=>Math.hypot(...x.hips.map((v,k)=>v-poses[i].pose.Hips.p[k]))));
 console.log('SEQUENCE',JSON.stringify({name:n,samples:rows.length,minFloor,maxFloor,maxHipsError,draws:rows[0].draws,triangles:rows[0].triangles}));
 if(!Number.isFinite(minFloor)||minFloor<-.005||maxFloor>.035||maxHipsError>.0001)throw Error('sequence replay mismatch '+n);
}
console.log('ERRORS',JSON.stringify(errors),'sourceAssetRequests',requests.filter(x=>x.includes('UAL2')).length);if(errors.length)throw Error('browser errors');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
