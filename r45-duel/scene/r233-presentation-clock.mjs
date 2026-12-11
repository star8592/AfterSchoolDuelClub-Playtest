// Foreground elapsed-time presentation with bounded jump to preserve contact
// windows. No catch-up burst on tab restore. Not a physics timestep.
export function createPresentationClock({maxStep=.25}={}){
 let last=null,paused=false,elapsed=0,discarded=0,frames=0;
 function suspend(){paused=true;last=null}
 function resume(){paused=false;last=null}
 function step(now,hidden=false){
  if(hidden){suspend();return 0}
  if(paused)resume();
  if(!Number.isFinite(now))return 0;
  if(last===null){last=now;return 0}
  const raw=Math.max(0,(now-last)/1000);last=now;
  const delta=Math.min(maxStep,raw);
  elapsed+=delta;discarded+=raw-delta;frames++;
  return delta;
 }
 return {step,suspend,resume,get stats(){return {maxStep,elapsed,discarded,frames,paused}}};
}
