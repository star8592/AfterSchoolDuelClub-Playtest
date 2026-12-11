import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {renderArenaPhase,TRACKS} from './sound.mjs';
const output=new URL('./stems/',import.meta.url);fs.mkdirSync(output,{recursive:true});
const rows=[];
for(const id of TRACKS)for(const phase of ['cast','arrival']){
 const a=renderArenaPhase(id,phase),samples=a.samples;
 let peak=0,sum=0;
 const pcm=Buffer.alloc(samples.length*2);
 for(let i=0;i<samples.length;i++){const v=samples[i];if(!Number.isFinite(v))throw Error('nonfinite');peak=Math.max(peak,Math.abs(v));sum+=v*v;pcm.writeInt16LE(Math.round(v*32767),i*2)}
 const name=id+'-'+phase+'.ogg',dest=new URL(name,output);
 const p=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','s16le','-ar',String(a.sr),'-ac','1','-i','pipe:0','-c:a','libvorbis','-q:a','4',dest.pathname],{input:pcm});
 if(p.status!==0)throw Error(String(p.stderr));
 const rms=Math.sqrt(sum/samples.length);if(peak>.9||rms<.005)throw Error(name+' amplitude');
 rows.push({id,phase,file:name,sourceHit:a.sourceHit,duration:samples.length/a.sr,peak,rms,bytes:fs.statSync(dest).size});
}
fs.writeFileSync(new URL('./arena-stems.json',import.meta.url),JSON.stringify(rows,null,2));
console.log('STEMS',rows.length,'bytes',rows.reduce((s,x)=>s+x.bytes,0),'peak',Math.max(...rows.map(x=>x.peak)));
