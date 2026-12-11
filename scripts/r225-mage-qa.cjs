const {chromium}=require('/mnt/disk1/Code/AelOS/node_modules/playwright');
const root='/tmp/asdc-r225-mage-lab';
const html=`<!doctype html><html><script type="importmap">{"imports":{"three":"../assets/three/build/three.module.js","three/addons/":"../assets/three/examples/jsm/"}}</script><body style="margin:0"><script type="module">
import * as T from 'three';import {createMage,pose} from './cast.mjs';import {tracks} from './tracks.mjs';import {SPELLS} from './stage.mjs';
const ch=await createMage();const scene=new T.Scene();scene.background=new T.Color('#34465b');scene.add(ch.holder,new T.HemisphereLight(0xffffff,0x7a6d66,2.4));const light=new T.DirectionalLight(0xffeedd,3);light.position.set(3,4,5);scene.add(light);
const camera=new T.PerspectiveCamera(35,2,.01,100);camera.position.set(2.6,1.5,4);camera.lookAt(0,.85,0);
const r=new T.WebGLRenderer({antialias:true});r.setSize(960,480);document.body.appendChild(r.domElement);
const rest=ch.bones.RightHand.quaternion.clone();
window.run=(name,t,side)=>{
 ch.track=tracks[name];ch.holder.rotation.y=side==='player'?Math.PI/2:-Math.PI/2;pose(ch,t);ch.holder.updateMatrixWorld(true);ch.skin.skeleton.update();
 const p=ch.bones.RightHand.getWorldPosition(new T.Vector3()),hip=ch.bones.Hips.getWorldPosition(new T.Vector3());
 r.render(scene,camera);
 return {name,t,side,hand:p.toArray(),hip:hip.toArray(),handRotation:ch.bones.RightHand.quaternion.toArray(),finite:[p.x,p.y,p.z,hip.x,hip.y,hip.z,...ch.bones.RightHand.quaternion.toArray()].every(Number.isFinite),floor:new T.Box3().setFromObject(ch.holder,true).min.y,draws:r.info.render.calls,triangles:r.info.render.triangles};
};window.ready=true;window.meta={clips:Object.keys(ch.actions),bones:Object.keys(ch.bones).length,spells:SPELLS};
</script></body></html>`;
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});try{
const p=await b.newPage({viewport:{width:960,height:480}}),errors=[];p.on('pageerror',e=>{errors.push(String(e));console.log('ERROR',String(e))});p.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text())});
await p.route('**/r225-mage-lab.html',r=>r.fulfill({body:html,contentType:'text/html'}));
await p.route(/\/(cast|stage|tracks)\.mjs$|\/mage\.glb$/,r=>{const f=new URL(r.request().url()).pathname.split('/').pop();return r.fulfill({path:root+'/'+f,contentType:f.endsWith('.glb')?'application/octet-stream':'text/javascript'})});
await p.goto('https://playmoru.com/AfterSchoolDuelClub-Playtest/r45-duel/scene/r225-mage-lab.html');
await p.waitForFunction(()=>window.ready===true,null,{timeout:45000});
const meta=await p.evaluate(()=>window.meta);console.log('META',JSON.stringify(meta));
for(const [name,b] of Object.entries(meta.spells)){
 const frames=[];for(const side of ['player','ai'])for(const f of [0,.2,.35,.5,.7,.9]){
 const t=b.end*f;const x=await p.evaluate(({name,t,side})=>window.run(name,t,side),{name,t,side});if(!x.finite||x.draws!==1||x.triangles!==46000)throw Error('invalid '+name);frames.push(x);
 if(side==='player'&&f===.35)await p.screenshot({path:root+'/'+name+'.png'});
 }
 const lo=Math.min(...frames.map(x=>x.floor)),hi=Math.max(...frames.map(x=>x.floor));
 const travel=Math.max(...frames.filter(x=>x.side==='player').map(x=>Math.hypot(...x.hand.map((v,k)=>v-frames[0].hand[k]))));
 console.log('POSE',JSON.stringify({name,samples:frames.length,lo,hi,travel,draws:1,triangles:46000}));
 if(travel<.1)throw Error('static hand '+name);
}
console.log('PASS 96 pose samples, errors',JSON.stringify(errors));if(errors.length)throw Error('browser error');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
