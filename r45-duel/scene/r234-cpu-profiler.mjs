/** Low-overhead rolling CPU section profiler; measures synchronous wall time only. */
export function createCpuProfiler({windowSize=240,enabled=true}={}){
 const series=new Map();let total=0;
 function measure(name,fn){
  if(!enabled)return fn();
  const start=performance.now();
  try{return fn();}finally{
   const elapsed=Math.max(0,performance.now()-start);let a=series.get(name);
   if(!a){a={values:[],calls:0,total:0,max:0};series.set(name,a);}
   a.values.push(elapsed);if(a.values.length>windowSize)a.values.shift();
   a.calls++;a.total+=elapsed;a.max=Math.max(a.max,elapsed);total++;
  }
 }
 function percentile(values,p){if(!values.length)return null;const a=[...values].sort((x,y)=>x-y);return +a[Math.min(a.length-1,Math.floor((a.length-1)*p))].toFixed(3);}
 function snapshot(){const out={enabled,totalCalls:total,sections:{}};for(const [name,a] of series){out.sections[name]={samples:a.values.length,calls:a.calls,p50Ms:percentile(a.values,.5),p95Ms:percentile(a.values,.95),maxMs:+a.max.toFixed(3),meanMs:+(a.total/Math.max(1,a.calls)).toFixed(3)};}return out;}
 return {measure,snapshot,reset(){series.clear();total=0;}};
}
