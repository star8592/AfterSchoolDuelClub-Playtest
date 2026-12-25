/** Non-blocking WebGL2 GPU timer-query sampler. Never waits for the GPU. */
export function createGpuTimer(gl,{maxPending=6,windowSize=120}={}){
 const ext=gl?.getExtension?.('EXT_disjoint_timer_query_webgl2');
 const pending=[];const samples=[];let active=null,unsupported=!ext,disjoint=0,dropped=0,completed=0,failed=0;
 const push=value=>{samples.push(value);if(samples.length>windowSize)samples.shift();};
 function poll(){
  if(!ext)return;
  let invalid=false;
  try{invalid=!!gl.getParameter(ext.GPU_DISJOINT_EXT);}catch{failed++;return;}
  if(invalid){disjoint++;for(const q of pending){try{gl.deleteQuery(q);}catch{}}pending.length=0;return;}
  for(let i=pending.length-1;i>=0;i--){
   const q=pending[i];let ready=false;
   try{ready=!!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE);}catch{failed++;}
   if(!ready)continue;
   try{const ns=gl.getQueryParameter(q,gl.QUERY_RESULT);if(Number.isFinite(ns)&&ns>=0){push(ns/1e6);completed++;}else failed++;}catch{failed++;}
   try{gl.deleteQuery(q);}catch{failed++;}pending.splice(i,1);
  }
 }
 function begin(){
  if(!ext||active||pending.length>=maxPending)return false;
  try{active=gl.createQuery();if(!active){dropped++;return false;}gl.beginQuery(ext.TIME_ELAPSED_EXT,active);return true;}
  catch{if(active){try{gl.deleteQuery(active);}catch{}}active=null;failed++;return false;}
 }
 function end(){if(!active||!ext)return false;const q=active;active=null;try{gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(q);return true;}catch{try{gl.deleteQuery(q);}catch{}failed++;return false;}}
 function dispose(){if(active){try{gl.endQuery(ext.TIME_ELAPSED_EXT);gl.deleteQuery(active);}catch{}active=null;}for(const q of pending){try{gl.deleteQuery(q);}catch{}}pending.length=0;}
 const quantile=p=>{if(!samples.length)return null;const a=[...samples].sort((x,y)=>x-y);return +a[Math.min(a.length-1,Math.floor(p*(a.length-1)))].toFixed(3);};
 return {poll,begin,end,dispose,get stats(){return {supported:!unsupported,samples:samples.length,p50Ms:quantile(.5),p95Ms:quantile(.95),pending:pending.length,active:!!active,completed,disjoint,dropped,failed};}};
}
