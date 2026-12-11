const {chromium}=require('/mnt/disk1/Code/AelOS/node_modules/playwright');
(async()=>{const browser=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']});try{
 const p=await browser.newPage();await p.route('https://playmoru.com/AfterSchoolDuelClub-Playtest/r45-duel/r222-audio-lab.html',r=>r.fulfill({body:'<html><body>Audio test</body></html>',contentType:'text/html'}));
 await p.route('**/r220-magic-audio.mjs*',r=>r.fulfill({path:'/tmp/asdc-r222-lab/release/r45-duel/r220-magic-audio.mjs',contentType:'text/javascript'}));
 await p.goto('https://playmoru.com/AfterSchoolDuelClub-Playtest/r45-duel/r222-audio-lab.html');
 const rows=await p.evaluate(async()=>{
  const {createMagicCueBank,magicCueKey,MAGIC_ELEMENTS}=await import('./r220-magic-audio.mjs?v=r222.1');
  const results=[];
  for(const compressor of [false,true])for(const volume of [.75,1])for(const same of [true,false]){
   const ctx=new OfflineAudioContext(2,48000*3,48000),bank=createMagicCueBank(ctx);
   const bus=ctx.createGain();let out=bus;
   if(compressor){const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-10;limiter.knee.value=6;limiter.ratio.value=12;limiter.attack.value=.003;limiter.release.value=.12;bus.connect(limiter);out=limiter;}
   out.connect(ctx.destination);
   for(let i=0;i<4;i++){
    const element=same?'electric':['electric','fire','water','ice'][i],side=i<2?-.42:.42;
    for(const phase of ['cast','travel','arrival']){
     const s=ctx.createBufferSource();s.buffer=bank.get(magicCueKey(element,phase));const g=ctx.createGain(),pan=ctx.createStereoPanner();
     g.gain.value=volume*(phase==='travel'?.32:.57*(element==='electric'?1.1:1));pan.pan.value=side;s.connect(g);g.connect(pan);pan.connect(bus);
     if(phase==='travel'){s.loop=true;s.start(.01);s.stop(1.6)}else s.start(phase==='cast'?0:1.6);
    }
   }
   const audio=await ctx.startRendering();let peak=0,clipped=0,sum=0;
   for(let c=0;c<2;c++)for(const v of audio.getChannelData(c)){peak=Math.max(peak,Math.abs(v));if(Math.abs(v)>1)clipped++;sum+=v*v;}
   results.push({compressor,volume,same,peak,clipped,rms:Math.sqrt(sum/(audio.length*2))});
  }
  return results;
 });console.log(JSON.stringify(rows,null,2));if(rows.filter(r=>r.compressor).some(r=>r.peak>=1||r.clipped))throw Error('compressed mix clipping');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
