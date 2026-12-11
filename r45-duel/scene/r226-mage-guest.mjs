// Original Techartist mage, native tracks from pinned MIT source.
// Optional guest actor: no deck, HP or character identity mutation.
import {prepare,pose} from './r226-mage-cast.mjs';
import {tracks} from './r226-mage-tracks.mjs';
import {SPELLS} from './r226-mage-stage.mjs';
import {loadEmbeddedModel} from './r223-model-transport.mjs?v=r223.1';
import {createProjectileFX} from './r226-projectile-fx.mjs?v=r229.1';
import {createSpiritBlades} from './r231-spirit-blades.mjs?v=r231.3';
import {clone as cloneSkeleton} from 'three/addons/utils/SkeletonUtils.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
export const MAGE_SPELLS=Object.freeze({T06:'lightning',S04:'lightning',K04:'fireball',K06:'pillar',K05:'ice',P07:'ice',E06:'meteor',P08:'meteor',X03:'meteor',X05:'missiles',Q07:'blades'});
const contact={fireball:2.1,pillar:3.18,lightning:1.55,spikes:2.3,ice:1.9,meteor:3.3,missiles:2.85,blades:2.6};
function createSideGuest(T,scene,side,source,{reducedMotion=false}={}){
 let ch=null,active=null,state='loading',played=0,completed=0,skipped=0,last=null;
 const hand=new T.Vector3(),target=new T.Vector3();
 const fx=createProjectileFX(T,scene,{reducedMotion});
 const blades=createSpiritBlades(T,scene,{reducedMotion});
 const ready=source.then(g=>{
  if(g.animations.length!==11||g.scene.getObjectByProperty('isSkinnedMesh',true)?.skeleton.bones.length!==66)throw Error('mage identity');
  ch=prepare({scene:cloneSkeleton(g.scene),animations:g.animations},1.72);
  ch.holder.name='R229_TECHARTIST_GUEST_'+side;ch.holder.visible=false;
  ch.skin.castShadow=false;ch.skin.receiveShadow=true;
  scene.add(ch.holder);state='ready';
 }).catch(e=>{state='failed';last={error:String(e)}});
 function stop(){if(active){completed++;active=null;}if(ch)ch.holder.visible=false;fx.clear();blades.clear();}
 function play(msg,now,targets,resolveTargets){
  const name=MAGE_SPELLS[msg.card];
  if(!name||msg.side!==side)return null;
  if(state!=='ready'||active){skipped++;return null}
  const dir=msg.side==='player'?1:-1;
  ch.holder.position.set(-dir*3.95,.055,1.55);
  const guard=msg.card==='Q07'&&!(msg.damage>0);
  const t=(msg.card==='Q07'&&!guard?targets?.find(x=>x.role!=='self'):targets?.[0])||{x:dir*1.72,y:1,z:-.18};
  target.set(t.x,t.y,t.z);
  ch.holder.rotation.y=Math.atan2(target.x-ch.holder.position.x,target.z-ch.holder.position.z);
  ch.track=tracks[name];ch.holder.visible=true;pose(ch,0);ch.holder.updateMatrixWorld(true);
  // Preserve source track phase, remapped to a readable arena contact beat.
  const hit=1.15,duration=2.6;
  active={name,serial:msg.serial,now,hit,duration,side:msg.side,targetUid:t.uid??null,targets:targets?.map(x=>({x:x.x,y:x.y,z:x.z,uid:x.uid,role:x.role}))||[],resolveTargets,guard:msg.card==='Q07'&&!(msg.damage>0)};
  played++;if(name==='blades')blades.start({guard:active.guard});else if(['fireball','ice','missiles','pillar'].includes(name)||msg.card==='P08')fx.start(name);
  last={name,serial:msg.serial,side:msg.side,hit,duration,sourceTime:0};
  return {hand:ch.bones.RightHand,hit,duration};
 }
 function update(now){
  if(!active)return;
  const a=active,age=Math.max(0,now-a.now);
  if(age>=a.duration){stop();return}
  const peak=contact[a.name],end=SPELLS[a.name].end;
  const t=age<=a.hit?age/a.hit*peak:peak+(age-a.hit)/(a.duration-a.hit)*(end-peak);
  pose(ch,t);
  const smooth=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u)};
  // Preserve the source meteor levitation envelope, separate from skeleton pose.
  ch.holder.position.y=.055+(a.name==='meteor'?(.62*smooth(t-.5)+.04*Math.sin(t*2.2)*smooth((t-1.1)/.6))*(1-smooth((t-4.05)/.6)):0);
  ch.holder.updateMatrixWorld(true);ch.bones.RightHand.getWorldPosition(hand);
  if(age<=a.hit+.065){const current=a.resolveTargets?.()||[];const first=current.find(x=>a.targetUid?x.uid===a.targetUid:!x.uid);if(!a.targetUid&&!a.targets.length&&current.length){a.targetUid=current[0].uid??null;target.set(current[0].x,current[0].y,current[0].z)}else if(first)target.set(first.x,first.y,first.z);for(const n of current)if(n.uid&&!a.targets.some(x=>x.uid===n.uid)&&a.targets.length<5)a.targets.push({...n});for(const old of a.targets){const n=current.find(x=>old.uid?x.uid===old.uid:!x.uid);if(n)Object.assign(old,n)}}
  if(a.name==='blades'){
   const enemy=a.targets.find(x=>x.role!=='self');
   if(!a.guard&&enemy){target.set(enemy.x,enemy.y,enemy.z);a.targetUid=enemy.uid;}
   const ordered=a.guard?a.targets.filter(x=>x.role==='self'):[...(enemy?[enemy]:[{x:target.x,y:target.y,z:target.z,role:'pending'}]),...a.targets.filter(x=>x.role==='self')];
   blades.update(age,a.hit,hand,target,ordered,{guard:a.guard});
  }
  else fx.update(age,a.hit,hand,target,a.targets);
  last={name:a.name,serial:a.serial,side:a.side,hit:a.hit,duration:a.duration,sourceTime:t,hand:hand.toArray(),target:target.toArray(),targetUid:a.targetUid,age,lift:ch.holder.position.y-.055,blades:blades.stats};
 }
 return {ready,play,update,stop,get stats(){return {state,played,completed,skipped,active:active?.serial??null,visible:!!ch?.holder.visible,skinBones:ch?.skin.skeleton.bones.length??0,clips:ch?Object.keys(ch.actions).length:0,last,fx:fx.stats,blades:blades.stats}}};
}

