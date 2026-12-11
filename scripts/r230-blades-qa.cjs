const {chromium}=require('/mnt/disk1/Code/AelOS/node_modules/playwright');
const root='/tmp/asdc-r230-blades';
const html=`<!doctype html><html><script type="importmap">{"imports":{"three":"../assets/three/build/three.module.js"}}</script><body style="margin:0"><script type="module">
import * as T from 'three';import {createSpiritBlades} from './r230-spirit-blades.mjs';
const scene=new T.Scene();scene.background=new T.Color('#304557');scene.add(new T.HemisphereLight(0xffffff,0x44332f,2.1));const l=new T.DirectionalLight(0xffeedd,3);l.position.set(3,5,4);scene.add(l);
const camera=new T.PerspectiveCamera(36,2,.01,100);camera.position.set(0,3.7,7.8);camera.lookAt(0,1.3,0);
const r=new T.WebGLRenderer({antialias:true});r.setSize(960,480);document.body.appendChild(r.domElement);
const fx=createSpiritBlades(T,scene,{reducedMotion:new URLSearchParams(location.search).has('reduced')});
const targets=[{x:2.2,y:1,z:-.6,uid:'U1'},{x:2.4,y:1.3,z:.6,uid:'U2'}];
window.run=t=>{if(t===0)fx.start();fx.update(t,1.15,new T.Vector3(-2.5,1,.5),targets[0],targets);r.render(scene,camera);return {stats:fx.stats,draws:r.info.render.calls}};
window.clearFX=()=>{fx.clear();r.render(scene,camera);return {stats:fx.stats,draws:r.info.render.calls}};window.ready=true;
</script></body></html>`;
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});try{
 for(const reduced of [false,true]){
 const p=await b.newPage({viewport:{width:960,height:480}}),errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await p.route('**/r230-blades.html*',r=>r.fulfill({body:html,contentType:'text/html'}));await p.route('**/r230-spirit-blades.mjs',r=>r.fulfill({path:root+'/r230-spirit-blades.mjs',contentType:'text/javascript'}));
 await p.goto('https://playmoru.com/AfterSchoolDuelClub-Playtest/r45-duel/scene/r230-blades.html'+(reduced?'?reduced=1':''));await p.waitForFunction(()=>window.ready===true,null,{timeout:30000});
 let last;for(let i=0;i<=23;i++){last=await p.evaluate(t=>window.run(t),i*.05);if(i===10)await p.screenshot({path:root+'/'+(reduced?'mobile':'desktop')+'-blades.png'});}
 if(last.draws!==1||last.stats.count!==(reduced?5:9)||last.stats.last.some(e=>e.progress!==1||Math.hypot(...e.tip.map((v,i)=>v-(e.uid==='U1'?[2.2,1,-.6]:[2.4,1.3,.6])[i]))>1e-5))throw Error('blade endpoint');
 const cleanup=await p.evaluate(()=>window.clearFX());if(cleanup.draws||cleanup.stats.active||errors.length)throw Error('cleanup');
 console.log('BLADES',JSON.stringify({reduced,samples:24,last,cleanup,errors}));await p.close();
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
