import{createRequire}from'node:module';
import{mkdirSync,writeFileSync}from'node:fs';
import{resolve}from'node:path';
const{chromium}=createRequire(import.meta.url)('/home/master/projects/tidebound-ground-qa-20261109/node_modules/playwright');
const origin=process.env.ASDC_QA_ORIGIN||'http://127.0.0.1:11454';
const dir=resolve(import.meta.dirname,'evidence/r234-character-acting');mkdirSync(dir,{recursive:true});
const ids=['E03','E04','G02','G03','G04','T03','T04'];
const result={passed:false,checks:[],errors:[],views:[],note:'isolated seven-source Art Lab only; never production rollout'};
const check=(ok,label,data)=>{result.checks.push({pass:!!ok,label});if(!ok)throw Error(label+' '+JSON.stringify(data).slice(0,1800));};
const browser=await chromium.launch({headless:false,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=gl','--disable-vulkan','--ignore-gpu-blocklist','--disable-dev-shm-usage','--window-position=10000,10000','--window-size=1440,900']});
try{
 for(const[view,width]of[['desktop',1440],['portrait',430]]){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push('JS '+e.message));
  page.on('response',r=>{if(r.url().startsWith(origin)&&r.status()>=400)errors.push('HTTP '+r.status()+' '+r.url().slice(-90));});
  await page.goto(origin+'/r45-duel/scene/?qa=1&seed=23412&r147ArtLab=on&r146Cast=on&r145ActionCamera=off&r234MaterialSafe=on',{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(()=>window.__r45SceneQA?.ready===true,null,{timeout:210000,polling:250});
  const initial=await page.evaluate(()=>({url:location.href,models:window.__r45SceneQA.summonModels,
   gpu:(()=>{const c=document.querySelector('canvas'),g=c?.getContext('webgl2'),e=g?.getExtension('WEBGL_debug_renderer_info');return g?(e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER)):null})()}));
  check(initial.models.length===12,view+' all twelve summon assets loaded',initial.models.length);
  for(const id of ids){const m=initial.models.find(x=>x.id===id);check((m?.file?.includes('Skinned-R13')||m?.file?.includes('Skinned-R144')||m?.file?.includes('R234-MaterialSafe')),view+' '+id+' true skinned candidate selected',m);}
  const roster=ids.map((id,i)=>({uid:'U234'+(i+1),id,hp:8,attack:3,shield:0}));
  const player=roster.slice(0,4),ai=roster.slice(4);
  await page.evaluate(u=>window.postMessage({type:'ASDC_R45_BOARD',units:u,player:u.player.map(x=>x.id),ai:u.ai.map(x=>x.id)},location.origin),{player,ai});
  await page.waitForFunction(()=>window.__r45SceneQA.summonPresence.total===7,null,{timeout:45000});
  const readings=[];
  for(let k=0;k<6;k++){
   await page.waitForTimeout(k===0?500:3000);
   readings.push(await page.evaluate(()=>{const q=window.__r45SceneQA;return{
    actors:q.summonPresence.entries.map(a=>({id:a.id,front:a.metrics.frontDot,
     stage:a.r134JayStage||a.r135PairStage||a.r136CastStage,
     arms:a.r131Arms,legs:a.r128FullBody||a.r129FullBody||a.r130FullBody,
     shoes:a.r133ShoeContact||a.r136OriginalFoot,face:a.r140OriginalFace})),
    drawCalls:q.drawCalls,cpu:q.perf?.cpuProfiler||null};}));
  }
  for(const id of ids){
   const a=readings.map(x=>x.actors.find(v=>v.id===id));
   check(a.every(x=>x?.front>.90&&x.stage?.enabled),view+' '+id+' source actor rig/controller active and faces opponent',a[0]);
   check(a.at(-1).arms?.maxWeightedArmVertexTravel>.0001,view+' '+id+' visible weighted arm vertices actually move',a.at(-1).arms);
   const legCount=a.at(-1).legs?.independentLegFrames??a.at(-1).legs?.legFrames??0;
   check(legCount>0,view+' '+id+' actual weighted lower-body joints move during idle',a.at(-1).legs);
   check(a.every(x=>x.shoes&&(x.shoes.maxAfter??x.shoes.maxAfterPenetration??99)<.004),view+' '+id+' source shoes remain grounded',a.map(x=>x.shoes));
  }
  check(readings.every(x=>x.actors.length===7&&x.drawCalls<1750),view+' seven-source acting scene remains bounded',readings.map(x=>x.drawCalls));
  check(errors.length===0,view+' no browser/asset errors',errors);
  await page.screenshot({path:resolve(dir,view+'-seven-source-acting.jpg'),type:'jpeg',quality:78});
  result.views.push({view,gpu:initial.gpu,models:initial.models,readings});await page.close();
 }
 result.passed=true;
}catch(e){result.errors.push(String(e))}
finally{writeFileSync(resolve(dir,'r234-seven-character-acting.json'),JSON.stringify(result,null,2));await browser.close()}
console.log('R234_SEVEN_CHARACTER_ACTING',JSON.stringify({passed:result.passed,checks:result.checks.length,errors:result.errors,views:result.views.map(v=>({view:v.view,gpu:v.gpu,drawCalls:Math.max(...v.readings.map(x=>x.drawCalls)),actors:v.readings.at(-1).actors.map(a=>({id:a.id,armTravel:a.arms?.maxWeightedArmVertexTravel,legFrames:a.legs?.independentLegFrames??a.legs?.legFrames,clip:a.stage?.currentClip}))}))}));
if(!result.passed)process.exitCode=1;
