const {chromium}=require('/mnt/disk1/Code/AelOS/node_modules/playwright');
const fs=require('fs'),path=require('path');
const root='/tmp/asdc-r232-ringless',stage=root+'/release',assets=require('/tmp/asdc-r219-lab/verified-assets.json');
const files=new Set(fs.readFileSync(stage+'/release-files.txt','utf8').trim().split('\n'));
const mode=process.argv[2]||'candidate';
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
try{for(const [deck,seed,id] of [['kitchen',4,'K06'],['sports',1,'P08']]){
 const c=await b.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block'});
 const p=await c.newPage(),errors=[],failed=[];
 p.on('pageerror',e=>{errors.push(String(e));console.log('PAGEERROR',String(e))});p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});p.on('response',r=>{if(r.status()>=400)failed.push(r.status()+' '+r.url())});
 if(mode==='candidate')await c.route('https://playmoru.com/AfterSchoolDuelClub-Playtest/**',r=>{
  let rel=new URL(r.request().url()).pathname.split('/AfterSchoolDuelClub-Playtest/')[1];if(rel.endsWith('/'))rel+='index.html';
  if(files.has(rel))return r.fulfill({path:path.join(stage,rel),contentType:rel.endsWith('.html')?'text/html':rel.endsWith('.ogg')?'audio/ogg':rel.endsWith('.glb')?'application/octet-stream':'text/javascript'});
  if(rel.startsWith('r45-duel/assets/')&&assets[rel.slice('r45-duel/assets/'.length)])return r.fulfill({path:assets[rel.slice('r45-duel/assets/'.length)],contentType:'application/octet-stream'});
  return r.continue();
 });
 await p.goto('https://playmoru.com/AfterSchoolDuelClub-Playtest/r45-duel/?qa=1&deck='+deck+'&seed='+seed+'&release=r232.1&r226Mage=1',{waitUntil:'domcontentloaded',timeout:30000});
 await p.waitForFunction(()=>window.__r45QA?.sceneReady===true,null,{timeout:120000}).catch(async e=>{const f=p.frames().find(f=>f.url().includes('/scene/'));console.log('STARTUP_DIAG',await f?.evaluate(()=>({load:window.__ASDC_LOAD_METRICS,body:document.body.innerText.slice(0,350)})));throw e});
 const scene=p.frames().find(f=>f.url().includes('/scene/'));
 await scene.waitForFunction(()=>__r45SceneQA.mageGuest?.state==='ready',null,{timeout:45000});
 await p.waitForFunction(()=>__r45QA.audio.sourceStemCount===14,null,{timeout:45000});
 const round=id==='K06'?4:3;
 for(let i=1;i<round;i++){await p.locator('#end').click({timeout:20000});await p.waitForFunction(n=>__r45QA.round===n,i+1,{timeout:45000});}

 await p.locator('#hand button[data-card-id="'+id+'"]').first().click();
 await p.locator('#play').click();
 const event=await p.evaluate(id=>__r45QA.events.findLast(e=>e.card===id&&e.side==='player'&&e.type==='card_play'),id);
 const expected=id==='K06'?'pillar':'meteor';
 if(event?.spellOutcome?.directDamage!==4)throw Error('direct damage');
 await scene.waitForFunction(serial=>{const a=__r45SceneQA.mageGuest.sides.player;return a?.active===serial&&a.fx?.last?.progress===1},event.serial,{timeout:60000}).catch(async e=>{console.log('HEAVY_DIAG',JSON.stringify({event,mage:await scene.evaluate(()=>__r45SceneQA.mageGuest),magic:await scene.evaluate(()=>__r45SceneQA.magicArsenal),errors,failed}));throw e});
 const mage=await scene.evaluate(()=>__r45SceneQA.mageGuest.sides.player);
 if(mage.last.name!==expected||mage.fx.last.kind!==expected||mage.last.target[0]<3)throw Error('target');
 if(Math.hypot(...mage.fx.last.position.map((v,i)=>v-mage.fx.last.target[i]))>.025)throw Error('impact endpoint');
 if(expected==='meteor'&&mage.last.lift<.3)throw Error('original levitation missing');
 await p.waitForFunction(({expected,serial})=>__r45QA.audio.events.some(e=>e.type==='source-spell-cue'&&e.detail===expected+':arrival:'+serial+':ai'),{expected,serial:event.serial},{timeout:30000});
 const audio=await p.evaluate(()=>__r45QA.audio.events.filter(e=>e.type==='source-spell-cue'));
 console.log('LEGAL_HEAVY',JSON.stringify({deck,event,mage,audio,errors,failed}));
 if(errors.length||failed.length||!audio.some(e=>e.detail===expected+':cast:'+event.serial+':player'))throw Error('audio');
 try{await p.screenshot({path:root+'/'+deck+'-heavy.png',timeout:7000})}catch(e){console.log('SCREENSHOT_NOTE',String(e).slice(0,200))}
 await scene.waitForFunction(()=>__r45SceneQA.mageGuest.active===null&&__r45SceneQA.spellContactFX.active===0,null,{timeout:30000});
 console.log('CLEAN',deck,JSON.stringify(await scene.evaluate(()=>__r45SceneQA.mageGuest)));
 await c.close();
}}finally{await b.close()}})().catch(e=>{console.error('FATAL',e);process.exitCode=1})