// Download and parse once, clone skeletons (not texture/geometry) for independent
// player and AI guests. A busy side uses the existing host fallback; it cannot
// suppress the other side. One guest per side bounds draw and animation cost.
export function createMageGuest(T,scene,options={}){
 const source=loadEmbeddedModel(new GLTFLoader(),new URL('../assets/research/mage.glb',import.meta.url).href);
 const sides=Object.fromEntries(['player','ai'].map(side=>[side,createSideGuest(T,scene,side,source,options)]));
 let latest='player';
 return {ready:Promise.all(Object.values(sides).map(x=>x.ready)),
  play(msg,now,targets,resolve){const result=sides[msg.side]?.play(msg,now,targets,resolve);if(result)latest=msg.side;return result||null},
  update(now){for(const guest of Object.values(sides))guest.update(now)},
  stop(){for(const guest of Object.values(sides))guest.stop()},
  get stats(){
   const a=sides.player.stats,b=sides.ai.stats;
   const recent=sides[latest].stats;
   const active=[a,b].filter(s=>s.active!==null);
   return {...recent,state:a.state==='failed'||b.state==='failed'?'failed':a.state==='ready'&&b.state==='ready'?'ready':'loading',
    played:a.played+b.played,completed:a.completed+b.completed,skipped:a.skipped+b.skipped,
    active:active.length?(recent.active??active[0].active):null,visible:active.length>0,
    activeCount:active.length,modelDownloads:1,sides:{player:a,ai:b}};
  }};
}
