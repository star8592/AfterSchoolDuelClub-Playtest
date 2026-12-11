const {chromium}=require('/mnt/disk1/Code/AelOS/node_modules/playwright');
(async()=>{const browser=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']});try{
 const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));
 const root='/tmp/asdc-r222-lab/release/r45-duel/';
 await p.route('**/r222-lifecycle.html',r=>r.fulfill({body:'<html><body><button id="start">Start</button></body></html>',contentType:'text/html'}));
 for(const name of ['audio-engine.mjs','r220-magic-audio.mjs'])await p.route(new RegExp('/'+name.replace('.','\\.')+'(?:\\?|$)'),r=>r.fulfill({path:root+name,contentType:'text/javascript'}));
 await p.goto('https://playmoru.com/AfterSchoolDuelClub-Playtest/r45-duel/r222-lifecycle.html');
 await p.evaluate(async()=>{
  const {createDuelAudio}=await import('./audio-engine.mjs?v=r222.1');
  const a=createDuelAudio();await a.prepare({deferNetwork:true});a.setVolume('music',0);a.setVolume('sfx',1);a.setVolume('voice',0);
  window.a=a;document.querySelector('#start').onclick=()=>a.unlock().then(()=>window.unlocked=true);
 });
 await p.click('#start');await p.waitForFunction(()=>window.unlocked===true&&a.status().audioContextState==='running');
 const tests=await p.evaluate(async()=>{
  const pause=ms=>new Promise(r=>setTimeout(r,ms));
  const get=()=>a.status();
  const tests=[];
  for(let i=1;i<=10;i++)a.playMagicPhase('electric','cast',i%2?'player':'ai',i);
  tests.push({name:'burst-pool',state:get().magicTravel});
  if(get().magicTravel.active!==4||get().magicTravel.peak!==4||get().magicTravel.ended!==6)throw Error('pool');
  for(let i=1;i<=10;i++)a.playMagicPhase('electric','arrival',i%2?'ai':'player',i);
  await pause(1200);
  tests.push({name:'arrival-cleanup',state:get().magicTravel,sources:get().magicSources,duck:get().magicMusicDuck});
  if(get().magicTravel.active||get().magicSources||get().magicMusicDuck)throw Error('leak after arrival');
  a.playMagicPhase('fire','cast','player',21);a.setVolume('sfx',0);await pause(600);
  if(get().magicTravel.active||get().magicSources)throw Error('zero volume');
  tests.push({name:'volume-zero',state:get().magicTravel,sources:get().magicSources});
  a.setVolume('sfx',1);a.playMagicPhase('water','cast','ai',22);a.resetMatch();await pause(200);
  if(get().magicTravel.active||get().magicSources)throw Error('reset');
  tests.push({name:'reset',state:get().magicTravel,sources:get().magicSources});
  a.playMagicPhase('wind','cast','ai',23);a.stop();
  if(get().magicTravel.active||get().magicSources||get().requested)throw Error('mute');
  tests.push({name:'mute',state:get().magicTravel,sources:get().magicSources});
  return tests;
 });console.log(JSON.stringify({tests,errors},null,2));if(errors.length)throw Error('page errors');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
