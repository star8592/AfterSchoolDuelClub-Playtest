const {chromium}=require('/mnt/disk1/Code/AelOS/node_modules/playwright');
const root='/tmp/asdc-r217-arc';
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});try{
const c=await b.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block'});
const p=await c.newPage(),errors=[],failed=[];p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});p.on('response',r=>{if(r.status()>=400)failed.push(r.status()+' '+r.url())});
await c.route(/\/r45-duel\/scene\/(magic-arsenal|r217-electric-arc)\.mjs(?:\?|$)/,r=>r.fulfill({path:root+'/'+new URL(r.request().url()).pathname.split('/').pop(),contentType:'text/javascript'}));
await p.goto('https://playmoru.com/AfterSchoolDuelClub-Playtest/r45-duel/scene/?qa=1&release=r217lab',{waitUntil:'domcontentloaded',timeout:30000});await p.waitForFunction(()=>window.__r45SceneQA?.ready===true,null,{timeout:120000});
const cast=async(card,effect,side,serial,damage)=>p.evaluate(event=>window.postMessage(event,location.origin),{type:'ASDC_R81_SPELL_RESULT',card,effect,side,serial,damage,directDamage:0,targetUids:[]});
for(const [card,effect,side,serial,damage] of [['S04','splash','player',7101,1],['T06','confuse','ai',7102,0]]){
 await cast(card,effect,side,serial,damage);
 await p.waitForFunction(()=>__r45SceneQA.magicArsenal.electricArc?.active===1,null,{timeout:15000});
 await p.waitForTimeout(300);
 console.log('CAST',JSON.stringify({card,side,...await p.evaluate(()=>({arc:__r45SceneQA.magicArsenal.electricArc,draws:__r45SceneQA.drawCalls,swarm:__r45SceneQA.magicArsenal.cinematicSwarm}))}));
 await p.screenshot({path:root+'/'+card+'-'+side+'.png'});
 await p.waitForFunction(()=>__r45SceneQA.magicArsenal.active===0,null,{timeout:30000});
}
for(let i=0;i<10;i++)await cast('S04','splash',i%2?'ai':'player',7200+i,1);
await p.waitForFunction(()=>__r45SceneQA.magicArsenal.played>=12,null,{timeout:15000});
console.log('BURST',JSON.stringify(await p.evaluate(()=>__r45SceneQA.magicArsenal.electricArc)));
await p.waitForFunction(()=>__r45SceneQA.magicArsenal.active===0,null,{timeout:40000});
const stats=await p.evaluate(()=>__r45SceneQA.magicArsenal);
console.log('FINAL',JSON.stringify({arc:stats.electricArc,swarm:stats.cinematicSwarm,errors,failed}));
if(stats.electricArc.emitted!==12||stats.electricArc.released!==12||stats.electricArc.active||errors.length||failed.length)throw Error('arc QA failed');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
