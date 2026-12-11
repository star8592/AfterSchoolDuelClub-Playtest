const {chromium}=require('/mnt/disk1/Code/AelOS/node_modules/playwright');
const fs=require('fs'),path=require('path');
const root='/tmp/asdc-r232-ringless',assets=require('/tmp/asdc-r219-lab/verified-assets.json');
const files=new Set(fs.readFileSync(root+'/release/release-files.txt','utf8').trim().split('\n'));
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
try{
 for(const reduced of [false,true]){
  const c=await b.newContext({viewport:reduced?{width:390,height:844}:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block'});
  const p=await c.newPage(),errors=[],failed=[];
  if(reduced)await p.emulateMedia({reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('response',r=>{if(r.status()>=400)failed.push(r.status()+' '+r.url())});
  await c.route('https://playmoru.com/AfterSchoolDuelClub-Playtest/**',r=>{
   let rel=new URL(r.request().url()).pathname.split('/AfterSchoolDuelClub-Playtest/')[1];
   if(rel.endsWith('/'))rel+='index.html';
   const sub=rel;
   if(files.has(sub)){
    const ext=path.extname(sub);
    return r.fulfill({path:path.join(root,'release',sub),contentType:ext==='.html'?'text/html':ext==='.ogg'?'audio/ogg':ext==='.glb'?'application/octet-stream':'text/javascript'});
   }
   if(rel.startsWith('r45-duel/assets/')&&assets[rel.slice('r45-duel/assets/'.length)])return r.fulfill({path:assets[rel.slice('r45-duel/assets/'.length)],contentType:'application/octet-stream'});
   return r.continue();
  });
  await p.goto('https://playmoru.com/AfterSchoolDuelClub-Playtest/r45-duel/?qa=1&deck=classroom&seed=2&release=r232.1&r226Mage=1',{waitUntil:'domcontentloaded',timeout:30000});
  await p.waitForFunction(()=>window.__r45QA?.sceneReady===true,null,{timeout:90000}).catch(async e=>{console.log('BOOT_DIAG',JSON.stringify({url:p.url(),body:(await p.locator('body').innerText().catch(()=>'' )).slice(0,600),frames:p.frames().map(f=>f.url()),errors,failed,qa:await p.evaluate(()=>({qa:!!window.__r45QA,keys:Object.keys(window).filter(k=>k.includes('r45'))})).catch(()=>null)}));throw e});
  const scene=p.frames().find(f=>f.url().includes('/scene/'));
  await scene.waitForFunction(()=>__r45SceneQA.mageGuest?.state==='ready',null,{timeout:45000});
  await p.waitForFunction(()=>__r45QA.audio.sourceStemCount===14,null,{timeout:45000});
  for(let i=1;i<3;i++){await p.locator('#end').click({timeout:20000});await p.waitForFunction(n=>__r45QA.round===n,i+1,{timeout:45000});}
  await p.locator('#hand button[data-card-id="Q07"]').waitFor({state:'visible',timeout:20000});
  await p.locator('#hand button[data-card-id="Q07"]').click();await p.locator('#play').click();
  const event=await p.evaluate(()=>__r45QA.events.findLast(e=>e.type==='card_play'&&e.card==='Q07'&&e.side==='player'));
  if(!event?.spellOutcome||event.spellOutcome.healed!==1)throw Error('Q07 authoritative heal missing');
  await scene.waitForFunction(serial=>{const a=__r45SceneQA.mageGuest.sides.player;return a?.active===serial&&a.last?.name==='blades'&&a.last.blades?.last?.progress===1},event.serial,{timeout:30000});
  const owners=await scene.evaluate(()=>({old:__r45SceneQA.spellImpact,arsenal:__r45SceneQA.magicArsenal}));
  if(owners.arsenal.lastBySide.player==='Q07'||owners.old.delegated<1)throw Error('duplicate primary owner');
  const mage=await scene.evaluate(()=>__r45SceneQA.mageGuest.sides.player),blades=mage.last.blades,targetUids=event.spellOutcome.targetUids;
  if(blades.count!==(reduced?5:9)||blades.draws!==1||blades.last.endpoints.length!==(reduced?5:9))throw Error('blade budget');
  if(event.spellOutcome.unitDamage>0){
   const enemy=blades.last.endpoints.filter(x=>x.role==='enemy'),self=blades.last.endpoints.filter(x=>x.role==='self');
   if(enemy.length!==(reduced?3:7)||self.length!==2||enemy.some(x=>x.progress!==1||!targetUids.includes(x.uid)))throw Error('offensive target binding');
   for(const x of enemy)if(Math.hypot(...x.tip.map((v,i)=>v-mage.last.target[i]))>.001)throw Error('blade tip endpoint');
  }else if(!blades.last.guard||blades.last.endpoints.some(x=>x.role!=='self'))throw Error('support moon shield');
  await p.waitForFunction(serial=>__r45QA.audio.events.some(e=>e.type==='source-spell-cue'&&e.detail==='blades:cast:'+serial+':player')&&__r45QA.audio.events.some(e=>e.type==='source-spell-cue'&&e.detail==='blades:arrival:'+serial+':ai'),event.serial,{timeout:30000});
  const audio=await p.evaluate(serial=>__r45QA.audio.events.filter(e=>e.type==='source-spell-cue'&&e.detail.includes('blades:')&&e.detail.includes(':'+serial+':')),event.serial);
  if(audio.length!==2||errors.length||failed.length)throw Error('audio/browser errors');
  console.log('LEGAL_LUNAR_BLADES',JSON.stringify({reduced,event,mage:{active:mage.active,played:mage.played,skipped:mage.skipped,blades},audio,errors,failed}));
  await p.screenshot({path:root+'/'+(reduced?'mobile':'desktop')+'-moon-blades.png',timeout:10000}).catch(e=>console.log('SCREENSHOT_NOTE',String(e)));
  await scene.waitForFunction(()=>__r45SceneQA.mageGuest.sides.player.active===null&&__r45SceneQA.mageGuest.sides.player.blades.draws===0,null,{timeout:30000});
  const clean=await scene.evaluate(()=>__r45SceneQA.mageGuest.sides.player);
  if(clean.visible||clean.blades.active)throw Error('cleanup');
  console.log('CLEAN',reduced,JSON.stringify({active:clean.active,visible:clean.visible,blades:clean.blades}));
  await c.close();
 }
}finally{await b.close()}})().catch(e=>{console.error('FATAL',e);process.exitCode=1})
