const {chromium}=require('/mnt/disk1/Code/AelOS/node_modules/playwright');
const fs=require('fs'),path=require('path');
const root='/tmp/asdc-r227-lab',stage=root+'/release',assets=require('/tmp/asdc-r219-lab/verified-assets.json');
const files=new Set(fs.readFileSync(stage+'/release-files.txt','utf8').trim().split('\n'));
const mode=process.argv[2]||'candidate';
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
try{for(const [deck,seed,id] of [['classic',1,'T06'],['science',5,'S04']]){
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
 await p.locator('#end').click({timeout:15000});
 await p.waitForFunction(()=>__r45QA.round===2&&__r45QA.energy.player>=3,null,{timeout:45000});
 console.log('LOAD',deck,JSON.stringify(await p.frames().find(f=>f.url().includes('/scene/')).evaluate(()=>window.__ASDC_LOAD_METRICS)));
 const f=p.frames().find(f=>f.url().includes('/scene/'));
 await f.waitForFunction(()=>__r45SceneQA.mageGuest?.state==='ready',null,{timeout:45000});
 await p.waitForFunction(()=>__r45QA.audio.sourceStemCount===12,null,{timeout:45000});
 console.log('MAGE_READY',deck,JSON.stringify(await f.evaluate(()=>__r45SceneQA.mageGuest)));
 const button=p.locator('#hand button[data-card-id="'+id+'"]');const label=await button.innerText();if(!label.includes('雷电'))throw Error('missing element label');
 await button.click({timeout:15000});
 await p.locator('#play').click({timeout:15000});
 const event=await p.evaluate(id=>__r45QA.events.findLast(e=>e.card===id&&e.side==='player'&&e.type==='card_play'),id);
 if(!event||!event.spellOutcome.unitDamage)throw Error('no real rule damage');
 const scene=p.frames().find(f=>f.url().includes('/scene/'));
 await scene.waitForFunction(serial=>{const a=__r45SceneQA.magicArsenal.electricArc?.lastAnchor;return a?.serial===serial&&a.progress===1},event.serial,{timeout:30000});
 const arc=await scene.evaluate(()=>__r45SceneQA.magicArsenal.electricArc);
 const mage=await scene.evaluate(()=>__r45SceneQA.mageGuest);
 console.log('MAGE_CAST',deck,JSON.stringify({mage,arc}));
 if(mage.active!==event.serial||!mage.visible||mage.skinBones!==66||mage.last?.name!=='lightning'||mage.last.age<1.1||mage.last.age>2.6)throw Error('mage not active at actual arrival');
 if(Math.hypot(...arc.lastAnchor.source.map((v,i)=>v-mage.last.hand[i]))>.5)throw Error('arc not following guest hand');

 await p.waitForFunction(()=>__r45QA.audio.events.some(e=>e.type==='source-spell-cue'&&e.detail.includes('lightning:arrival:'))&&__r45QA.audio.events.some(e=>e.type==='source-spell-cue'&&e.detail.includes('lightning:cast:')),null,{timeout:30000});
 const audio=await p.evaluate(()=>({context:__r45QA.audio.audioContextState,decoded:__r45QA.audio.decodedCues,magicMusicDuck:__r45QA.audio.magicMusicDuck,travel:__r45QA.audio.magicTravel,compressor:__r45QA.audio.magicCompressor,travelEvents:__r45QA.audio.events.filter(e=>e.type.startsWith('magic-travel')),volume:__r45QA.audio.volume,events:__r45QA.audio.events.filter(e=>e.type==='source-spell-cue')}));
 console.log('LEGAL_LIGHTNING',JSON.stringify({mode,deck,seed,id,label,event,arc,audio,errors,failed}));
 if(audio.events.filter(e=>e.detail.includes(':'+event.serial+':')).length!==2||!audio.compressor||!audio.travelEvents.some(e=>e.type==='magic-travel-start'&&e.detail.startsWith(event.serial+':'))||!audio.travelEvents.some(e=>e.type==='magic-travel-stop'&&e.detail===event.serial+':arrival'))throw Error('travel timeline failed');
 if(arc.lastAnchor.targetUids.join(',')!==event.spellOutcome.targetUids.join(',')||audio.context!=='running'||errors.length||failed.length)throw Error('legal lightning regression');
 // No font-ready blocker; capture as soon as the validated effect is on screen.
 try{await p.screenshot({path:root+'/'+deck+'-legal-lightning.png',timeout:7000});}catch(e){console.log('SCREENSHOT_NOTE',String(e).slice(0,200))}
 await scene.waitForFunction(()=>__r45SceneQA.magicArsenal.electricArc.active===0&&__r45SceneQA.spellContactFX.active===0&&__r45SceneQA.mageGuest.active===null,null,{timeout:30000});
 console.log('CLEAN',deck,JSON.stringify(await scene.evaluate(()=>({arc:__r45SceneQA.magicArsenal.electricArc,contact:__r45SceneQA.spellContactFX,mage:__r45SceneQA.mageGuest}))));
 await p.locator('#audio-toggle').click();
 const muted=await p.evaluate(()=>__r45QA.audio);
 if(muted.requested||muted.magicSources!==0||muted.magicTravel.active!==0)throw Error('mute failed');
 console.log('MUTE_PASS',deck);
 await c.close();
}}finally{await b.close()}})().catch(e=>{console.error('FATAL',e);process.exitCode=1})
