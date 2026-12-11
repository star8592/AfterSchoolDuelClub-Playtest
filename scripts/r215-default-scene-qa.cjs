const {chromium}=require('/mnt/disk1/Code/AelOS/node_modules/playwright');
const root='/tmp/asdc-r215-default-scene';
const names={Snow:'G02-Snow-Landing-R97.glb.gz',Rain:'T03-Rain-Landing-R97.glb.gz',Jay:'G03-Jay-Landing-R97.glb.gz',Ellie:'E03-Ellie-Landing-R97.glb.gz'};
const html=`<!doctype html><html><script type="importmap">{"imports":{"three":"../assets/three/build/three.module.js","three/addons/":"../assets/three/examples/jsm/"}}</script><body style="margin:0"><script type="module">
import * as T from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import {MeshoptDecoder} from '../assets/meshopt/meshopt_decoder.mjs';
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const scene=new T.Scene();scene.background=new T.Color('#34465b');scene.add(new T.HemisphereLight(0xffffff,0x9c8a70,2.2));const l=new T.DirectionalLight(0xfff1dd,3);l.position.set(3,5,4);scene.add(l);
const r=new T.WebGLRenderer({antialias:true});r.setSize(960,480);document.body.appendChild(r.domElement);
const camera=new T.PerspectiveCamera(35,2,.01,100);camera.position.set(2,1.6,4.2);camera.lookAt(0,.8,0);
window.run=async(name,variant,clip)=>{
 const resp=await fetch(name+'-'+variant+'.glb.gz'),bytes=await new Response(resp.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const g=await loader.parseAsync(bytes,location.href);
 const a=g.animations.find(x=>x.name===clip);if(!a)throw Error(clip+' missing');
 const obj=g.scene;const box=new T.Box3().setFromObject(obj),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());const stage=new T.Group();stage.add(obj);stage.scale.setScalar(1.6/size.y);stage.position.set(-center.x*stage.scale.x,-box.min.y*stage.scale.y,-center.z*stage.scale.z);scene.add(stage);
 const mixer=new T.AnimationMixer(obj);mixer.clipAction(a).play();mixer.setTime(.45*a.duration);
 obj.updateMatrixWorld(true);
 let meshes=0;const transforms=[];obj.traverse(o=>{if(o.isMesh)meshes++;transforms.push(o.matrix.elements.map(x=>+x.toFixed(6)))});
 r.render(scene,camera);const out={name,variant,clip,meshes,draws:r.info.render.calls,triangles:r.info.render.triangles,transforms,clips:g.animations.map(x=>x.name),size:size.toArray()};
 scene.remove(stage);mixer.stopAllAction();return out;
};window.ready=true;
</script></body></html>`;
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});try{
const p=await b.newPage({viewport:{width:960,height:480}}),errors=[];p.on('pageerror',e=>{errors.push(String(e));console.log('PAGE_ERROR',String(e))});await p.route('**/r213-lab.html',r=>r.fulfill({body:html,contentType:'text/html'}));await p.route(/\/(Snow|Rain|Jay|Ellie)-(original|candidate)\.glb\.gz$/,r=>{let [,name,variant]=new URL(r.request().url()).pathname.match(/\/(Snow|Rain|Jay|Ellie)-(original|candidate)\.glb\.gz$/);return r.fulfill({path:(variant==='original'?'/tmp/asdc-r208-summon-audit':root)+'/'+names[name],contentType:'application/octet-stream'})});
await p.goto('https://playmoru.com/AfterSchoolDuelClub-Playtest/r45-duel/scene/r213-lab.html');await p.waitForFunction(()=>window.ready===true,null,{timeout:40000});
for(const name of Object.keys(names))for(const clip of ['Idle','Attack','Hit']){
 const out=[];for(const variant of ['original','candidate']){const x=await p.evaluate(({name,variant,clip})=>window.run(name,variant,clip),{name,variant,clip});out.push(x);await p.screenshot({path:root+'/'+name+'-'+clip+'-'+variant+'.png'})}
 const [a,c]=out;const same=['meshes','draws','triangles','transforms','clips','size'].every(k=>JSON.stringify(a[k])===JSON.stringify(c[k]));console.log('PAIR',JSON.stringify({name,clip,meshes:a.meshes,draws:a.draws,triangles:a.triangles,same}));if(!same)throw Error('pose topology changed');
}
console.log('ERRORS',JSON.stringify(errors));if(errors.length)throw Error('browser errors');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
