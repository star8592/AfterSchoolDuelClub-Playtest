import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
const {chromium}=createRequire(import.meta.url)('/home/master/projects/tidebound-ground-qa-20261109/node_modules/playwright');
const ORIGIN=process.env.ASDC_QA_ORIGIN||'http://127.0.0.1:11454';
const OUT=resolve(import.meta.dirname,'evidence/r234-burst-stress');mkdirSync(OUT,{recursive:true});
const report={passed:false,checks:[],errors:[],gpu:null,stress:null};
function check(ok,label,detail){report.checks.push({pass:!!ok,label,detail});if(!ok)throw Error(label+': '+JSON.stringify(detail??null).slice(0,1000));}
const browser=await chromium.launch({headless:false,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=gl','--disable-vulkan','--disable-features=Vulkan,DefaultANGLEVulkan','--ignore-gpu-blocklist','--disable-dev-shm-usage','--window-position=10000,10000','--window-size=1440,900']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 await page.route('**/share/**',route=>route.fulfill({status:204,body:''}));
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('/share/'))errors.push(m.text())});
 page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(ORIGIN)&&!new URL(r.url()).pathname.startsWith('/share/'))errors.push('HTTP '+r.status()+' '+r.url())});
 await page.goto(ORIGIN+'/',{waitUntil:'domcontentloaded',timeout:30000});
 const result=await page.evaluate(async()=>{
  const THREE=await import('./r45-duel/assets/three/build/three.module.js');
  const {CARDS,BY_ID}=await import('./r45-duel/engine.mjs');
  const {SPELL_SIGNATURES}=await import('./r45-duel/scene/spell-response-contract.mjs');
  const {createMagicArsenal}=await import('./r45-duel/scene/magic-arsenal.mjs');
  const {createSpellContactFX}=await import('./r45-duel/scene/spell-contact-fx.mjs');
  const {createElementalVfx}=await import('./r45-duel/scene/elemental-vfx.mjs');
  const {createFlashBus}=await import('./r45-duel/scene/r207-flash-bus.mjs');
  const canvas=document.createElement('canvas');canvas.width=1440;canvas.height=900;
  canvas.style.cssText='width:100vw;height:100vh;display:block';document.body.replaceChildren(canvas);
  document.body.style='margin:0;background:#111827';
  const scene=new THREE.Scene();scene.background=new THREE.Color('#111827');
  scene.add(new THREE.HemisphereLight(0xffffff,0x344155,1.8));
  const camera=new THREE.PerspectiveCamera(48,1440/900,.1,100);camera.position.set(0,8,16);camera.lookAt(0,1,0);
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(1);renderer.setSize(1440,900,false);
  const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  const bus=createFlashBus(THREE,scene);
  const magic=createMagicArsenal(THREE,scene,{flashBus:bus});
  const contact=createSpellContactFX(THREE,scene,{flashBus:bus});
  const elemental=createElementalVfx(THREE,scene,{flashBus:bus});
  const spells=CARDS.filter(c=>c.kind==='spell');
  const signatures=Object.values(SPELL_SIGNATURES);
  const legacy=['E01','E02','E03','E04','G01','G02','T01','M01'];
  let serial=0;
  const firstMagic=spells.map((c,i)=>magic.play({type:'ASDC_R81_SPELL_RESULT',card:c.id,effect:c.effect,side:i%2?'ai':'player',serial:++serial,damage:0,directDamage:0},0));
  const firstContact=signatures.map((s,i)=>contact.play(s,{x:(i%2?1:-1)*5.2,y:.5,z:(i%7-3)*.2},0,{kind:'host'}));
  const firstLegacy=legacy.map((id,i)=>elemental.playCard({id,kind:'unit',side:i%2?'ai':'player'},0));
  const first={magic:magic.stats,contact:contact.stats,elemental:elemental.stats};
  const magicRoot=magic.root,contactRoot=scene.getObjectByName('R121_Elemental_Real_Target_Contacts'),elementalRoot=elemental.root;
  const drawByLayer={};
  for(const [name,a,b,c] of [['magic',true,false,false],['contact',false,true,false],['summon',false,false,true],['combined',true,true,true]]){
   magicRoot.visible=a;contactRoot.visible=b;elementalRoot.visible=c;renderer.render(scene,camera);drawByLayer[name]=renderer.info.render.calls;
  }
  magicRoot.visible=contactRoot.visible=elementalRoot.visible=true;
  const frameDeltas=[],renderCosts=[],drawCalls=[];let frames=0;
  let last=null,logicalNow=0;
  await new Promise(resolve=>{
   function tick(now){
    if(last!==null)frameDeltas.push(now-last);last=now;
    logicalNow+=1/60;
    const begin=performance.now();
    magic.update(logicalNow);contact.update(logicalNow);elemental.update(logicalNow);bus.update();
    renderer.render(scene,camera);renderCosts.push(performance.now()-begin);
    drawCalls.push(renderer.info.render.calls);frames++;
    if(frames<210)requestAnimationFrame(tick);else resolve();
   }
   requestAnimationFrame(tick);
  });
  const afterFirst={magic:magic.stats,contact:contact.stats,elemental:elemental.stats};
  const secondMagic=[...spells].reverse().map((c,i)=>magic.play({type:'ASDC_R81_SPELL_RESULT',card:c.id,effect:c.effect,side:i%2?'ai':'player',serial:++serial,damage:0,directDamage:0},4));
  const secondContact=[...signatures].reverse().map((s,i)=>contact.play(s,{x:(i%2?1:-1)*5.2,y:.5,z:(i%7-3)*.2},4,{kind:'host'}));
  const secondLegacy=[...legacy].reverse().map((id,i)=>elemental.playCard({id,kind:'unit',side:i%2?'ai':'player'},4));
  const second={magic:magic.stats,contact:contact.stats,elemental:elemental.stats};
  magic.update(7);contact.update(7);elemental.update(7);bus.update();renderer.render(scene,camera);
  const final={magic:magic.stats,contact:contact.stats,elemental:elemental.stats,bus:bus.stats,
   memory:renderer.info.memory,render:renderer.info.render};
  const sorted=a=>[...a].sort((x,y)=>x-y),pct=(a,p)=>{const x=sorted(a);return x[Math.min(x.length-1,Math.floor((x.length-1)*p))]||0};
  const warmFrames=frameDeltas.slice(30),warmCosts=renderCosts.slice(30);
  const perf={frames,drawByLayer,frameMs:{p50:pct(warmFrames,.5),p95:pct(warmFrames,.95),max:Math.max(...warmFrames)},
   renderMs:{p50:pct(warmCosts,.5),p95:pct(warmCosts,.95),max:Math.max(...warmCosts),firstFrameMs:renderCosts[0]},
   maxDrawCalls:Math.max(...drawCalls),finalDrawCalls:renderer.info.render.calls,
   geometryCount:renderer.info.memory.geometries,textureCount:renderer.info.memory.textures};
  const summary={gpu,coverage:{spells:spells.length,contacts:signatures.length,legacy:legacy.length},
   accepted:{magic:firstMagic.every(Boolean),contact:firstContact.every(Boolean),legacy:firstLegacy.every(Boolean),
    secondMagic:secondMagic.every(Boolean),secondContact:secondContact.every(Boolean),secondLegacy:secondLegacy.every(Boolean)},
   first,afterFirst,second,final,perf};
  magic.dispose();contact.dispose();elemental.dispose();bus.dispose();
  const bus2=createFlashBus(THREE,scene);
  const magic2=createMagicArsenal(THREE,scene,{flashBus:bus2});
  const contact2=createSpellContactFX(THREE,scene,{flashBus:bus2});
  const elemental2=createElementalVfx(THREE,scene,{flashBus:bus2});
  magic2.play({type:'ASDC_R81_SPELL_RESULT',card:'K04',effect:CARDS.find(c=>c.id==='K04').effect,side:'player',serial:9001,damage:0,directDamage:0},0);
  for(const id of ['K04','K05','K06','S03','S04'])contact2.play(SPELL_SIGNATURES[id],{x:5,y:.5,z:0},0,{kind:'unit',compact:true});
  elemental2.playCard({id:'E01',kind:BY_ID.E01.kind,side:'ai'},0);
  renderer.render(scene,camera);const realisticDrawCalls=renderer.info.render.calls;
  magic2.update(.05);contact2.update(.05);elemental2.update(.05);bus2.update();renderer.render(scene,camera);
  summary.perf.realisticOneSpellFiveTargetsOneSummonDrawCalls=realisticDrawCalls;
  summary.realisticPools={magic:magic2.stats,contact:contact2.stats,summon:elemental2.stats};
  magic2.dispose();contact2.dispose();elemental2.dispose();bus2.dispose();
  summary.perf.postDisposeMemory={...renderer.info.memory};renderer.dispose();
  return summary;
 });
 report.gpu=result.gpu;report.stress=result;
 check(result.gpu.includes('NVIDIA GeForce RTX 5070 Ti'),'real RTX 5070 Ti WebGL renderer',result.gpu);
 check(result.coverage.spells===46&&result.coverage.contacts===46&&result.coverage.legacy===8,'all three layers loaded full stress catalog',result.coverage);
 check(Object.values(result.accepted).every(Boolean),'all 200 first/second-wave casts accepted',result.accepted);
 check(result.afterFirst.magic.active===0&&result.afterFirst.contact.active===0&&result.afterFirst.elemental.active===0,'first 46+46+8 wave expires cleanly',result.afterFirst);
 check(result.second.magic.poolHits>=4&&result.second.contact.poolHits>=8&&result.second.elemental.poolHits>=7,'second wave reuses cached card/effect groups',result.second);
 check(result.second.magic.poolSize<=4&&result.second.contact.poolSize<=8&&result.second.elemental.poolSize<=7,'all inactive pools remain within hard caps',result.second);
 check(result.second.magic.poolEvictions>0&&result.second.contact.poolEvictions>0&&result.second.elemental.poolEvictions>0,'overflow resources are evicted rather than retained unbounded',result.second);
 check(result.final.magic.active===0&&result.final.contact.active===0&&result.final.elemental.active===0,'all effects inactive after teardown',result.final);
 check(result.realisticPools.magic.played===1&&result.realisticPools.contact.spawned===5&&result.realisticPools.summon.played===1,'realistic gameplay scenario uses one spell, five hits and one summoned unit',result.realisticPools);
 check(result.perf.maxDrawCalls<=430,'46+46+8 synthetic simultaneous stress remains bounded',result.perf);
 check(result.perf.realisticOneSpellFiveTargetsOneSummonDrawCalls<=120,'one real spell plus five compact area contacts and one summon stays within 120 draw calls',result.perf.realisticOneSpellFiveTargetsOneSummonDrawCalls);
 check(result.perf.drawByLayer.magic>0&&result.perf.drawByLayer.contact>0&&result.perf.drawByLayer.summon>0,'per-layer draw-call attribution captured',result.perf.drawByLayer);
 check(result.perf.frameMs.p95<33.4,'GPU browser frame interval P95 below 33.4ms',result.perf.frameMs);
 check(result.perf.postDisposeMemory.geometries===0&&result.perf.postDisposeMemory.textures===0,'all GPU geometries and textures released after teardown',result.perf.postDisposeMemory);
 check(errors.length===0,'no browser or HTTP errors',errors);
 report.passed=report.checks.every(x=>x.pass);
 await page.screenshot({path:resolve(OUT,'combined-burst.png'),fullPage:false});
}catch(e){report.errors.push(String(e))}
finally{await browser.close();writeFileSync(resolve(OUT,'r234-burst-stress-report.json'),JSON.stringify(report,null,2)+'\n');}
console.log('R234_BURST_STRESS',JSON.stringify({passed:report.passed,checks:report.checks.length,errors:report.errors,stress:report.stress}));
if(!report.passed)process.exitCode=1;
