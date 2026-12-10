/**
 * Dynamic render budget. Does not change game simulation, actor visibility,
 * bone count, textures or camera. Never changes resolution during a cast.
 * Slow hardware may lower only the render buffer and idle shadow cadence.
 */
const LEVELS=Object.freeze([
 Object.freeze({scale:1,idleShadowHz:20,actionShadowHz:30}),
 Object.freeze({scale:.9,idleShadowHz:15,actionShadowHz:24}),
 Object.freeze({scale:.8,idleShadowHz:12,actionShadowHz:20})
]);
export function createRenderBudget({enabled=true}={}){
 let level=0,slow=0,fast=0,lastChange=-Infinity,changes=0;
 return {
  sample({p50,p95,count,now,busy=false}){
   if(!enabled||busy||count<24||!Number.isFinite(p50)||!Number.isFinite(p95)||!Number.isFinite(now)){
    slow=0;fast=0;return false;
   }
   if(p50>23||p95>38){slow++;fast=0;}
   else if(p50<17.5&&p95<23){fast++;slow=0;}
   else{slow=0;fast=0;}
   if(now-lastChange<5000)return false;
   const next=slow>=3?Math.min(LEVELS.length-1,level+1):
    fast>=10?Math.max(0,level-1):level;
   if(next===level)return false;
   level=next;lastChange=now;changes++;slow=0;fast=0;return true;
  },
  get scale(){return LEVELS[level].scale;},
  shadowHz(busy){return busy?LEVELS[level].actionShadowHz:LEVELS[level].idleShadowHz;},
  get stats(){return{enabled,level,scale:LEVELS[level].scale,changes,
   idleShadowHz:LEVELS[level].idleShadowHz,actionShadowHz:LEVELS[level].actionShadowHz};}
 };
}
