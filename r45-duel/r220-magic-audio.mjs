// Original, deterministic elemental Foley. Build small buffers once per AudioContext;
// no extra network assets, microphone, TTS or per-frame audio synthesis.
export const MAGIC_ELEMENTS=Object.freeze(['metal','wood','water','fire','earth','electric','wind','ice','light','shadow','time','space','mind','sound','absurd']);
const TAU=2*Math.PI;
const spec={
 metal:[780,195,5],wood:[145,75,2],water:[420,210,3],fire:[90,52,2],
 earth:[57,37,1],electric:[220,57,8],wind:[350,95,2],ice:[1200,740,7],
 light:[660,330,5],shadow:[80,45,2],time:[330,440,4],space:[130,65,4],
 mind:[510,255,3],sound:[440,220,5],absurd:[260,85,3]
};
export const magicCueKey=(element,phase)=>MAGIC_ELEMENTS.includes(element)&&['cast','arrival'].includes(phase)?'r220_'+element+'_'+phase:null;
export function createMagicCueBank(ctx){
 const bank=new Map(),sr=24000;
 for(const [idx,element] of MAGIC_ELEMENTS.entries())for(const phase of ['cast','arrival']){
  const arrival=phase==='arrival',duration=arrival?(element==='electric'?.86:.67):.46;
  const n=Math.round(sr*duration),buffer=ctx.createBuffer(1,n,sr),data=buffer.getChannelData(0);
  const [high,low,partials]=spec[element];
  let rng=(0x9e3779b9^(idx*713+Number(arrival)*7919))>>>0,lp=0,prev=0,p=0,peak=0;
  for(let i=0;i<n;i++){
   const t=i/sr,u=t/duration;
   rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;const noise=(rng>>>0)/2147483648-1;
   lp+=.065*(noise-lp);const hiss=noise-lp,crack=noise-prev;prev=noise;
   const envelope=arrival?Math.min(1,t/.008)*Math.exp(-4.1*u):Math.min(1,t/.028)*(1-.5*u)*Math.min(1,(1-u)/.07);
   const f=arrival?low+(high-low)*Math.exp(-u*10):low+(high-low)*u*u;
   p+=TAU*f/sr;let tone=0;
   for(let h=1;h<=partials;h++)tone+=Math.sin(p*h*(element==='ice'?1+.032*h:1))/h;
   let v=.31*tone;
   switch(element){
    case 'electric':v=.23*tone+.46*crack*(.2+.8*Math.pow(.5+.5*Math.sin(TAU*77*t),6))+.39*lp+(arrival?.32*Math.sin(TAU*(57*t+13*Math.sin(t*4))):0);break;
    case 'fire':v=.13*tone+.62*lp+.31*hiss*(.6+.4*Math.sin(TAU*21*t));break;
    case 'water':v=.20*Math.sin(p+2.8*Math.sin(TAU*9*t))+.58*lp+.22*hiss*(.5+.5*Math.sin(TAU*13*t));break;
    case 'ice':v=.44*tone+.30*crack*Math.pow(.5+.5*Math.sin(TAU*34*t),7);break;
    case 'wind':v=.13*tone+.8*lp+.24*hiss;break;
    case 'earth':v=.34*Math.sin(p)+.68*lp+.14*crack*Math.exp(-u*12);break;
    case 'metal':v=.6*tone+.28*crack*Math.exp(-u*15);break;
    case 'wood':v=.35*tone+.55*lp*Math.pow(.5+.5*Math.sin(TAU*18*t),4);break;
    case 'time':v=.52*tone*Math.pow(.5+.5*Math.cos(TAU*8*t),9)+.12*hiss;break;
    case 'shadow':v=.45*tone+.47*lp;break;
    case 'space':v=.48*Math.sin(p+2.4*Math.sin(TAU*3*t))+.35*lp;break;
    case 'mind':v=.5*Math.sin(p+1.6*Math.sin(TAU*13*t))+.16*tone;break;
    case 'light':v=.64*tone+.14*hiss*Math.exp(-u*6);break;
    case 'sound':v=.62*tone*(.6+.4*Math.sin(TAU*15*t));break;
    case 'absurd':v=.58*Math.sin(p+3.3*Math.sin(TAU*5*t))+.16*lp;break;
   }
   data[i]=Math.tanh(v*1.25)*envelope*Math.min(1,(1-u)/.045);
   peak=Math.max(peak,Math.abs(data[i]));
  }
  // Bounded cue peak, deliberately leave mix headroom for VO and music.
  const scale=(element==='electric'?.88:.72)/Math.max(.001,peak);
  for(let i=0;i<n;i++)data[i]*=scale;
  bank.set(magicCueKey(element,phase),buffer);
 }
 return bank;
}
