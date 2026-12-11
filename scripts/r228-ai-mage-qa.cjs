const {chromium}=require('/mnt/disk1/Code/AelOS/node_modules/playwright');
const fs=require('fs'),path=require('path');
const root='/tmp/asdc-r228-lab',stage=root+'/release',assets=require('/tmp/asdc-r219-lab/verified-assets.json');
const files=new Set(fs.readFileSync(stage+'/release-files.txt','utf8').trim().split('\n'));
const mode=process.argv[2]||'candidate';
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
try{for(const [deck,seed,id] of [['classic',3,'T06']]){
 const c=await b.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block'});
 const p=await c.newPage(),errors=[],failed=[];
 p.on('pageerror',e=>{errors.push(String(e));console.log('PAGEERROR',String(e))});p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});p.on('response',r=>{if(r.status()>=400)failed.push(r.status()+' '+r.url())});
 if(mode==='candidate')await c.route('https://playmoru.com/AfterSchoolDuelClub-Playtest/**',r=>{
  let rel=new URL(r.request().url()).pathname.split('/AfterSchoolDuelClub-Playtest/')[1];if(rel.endsWith('/'))rel+='index.html';
  if(files.has(rel))return r.fulfill({path:path.join(stage,rel),contentType:rel.endsWith('.html')?'text/html':rel.endsWith('.ogg')?'audio/ogg':rel.endsWith('.glb')?'application/octet-stream':'text/javascript'});
  if(rel.startsWith('r45-duel/assets/')&&assets[rel.slice('r45-duel/assets/'.length)])return r.fulfill({path:assets[rel.slice('r45-duel/assets/'.length)],contentType:'application/octet-stream'});
  return r.continue();
 });
 await p.goto('https://playmoru.com/AfterSchoolDuelClub-Playtest/r45-duel/?qa=1&deck='+deck+'&seed='+seed+'&release=r227.1&r226Mage=1',{waitUntil:'domcontentloaded',timeout:30000});
 await p.waitForFunction(()=>window.__r45QA?.sceneReady===true,null,{timeout:120000}).catch(async e=>{const f=p.frames().find(f=>f.url().includes('/scene/'));console.log('STARTUP_DIAG',await f?.evaluate(()=>({load:window.__ASDC_LOAD_METRICS,body:document.body.innerText.slice(0,350)})));throw e});
 const scene=p.frames().find(f=>f.url().includes('/scene/'));
 await scene.waitForFunction(()=>__r45SceneQA.mageGuest?.state==='ready',null,{timeout:45000});
 await p.waitForFunction(()=>__r45QA.audio.sourceStemCount===12,null,{timeout:45000});
 for(const [i,id] of ['E01','E01','M01'].entries()){
  await p.waitForFunction(n=>__r45QA.round===n,i+1,{timeout:45000});
  await p.locator('#hand button[data-card-id="'+id+'"]').first().click();
  await p.locator('#play').click();
  await p.locator('#end').click({timeout:20000});
 }
 await p.waitForFunction(()=>__r45QA.events.some(e=>e.type==='card_play'&&e.side==='ai'&&e.card==='T06'&&e.spellOutcome?.unitDamage>0),null,{timeout:45000});
 const event=await p.evaluate(()=>__r45QA.events.findLast(e=>e.type==='card_play'&&e.side==='ai'&&e.card==='T06'));
 await scene.waitForFunction(serial=>{const a=__r45SceneQA.magicArsenal.electricArc?.lastAnchor;return a?.serial===serial&&a.progress===1},event.serial,{timeout:45000});
 const mage=await scene.evaluate(()=>__r45SceneQA.mageGuest),arc=await scene.evaluate(()=>__r45SceneQA.magicArsenal.electricArc);
 console.log('AI_DIRECTION_DIAG',JSON.stringify({event,mage,arc,contact:await scene.evaluate(()=>__r45SceneQA.spellContactFX)}));
 if(mage.last.side!=='ai'||mage.last.hand[0]<2||arc.lastAnchor.source[0]<2||arc.lastAnchor.targetUids.join(',')!==event.spellOutcome.targetUids.join(','))throw Error('AI direction');
 await p.waitForFunction(serial=>__r45QA.audio.events.some(e=>e.type==='source-spell-cue'&&e.detail==='lightning:arrival:'+serial+':player'),event.serial,{timeout:30000});
 const audio=await p.evaluate(()=>__r45QA.audio.events.filter(e=>e.type==='source-spell-cue'));
 console.log('AI_LEGAL',JSON.stringify({event,mage,arc,audio,errors,failed}));
 if(errors.length||failed.length||!audio.some(e=>e.detail==='lightning:cast:'+event.serial+':ai'))throw Error('AI audio');
 await scene.waitForFunction(()=>__r45SceneQA.mageGuest.active===null,null,{timeout:30000});
 console.log('AI_CLEAN',JSON.stringify(await scene.evaluate(()=>__r45SceneQA.mageGuest)));
 await c.close();
}}finally{await b.close()}})().catch(e=>{console.error('FATAL',e);process.exitCode=1})
