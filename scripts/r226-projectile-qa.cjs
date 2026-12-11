const {chromium}=require('/mnt/disk1/Code/AelOS/node_modules/playwright');
const root='/tmp/asdc-r226-lab/release/r45-duel/scene';
const html=`<!doctype html><html><script type="importmap">{"imports":{"three":"../assets/three/build/three.module.js"}}</script><body style="margin:0"><script type="module">
import * as T from 'three';import {createProjectileFX} from './r226-projectile-fx.mjs';
const scene=new T.Scene();scene.background=new T.Color('#34465b');scene.add(new T.HemisphereLight(0xffffff,0x78604b,2));const l=new T.DirectionalLight(0xffe9cd,3);l.position.set(3,5,4);scene.add(l);
const camera=new T.PerspectiveCamera(38,2,.01,100);camera.position.set(0,4.3,7.5);camera.lookAt(0,.6,0);
const r=new T.WebGLRenderer({antialias:true});r.setSize(960,480);document.body.appendChild(r.domElement);
const fx=createProjectileFX(T,scene);
window.run=(kind,age,fromX)=>{if(age===0)fx.start(kind);fx.update(age,1.15,new T.Vector3(fromX,1.1,.5),new T.Vector3(2.2,.8,-.2));r.render(scene,camera);return {fx:fx.stats,draws:r.info.render.calls,triangles:r.info.render.triangles}};
window.clear=()=>{fx.clear();r.render(scene,camera);return {fx:fx.stats,draws:r.info.render.calls}};window.ready=true;
</script></body></html>`;
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});try{
const p=await b.newPage({viewport:{width:960,height:480}}),errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
await p.route('**/r226-projectile.html',r=>r.fulfill({body:html,contentType:'text/html'}));
await p.route('**/r226-projectile-fx.mjs',r=>r.fulfill({path:root+'/r226-projectile-fx.mjs',contentType:'text/javascript'}));
await p.goto('https://playmoru.com/AfterSchoolDuelClub-Playtest/r45-duel/scene/r226-projectile.html');await p.waitForFunction(()=>window.ready===true);
for(const kind of ['fireball','spikes']){
 const rows=[];for(let i=0;i<=23;i++){const age=i*.05;const x=await p.evaluate(({kind,age})=>window.run(kind,age,-2.2+age*.1),{kind,age});rows.push(x);}
 const last=rows.at(-1);if(last.draws!==(kind==='fireball'?2:1)||last.fx.last.progress<.999)throw Error('draw/progress');
 if(kind==='fireball'&&Math.abs(last.fx.last.source[0]-rows[17].fx.last.source[0])>.001)throw Error('launch origin changed');
 await p.screenshot({path:'/tmp/asdc-r226-lab/'+kind+'-isolated.png'});
 const cleanup=await p.evaluate(()=>window.clear());if(cleanup.draws||cleanup.fx.active)throw Error('cleanup');
 console.log('PROJECTILE',JSON.stringify({kind,samples:rows.length,last,cleanup}));
}
console.log('ERRORS',JSON.stringify(errors));if(errors.length)throw Error('errors');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
