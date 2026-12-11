// Bound each network attempt, including a stalled response body. Retry
// transport errors only, never a failed identity or parser validation.
export function createModelTransport({idleMs=12000,deadlineMs=45000,attempts=2,capacity=5,fetcher=globalThis.fetch}={}){
 let active=0,peak=0,retries=0,completed=0,failed=0;
 const queue=[];
 async function one(url,onProgress,attempt){
  const controller=new AbortController();
  let idle,reader;
  const reset=()=>{clearTimeout(idle);idle=setTimeout(()=>controller.abort(Error('model network idle timeout')),idleMs)};
  const totalTimer=setTimeout(()=>controller.abort(Error('model network deadline')),deadlineMs);
  try{
   reset();
   const res=await fetcher(url,{signal:controller.signal,cache:attempt?'reload':'default'});
   if(!res.ok){const err=Error('model HTTP '+res.status);err.permanent=res.status>=400&&res.status<500&&res.status!==408&&res.status!==429;throw err}
   reader=res.body?.getReader();if(!reader)throw Error('missing model response body');
   const chunks=[];let received=0;
   const length=Number(res.headers.get('content-length'))||0;
   while(true){
    const part=await reader.read();if(part.done)break;
    reset();if(!part.value?.byteLength)continue;
    chunks.push(part.value);received+=part.value.byteLength;
    onProgress?.({loaded:received,total:length||received,lengthComputable:length>0});
   }
   if(received<12)throw Error('empty model response');
   const data=new Uint8Array(received);let pos=0;
   for(const chunk of chunks){data.set(chunk,pos);pos+=chunk.byteLength}
   return data;
  }finally{
   clearTimeout(idle);clearTimeout(totalTimer);
   if(reader){try{await reader.cancel()}catch{}try{reader.releaseLock()}catch{}}
  }
 }
 async function download(url,onProgress){
  if(active>=capacity)await new Promise(resolve=>queue.push(resolve));
  active++;peak=Math.max(peak,active);
  try{
   for(let attempt=0;;attempt++){
    try{const bytes=await one(url,onProgress,attempt);completed++;return bytes}
    catch(e){if(e.permanent||attempt+1>=attempts){failed++;throw e}retries++}
   }
  }finally{active--;queue.shift()?.()}
 }
 return {download,get stats(){return{active,peak,queued:queue.length,retries,completed,failed}}};
}
export const modelTransport=createModelTransport();
export async function loadEmbeddedModel(loader,url,onTransfer,packed=false){
 const bytes=await modelTransport.download(url,event=>onTransfer?.(url,event));
 const gzip=bytes[0]===31&&bytes[1]===139;
 const buffer=gzip?await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():bytes.buffer;
 if(buffer.byteLength<12||new DataView(buffer).getUint32(0,false)!==0x676c5446)throw Error('invalid binary model '+url);
 // All production GLB/VRM assets are embedded. Relative resource base is
 // retained for optional study files; nonbinary study paths keep old loader.
 return loader.parseAsync(buffer,new URL('.',url).href);
}
