const {chromium}=require('/mnt/disk1/Code/AelOS/node_modules/playwright');
const root='/tmp/asdc-r219-lab';const assets=require(root+'/verified-assets.json');
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});try{
const c=await b.newContext({viewport:process.env.MOBILE==='1'?{width:390,height:844}:{width:1280,height:720},reducedMotion:process.env.MOBILE==='1'?'reduce':'no-preference',deviceScaleFactor:1,serviceWorkers:'block'});
const p=await c.newPage(),errors=[],failed=[];p.on('pageerror',e=>{errors.push(String(e));console.log('PAGEERROR',String(e))});p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log('CONSOLE_ERROR',m.text())}});p.on('response',r=>{if(r.status()>=400){failed.push(r.status()+' '+r.url());console.log('HTTP_ERROR',r.status(),r.url())}});
await c.route(/\/r45-duel\/scene\/(scene|magic-arsenal|r217-electric-arc|r218-elemental-surfaces)\.mjs(?:\?|$)/,r=>r.fulfill({path:root+'/'+new URL(r.request().url()).pathname.split('/').pop(),contentType:'text/javascript'}));
p.on('requestfailed',r=>console.log('FAILED',r.url(),r.failure()?.errorText));
await c.route('**/r45-duel/assets/**',r=>{const key=new URL(r.request().url()).pathname.split('/r45-duel/assets/')[1];return assets[key]?r.fulfill({path:assets[key],contentType:'application/octet-stream'}):r.continue()});
await p.goto('https://playmoru.com/AfterSchoolDuelClub-Playtest/r45-duel/scene/?qa=1&release=r217lab',{waitUntil:'domcontentloaded',timeout:30000});await p.waitForFunction(()=>window.__r45SceneQA?.ready===true,null,{timeout:120000}).catch(async e=>{console.log('DIAG',JSON.stringify(await p.evaluate(()=>({ready:window.__r45SceneQA?.ready,body:document.body.innerText.slice(0,600),load:window.__ASDC_LOAD_METRICS}))));throw e});
await p.evaluate(()=>window.postMessage({type:'ASDC_R45_BOARD',player:['E01'],ai:['G02','G03'],units:{player:[{id:'E01',uid:'U1',hp:4}],ai:[{id:'G02',uid:'U2',hp:4},{id:'G03',uid:'U3',hp:4}]}},location.origin));
await p.waitForFunction(()=>__r45SceneQA.summonPresence?.entries?.length===3,null,{timeout:30000});
const cast=async(card,effect,side,serial,damage,targetUids=[])=>p.evaluate(event=>window.postMessage(event,location.origin),{type:'ASDC_R81_SPELL_RESULT',card,effect,side,serial,damage,directDamage:0,targetUids});
for(const [side,serial,uids] of [['player',8101,['U2','U3']],['ai',8102,['U1']]]){
 await cast('S04','splash',side,serial,uids.length,uids);
 await p.waitForFunction(()=>__r45SceneQA.magicArsenal.electricArc?.active===1,null,{timeout:15000});
 await p.waitForFunction(serial=>{const a=__r45SceneQA.magicArsenal.electricArc?.lastAnchor;return a?.serial===serial&&a.progress===1},serial,{timeout:30000});
 const result=await p.evaluate(()=>({arc:__r45SceneQA.magicArsenal.electricArc,draws:__r45SceneQA.drawCalls,contact:__r45SceneQA.spellContactFX}));
 console.log('TARGETS',JSON.stringify({side,uids,...result}));
 if(JSON.stringify(result.arc.lastAnchor.targetUids)!==JSON.stringify(uids)||result.arc.tracked<2)throw Error('tracking or fanout failed');
 const x=result.arc.lastAnchor.source[0];if(side==='player'?x>=-3:x<=3)throw Error('not anchored to caster');
 // Numeric regression does not wait for external fonts or screenshots.
 await p.waitForFunction(()=>__r45SceneQA.magicArsenal.active===0,null,{timeout:30000});
}
for(let i=0;i<10;i++)await cast('S04','splash',i%2?'ai':'player',7200+i,1);
await p.waitForFunction(()=>__r45SceneQA.magicArsenal.played>=12,null,{timeout:15000});
console.log('BURST',JSON.stringify(await p.evaluate(()=>__r45SceneQA.magicArsenal.electricArc)));
await p.waitForFunction(()=>__r45SceneQA.magicArsenal.active===0,null,{timeout:40000});
const stats=await p.evaluate(()=>__r45SceneQA.magicArsenal);
console.log('FINAL',JSON.stringify({arc:stats.electricArc,swarm:stats.cinematicSwarm,contact:await p.evaluate(()=>__r45SceneQA.spellContactFX),errors,failed}));
if((await p.evaluate(()=>__r45SceneQA.spellContactFX.spawned))!==3||stats.electricArc.emitted!==12||stats.electricArc.released!==12||stats.electricArc.active||errors.length||failed.length)throw Error('arc QA failed');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
