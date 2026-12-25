import {createPresentationClock} from './r233-presentation-clock.mjs?v=r233.1';
import {createMageGuest} from './r226-mage-guest.mjs?v=r234.1';
import {loadEmbeddedModel,modelTransport} from './r223-model-transport.mjs?v=r223.1';
/**
 * R45 verified card-identity fighter and one-stadium renderer.
 * Models are the SAME BASE VRM MESHES as R22's E01/G01 models, not the
 * old low-detail proxy rigs.
 * Visual-only choreography; canonical core.mjs owns all damage and winners.
 */
import * as THREE from 'three';
import {r125VersionedAssetURL} from '../r125-asset-urls.mjs';
import {R208_VRM_ASSETS} from './r208-vrm-assets.mjs?v=r208.1';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from '../assets/meshopt/meshopt_decoder.mjs';
import {clone as cloneSkeleton} from 'three/addons/utils/SkeletonUtils.js';
import {extractVrm0Expressions,createVrmCharacterActing} from './vrm-character-acting.mjs';
import {r134HostIdleBeat} from './r134-host-idle-stage.mjs';
import {createVrmTwoBonePose,VRM_HERO_POSES} from './vrm-hero-pose-ik.mjs';
import {createStadium} from './stadium.mjs?v=r207.1';
import {contactStep} from './foot-contact.mjs';
import {createDuelEffects} from './duel-effects.mjs?v=r232.1';
import {createComboDirector} from './combo-director.mjs?v=r232.1';
import {createComedySpectacle} from './comedy-spectacle.mjs?v=r232.1';
import {BY_ID} from '../engine.mjs';
import {createLiveStadiumScoreboard} from './live-scoreboard.mjs';
import {createSpellImpact} from './spell-impact.mjs?v=r232.1';
import {createMagicArsenal,isCinematicCard} from './magic-arsenal.mjs?v=r232.1';
import {describeSpellContact} from './spell-response-contract.mjs?v=r232.1';
import {createSpellContactFX} from './spell-contact-fx.mjs?v=r232.1';
import {chooseCrowdAccident} from './spectator-chaos-contract.mjs';
import {createSpectatorChaosFX} from './spectator-chaos-fx.mjs?v=r232.1';
import {createBleacherPropComedy,resolveSpectatorProp} from './bleacher-prop-comedy.mjs';
import {createElementalVfx} from './elemental-vfx.mjs?v=r232.1';
import {createCardHolograms} from './card-holograms.mjs?v=r233.1';
import {createHandPlayCards} from './hand-play-cards.mjs';
import {createSummonPresence} from './summon-presence.mjs?v=r232.1';
import {faceOpponentYaw} from './summon-orientation.mjs';
import {preloadSummonModels} from './summon-models.mjs?v=r234.14';
import {createLivingCastDirector} from './living-cast-director.mjs';
import {createArenaLifeWorld} from './arena-life-world.mjs';
import {createR145RealSourceActionCamera} from './r145-source-action-camera.mjs';
import {createRenderBudget} from './r207-render-budget.mjs?v=r207.1';
import {characterMeshCastsShadow} from './r234-shadow-budget.mjs?v=r234.8';
import {createGpuTimer} from './r234-gpu-timer.mjs?v=r234.10';
import {createCpuProfiler} from './r234-cpu-profiler.mjs?v=r234.11';
import {createFlashBus} from './r207-flash-bus.mjs?v=r207.1';
import {batchHostHairIndices} from './r207-hair-index-batching.mjs?v=r207.1';
let r207FlashBus=null;
const $=id=>document.getElementById(id);
const PARAMS=new URLSearchParams(location.search);
// Both the embedded game and standalone QA must honor the same opt-in.
function r207Option(name){
 const local=PARAMS.get(name);
 if(local!==null)return local;
 try{return window.parent!==window?new URLSearchParams(window.parent.location.search).get(name):null;}
 catch{return null;}
}
const r207HostHair=r207Option('r207Hair')!=='off';
const r207SummonHair=r207Option('r207SummonHair')!=='off';
const R134_HOST_IDLE_ENABLED=(()=>{
 const local=PARAMS.get('r134Hosts');
 if(local==='off'||local==='on')return local==='on';
 try{return window.parent===window||
  new URLSearchParams(window.parent.location.search).get('r134Hosts')!=='off';}
 catch{return true;}
})();
const R131_IS_QA=()=>PARAMS.get('qa')==='1'||(()=>{
 try{return window.parent!==window&&new URLSearchParams(window.parent.location.search).get('qa')==='1';}
 catch{return false;}
})();
const MODEL_SPECS=[
 {id:'E01',name:'铃声追不上',source:'Shino-original-CC0.vrm',minBones:140,minSkins:60,color:'#fc9e73'},
 {id:'G01',name:'橡皮筋建筑师',source:'Fumiriya-original-CC0.vrm',minBones:100,minSkins:90,color:'#92b6eb'}
];
// R105 independent CC0 podium personas. These never appear as summoned cards,
// and retain full VRM 0.x J_Bip arm IK and face blendshapes.
const HOST_MODEL_SPECS=[
 {id:'E01',name:'我方决斗者',source:'Host-HairSample_Female-CC0.vrm',
  minBones:100,minSkins:2,host:true},
 {id:'G01',name:'对方决斗者',source:'Host-HairSample_Male-CC0.vrm',
  minBones:80,minSkins:2,host:true}
];
const TOTAL_REAL_ASSETS=16;
const loadingStartedAt=performance.now();
window.__ASDC_LOAD_METRICS={get transport(){return modelTransport.stats},modelsVerified:0,modelReadyMs:null,firstFrameReadyMs:null,downloadedBytes:0,knownTotalBytes:0};
// R207: bounded production frame-time telemetry, read by browser QA.
// No per-frame DOM writes, no extra rendering pass, and no gameplay changes.
const PERF_WINDOW=180;
const perfFrameMs=new Float32Array(PERF_WINDOW);
let perfFrameCount=0,perfLastFrameAt=0,perfLastPublishedAt=0;
window.__ASDC_PERF_METRICS={sampleFrames:0,frameP50Ms:null,frameP95Ms:null,
 fpsP50:null,drawCalls:null,triangles:null,textures:null,geometries:null,
 shaderPrograms:null,vfx:null};
const PHASES={idle:'人物就位',approach:'双方接近',windup:'蓄力',strike:'我方攻击',
 counter:'对方反击',retreat:'双方回位',settled:'本次交锋完成'};
const DURATION=6.45;
let renderer,scene,camera,clock,actors=[],time=0,playing=false,mode='demo',gpuTimer=null;
const r234Cpu=createCpuProfiler({windowSize:240,enabled:true});
// Separate, continuously visible native VRM duelists; the E01/G01 summon
// bodies remain independently owned by SummonPresence in the arena.
let duelistHosts=[],hostSourceActors=[];
const arenaLife=createArenaLifeWorld(Number(PARAMS.get('seed'))||20261113);
const livingCast=createLivingCastDirector(Number(PARAMS.get('seed'))||20261113,arenaLife);
const hostAction={player:{started:-100,kind:'idle'},ai:{started:-100,kind:'idle'}};
// R122: REAL Qwen voice playback only (not subtitles) drives real VRM
// mouth morphs. Each side independently owns its own original face mesh.
const hostSpeech={player:null,ai:null};
const hostSpeechSeen={player:0,ai:0};
const speechQA={started:0,stopped:0,ignored:0,
 sourceStarted:0,sourceStopped:0,sourceAbsent:0};
const R140_SOURCE_VOICES=new Set(['E03','G03','T04','E04','G02','G04','T03']);
const sourceSpeechSeen=Object.fromEntries([...R140_SOURCE_VOICES].map(id=>[id,0]));
// R121 secondary physical camera: an actual 3D cinematic inset of the
// original child, with its source facial morphs and wrist-bound painted card.
// Main wide stadium composition and manual user orbit remain untouched.
// Secondary portrait camera eliminated by R198 wide-arena rule.
// R124: show only the current podium performer in the cinematic inset.
// The wide camera stays on layer 0; no low-poly proxy replaces the real VRM.
// The game embeds scene/ as a same-origin iframe. Read the rollout
// override from either frame so ?r124Quality=legacy is a real rollback.
const r124Legacy=PARAMS.get('r124Quality')==='legacy'||(()=>{
 try{return window.parent!==window&&
   new URLSearchParams(window.parent.location.search).get('r124Quality')==='legacy'}
 catch{return false}
})();
// No portrait camera layers are allocated.
let heroLayerSide=null,heroInsetDraws=0,shadowPassRequests=0,shadowAccumulator=0;
const r124Mobile=()=>window.innerWidth<700&&(window.devicePixelRatio||1)>=1.5;
const r207Budget=createRenderBudget({enabled:!r124Legacy&&r207Option('r207Adaptive')!=='off'&&
 (PARAMS.get('r207Adaptive')==='on'||(!R131_IS_QA()&&!navigator.webdriver))});
const r124PixelRatio=()=>Math.min(window.devicePixelRatio||1,
 r124Legacy?1.5:r124Mobile()?1.2:1.5)*r207Budget.scale;
let heroLens={side:null,phase:'idle',frames:0,visible:false,
  inset:null,faceNdc:null,lastDrawCalls:0};
let heroResult={winner:null,started:-100};

let lastTime=0,frames=0,actionFrames=0,impactFrames=0,drawCount=0,renderInfo=null;
let currentPayload=null,activePhase='idle',ready=false,renderLoopActive=false,hadContact=false;
const r145ActionLens=createR145RealSourceActionCamera(THREE);
// R147 incident hotfix: R145 closeups hid the target's real hit reaction.
// Safest default is ALWAYS the R104 shared frontal court camera. Previous
// ?r145ActionCamera=on links also stay wide until the art lab explicitly
// opts in with a second key. No camera or game-rule changes for players.
// R198 permanent PC battle art rule: all automatic zoom/cut-in is disabled.
// Explicit old r145/r147 art-lab links cannot override the wide 3D battlefield.
const r145ActionCameraEnabled=false;
let r145LastShot=null;
let lastSourceIds=[],source3DAssetsVerified=false;
let horizontalFov=0;
let orbitYaw=0, orbitTargetYaw=0, orbitZoom=1, orbitBaseDistance=12;
// R131 source-art review: a separate QA-only 3/4 close camera, never a
// change to the released duel camera or normal player orbit.
let r131QaCloseup=null,r131QaAngle=Math.PI*.32;
const CAMERA_LOOK_AT=new THREE.Vector3(0,.68,-1.65);
// R104 frontal camera: actors must be legible, not top-down chess pieces.
// The R49 venue overview (8.35 units high) was an art direction regression.
const FRONT_PITCH_DESKTOP=.28; // ~15.6°; near human audience sightline
const FRONT_PITCH_PORTRAIT=.255; // preserve overview on narrow screens
const legacyCamera=(()=>{
 const v=PARAMS.get('r104Camera');
 if(v==='old'||v==='new')return v==='old';
 try{return window.parent!==window&&new URLSearchParams(window.parent.location.search).get('r104Camera')==='old'}
 catch{return false}
})();

const orbitBound=180;
let pointerDrag=null;
let lastOcclusionMode='';
const orbitClamp=(v)=>clamp(v,-orbitBound,orbitBound);
function broadcastCamera(){
 if(window.parent!==window)window.parent.postMessage({
  type:'ASDC_R48_CAMERA_ANGLE',degrees:orbitTargetYaw
 },location.origin);
}
function setOrbit(value){
 if(!Number.isFinite(value))return;
 orbitTargetYaw=orbitClamp(value);broadcastCamera();
}
function installOrbitControls(){
 const el=$('battle-canvas');
 el.style.touchAction='none';
 el.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  pointerDrag={id:e.pointerId,x:e.clientX,moved:false};
  el.setPointerCapture(e.pointerId);
 });
 el.addEventListener('pointermove',e=>{
  if(!pointerDrag||e.pointerId!==pointerDrag.id)return;
  const dx=e.clientX-pointerDrag.x;
  pointerDrag.x=e.clientX;pointerDrag.moved=true;
  setOrbit(orbitTargetYaw-dx*.27);
 });
 for(const event of ['pointerup','pointercancel','lostpointercapture']){
  el.addEventListener(event,()=>{pointerDrag=null});
 }
 el.addEventListener('wheel',e=>{
  e.preventDefault();
  orbitZoom=clamp(orbitZoom*Math.exp(e.deltaY*.001),.84,1.65);
 },{passive:false});
}
function cameraFrameStats(){
 if(!camera)return null;
 const ndc=x=>{
  const v=new THREE.Vector3(x,1.76,camera.aspect<.85?.45:1.55).project(camera);
  return {x:Number(v.x.toFixed(3)),y:Number(v.y.toFixed(3)),front:v.z>-1&&v.z<1};
 };
 const edge=camera.aspect<.85?2.55:4.45;
 const realDuelistBounds=duelistHosts.map(host=>{
  const b=new THREE.Box3().setFromObject(host.pivot,true),corners=[];
  for(const x of [b.min.x,b.max.x])
   for(const y of [b.min.y,b.max.y])
    for(const z of [b.min.z,b.max.z])
     corners.push(new THREE.Vector3(x,y,z).project(camera));
  const rect={
   left:Math.min(...corners.map(v=>v.x)),
   right:Math.max(...corners.map(v=>v.x)),
   bottom:Math.min(...corners.map(v=>v.y)),
   top:Math.max(...corners.map(v=>v.y))};
  return{side:host.side,id:host.id,
   screenRect:Object.fromEntries(Object.entries(rect).map(([k,v])=>[k,Number(v.toFixed(3))])),
   fullyVisible:rect.left>-1&&rect.right<1&&rect.top<1&&rect.bottom>-1};
 });
 return{yaw:Number(orbitYaw.toFixed(2)),targetYaw:orbitTargetYaw,
  realDuelistBounds,
  distance:Number(camera.position.distanceTo(new THREE.Vector3(0,1.3,0)).toFixed(2)),
  aspect:Number(camera.aspect.toFixed(3)),
  podiums:{player:ndc(-edge),ai:ndc(edge)},
  composition:{
   ring:new THREE.Vector3(0,.07,0).project(camera).toArray().map(v=>Number(v.toFixed(3))),
   arenaBack:new THREE.Vector3(0,1.2,-7).project(camera).toArray().map(v=>Number(v.toFixed(3))),
   stageFloor:new THREE.Vector3(0,.07,4).project(camera).toArray().map(v=>Number(v.toFixed(3))),
   lookAt:CAMERA_LOOK_AT.toArray(),
   cameraY:Number(camera.position.y.toFixed(2)),
   cameraPitchDeg:Number((Math.atan2(camera.position.y-(CAMERA_LOOK_AT.y),
     Math.hypot(camera.position.x-CAMERA_LOOK_AT.x,camera.position.z-CAMERA_LOOK_AT.z))*180/Math.PI).toFixed(2)),
   frontalCharacterStaging:!legacyCamera
  }};
}
function keepArenaVisible(){
 if(!stadiumEvidence?.group)return;
 const at=Math.abs(orbitYaw);
 // The physical jumbotron faces the front grandstand. Hide its opaque back
 // when orbiting behind the court, without affecting the authoritative HUD.
 if(liveScoreboard?.root)liveScoreboard.root.visible=at<100;
 const side=orbitYaw>=0?1:-1;
 const mode=at>=120?'back':at>=58?(side>0?'right':'left'):'front';
 if(mode===lastOcclusionMode)return;
 lastOcclusionMode=mode;
 stadiumEvidence.group.traverse(obj=>{
  const n=obj.name||'';
  if(n==='R49_Reverse_Grandstand'){
   obj.visible=at>=115;
   return;
  }
  // Rear-wall championship signage is beautiful from the front but turns
  // into a giant opaque near-camera blocker at 180 degrees.
  if(n.startsWith('3D_Championship_')){
   obj.visible=at<100;
   return;
  }
  if(n.startsWith('Gym_Side_Wall_')){
   obj.visible=at<58||!n.endsWith(String(side*11.5));
  }
  if(n==='Gym_Back_Wall'||n.startsWith('Grandstand_Back_Tier_')||
     n.startsWith('Grandstand_Riser_')||n.startsWith('Stadium_Seats_Instanced_')||
     n.startsWith('Stadium_Bleacher_Safety_Rail_')||
     n.startsWith('Stadium_Bleacher_Rail_Post_')||
     n.startsWith('Gym_Scoreboard_')){
   obj.visible=at<120;
  }
 });
}
let stadiumEvidence=null;
let duelEffects=null;
let comboDirector=null;
let comedySpectacle=null;
let liveScoreboard=null;
let mageGuest=null;
let spellImpact=null,magicArsenal=null,elementalVfx=null,spellContactFX=null,spectatorChaosFX=null,bleacherProps=null;
const spellSerials=new Set();
const hostHits={player:{time:-100,damage:0},ai:{time:-100,damage:0}};
let actualHostHits=0;
let r121ContactReceipts=0,r122AccidentReceipts=0;
let crowdCloseup=null,r123ReactionCuts=0,r123ShotWeight=0;
const pendingSpellContacts=[];
const pendingCrowdAccidents=[];
let podiumCards=null,handCards=null;
let absoluteSeconds=0;
const presentationClock=createPresentationClock();
document.addEventListener("visibilitychange",()=>{
 if(document.hidden)presentationClock.suspend();else presentationClock.resume();
});
let renderFrameTiming=0;
let choreographyQA={stride:0,guard:0,cameraOrbit:0,maxStride:0,maxOrbit:0};
let shownCards={player:[],ai:[]};
let shownUnits={player:[],ai:[]};
let pendingCombatEvents=null;
let summonPresence=null;
let summonModels=null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=v=>{const t=clamp(v,0,1);return t*t*(3-2*t)};
const phaseValue=(t,a,b)=>ease((t-a)/(b-a));
const smoothPulse=(t,a,b,c,d)=>phaseValue(t,a,b)*(1-phaseValue(t,c,d));
function checkIncoming(payload){
 if(!payload||payload.type!=='ASDC_R45_FIGHT')return false;
 if(payload.actor!=='E01'||payload.target!=='G01'||!['live','demo'].includes(payload.mode))return false;
 if(payload.mode==='demo')return !payload.event&&payload.source==='INDEPENDENT_CORE_GENERATED_DEMO_NOT_CURRENT_MATCH';
 const e=payload.event;
 return e?.type==='exchange'&&e.from==='E01'&&e.to==='G01'&&e.side==='player'&&
  Number.isInteger(e.serial)&&e.serial>0&&[e.damage,e.blocked,e.retaliation,e.retaliation_blocked].every(x=>Number.isInteger(x)&&x>=0&&x<=99)&&
  payload.noRulesMutation===true;
}
function makeScene(){
 scene=new THREE.Scene();scene.background=new THREE.Color('#192b42');scene.fog=new THREE.Fog('#192b42',17,49);
 renderer=new THREE.WebGLRenderer({canvas:$('battle-canvas'),alpha:false,antialias:true,powerPreference:'high-performance'});
 gpuTimer=createGpuTimer(renderer.getContext());
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.15;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 // R124: cache the last directional shadow between scheduled updates; the
 // second camera must NEVER render the whole shadow atlas a second time.
 renderer.shadowMap.autoUpdate=r124Legacy;renderer.shadowMap.needsUpdate=!r124Legacy;
 renderer.setPixelRatio(r124PixelRatio());
 camera=new THREE.PerspectiveCamera(36,1,.1,60);
 camera.position.set(0,4.1,9.0);camera.lookAt(CAMERA_LOOK_AT);
 const ambient=new THREE.HemisphereLight('#cddffe','#425769',1.40);
 ambient.layers.enable(1);scene.add(ambient);
 const key=new THREE.DirectionalLight('#ffdfc3',2.70);
 key.position.set(-4,8,5);key.castShadow=true;key.layers.enable(1);
 key.shadow.mapSize.set(!r124Legacy&&r124Mobile()?1024:2048,!r124Legacy&&r124Mobile()?1024:2048);
 key.shadow.camera.left=-7;key.shadow.camera.right=7;key.shadow.camera.top=7;key.shadow.camera.bottom=-7;
 key.shadow.bias=-.00018;scene.add(key);
 const rim=new THREE.DirectionalLight('#a0c9fc',2.25);rim.position.set(5,6,-4);rim.layers.enable(1);scene.add(rim);
 const fill=new THREE.DirectionalLight('#f7d6b9',.8);fill.position.set(3,3,6);fill.layers.enable(1);scene.add(fill);
 // Fully volumetric gymnasium: no 2D painted scene behind the fighters.
 stadiumEvidence=createStadium(THREE,scene,{detail:'medium',lifeWorld:arenaLife});
 duelEffects=createDuelEffects(THREE,scene);
 // The R100 director uses only validated real engine.combo_effect payloads.
 // The 3D stadium, summoners, permanent VRMs and canonical rules stay intact.
 comboDirector=createComboDirector(THREE,scene,{
  caption:$('combo-caption'),skipButton:$('skip-combo')
 });
 comedySpectacle=createComedySpectacle(THREE,scene);
 $('skip-combo').addEventListener('click',()=>{
  summonPresence?.clearComicCombo();
  comedySpectacle?.clear();
 });
 liveScoreboard=createLiveStadiumScoreboard(THREE,scene);
 r207FlashBus=createFlashBus(THREE,scene);
 spellImpact=createSpellImpact(THREE,scene,{flashBus:r207FlashBus});
 magicArsenal=createMagicArsenal(THREE,scene,{reducedMotion:reduced,flashBus:r207FlashBus});
 elementalVfx=createElementalVfx(THREE,scene,{reducedMotion:reduced,flashBus:r207FlashBus});
 spellContactFX=createSpellContactFX(THREE,scene,{reducedMotion:reduced,flashBus:r207FlashBus});
 spectatorChaosFX=createSpectatorChaosFX(THREE,scene,{reducedMotion:reduced});
 bleacherProps=createBleacherPropComedy(THREE,scene,{reducedMotion:reduced});
 podiumCards=createCardHolograms(THREE,scene);
 handCards=createHandPlayCards(THREE,scene);
  clock=new THREE.Clock();
 onResize();window.addEventListener('resize',onResize);
 installOrbitControls();
 const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
 renderInfo=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
}
function onResize(){
 if(!renderer)return;
 const w=Math.max(1,window.innerWidth),h=Math.max(1,window.innerHeight);
 // Retina phones can shade 2.25x more pixels without improving the card
 // rules. Keep a crisp 1.2x mobile image and the full desktop presentation.
 if(renderer.getPixelRatio()!==r124PixelRatio())renderer.setPixelRatio(r124PixelRatio());
 renderer.setSize(w,h,false);
 camera.aspect=w/h;
 const narrow=camera.aspect<.85;
 camera.fov=narrow?48:42;
 const tan=Math.tan(camera.fov*Math.PI/360);
 const extent=narrow?4.72:5.8;
 // Respect the visible safe region for BOTH card projections and side decks.
 // An orbit changes perspective but must never change the rules or actor IDs.
 // Both real VRM duelists stand on x=+/-5.55 podiums. R49 only fitted
 // +/-4.45 and the lower R104 eye-line exposed that cropping bug.
 // Fit ALL actual visible performers with a modest safety margin, on phone too.
 orbitBaseDistance=Math.max(narrow?11.6:10.0,
  extent/(tan*camera.aspect*.94)+(narrow?.35:.85))*
  (legacyCamera?1:1.30);
 camera.updateProjectionMatrix();
 horizontalFov=2*Math.atan(tan*camera.aspect)*180/Math.PI;
}

function indexBones(root){
 const m=new Map();let skins=0,vertices=0,bones=0,shadowCasters=0,shadowSkipped=0;
 root.traverse(o=>{
  if(o.isBone){bones++;m.set(o.name,o);}
  if(o.isSkinnedMesh)skins++;
  if(o.isMesh){vertices+=o.geometry?.index?.count||o.geometry?.attributes.position?.count||0;
   // Preserve skinned and large rigid silhouettes; small buttons, trims and
   // decorative meshes receive shadows but do not cast their own shadow map.
   o.castShadow=characterMeshCastsShadow(o);o.receiveShadow=true;o.frustumCulled=false;
   if(o.castShadow)shadowCasters++;else shadowSkipped++;
  }
 });
 return{m,skins,vertices,bones,shadowCasters,shadowSkipped};
}
const r209BoneDelta=new THREE.Quaternion();
const r209BoneEuler=new THREE.Euler(0,0,0,'XYZ');
function setBone(actor,part,x=0,y=0,z=0){
 const key='J_Bip_'+part;
 const o=actor.bones.get(key),base=actor.base.get(key);
 if(!o||!base)return;
 r209BoneEuler.set(x,y,z,'XYZ');
 r209BoneDelta.setFromEuler(r209BoneEuler);
 o.quaternion.copy(base).multiply(r209BoneDelta);
}

/* R45 embeds the exact source mesh and R20/R22 per-material character palette.
   Extra ornaments are artistic review-only accessories, not production rigs. */
function restoreR22Style(source,id,bones){
 const palette=id==='E01'?
  {hair:'#794660',top:'#eeb09e',bottom:'#35485c',shoes:'#f6b68f',iris:'#8cc8c7'}:
  {hair:'#344b5a',top:'#8db6ab',bottom:'#314b61',shoes:'#bdc0c7',iris:'#d4b7ad'};
 let recolored=0;
 const cached=new Map();
 source.traverse(o=>{
  if(!o.isMesh||!o.material)return;
  const mats=Array.isArray(o.material)?o.material:[o.material];
  let changed=false;
  const adjusted=mats.map(m=>{
   const n=(m.name||'').toUpperCase();
   const tone=n.includes('_HAIR')?palette.hair:n.includes('_TOPS_')?palette.top:
      n.includes('_BOTTOMS_')?palette.bottom:n.includes('_SHOES_')?palette.shoes:
      n.includes('_EYEIRIS_')?palette.iris:null;
   if(!tone)return m;
   changed=true;
   if(!cached.has(m.uuid)){
    const clone=m.clone();
    clone.name=(m.name||'')+'_R22_CHARACTER_PALETTE';
    clone.color?.set(tone);
    clone.needsUpdate=true;
    cached.set(m.uuid,clone);
   }
   return cached.get(m.uuid);
  });
  if(changed){o.material=Array.isArray(o.material)?adjusted:adjusted[0];recolored++;}
 });
 const accessory=[];
 const standard=(color,roughness=.55)=>new THREE.MeshStandardMaterial({color,roughness,metalness:.02,side:THREE.DoubleSide});
 function box(boneName,size,pos,color){
  const bone=bones.get('J_Bip_'+boneName);if(!bone)return null;
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),standard(color));
  mesh.position.set(...pos);mesh.castShadow=true;bone.add(mesh);
  accessory.push(mesh);return mesh;
 }
 function tube(boneName,points,radius,color){
  const bone=bones.get('J_Bip_'+boneName);if(!bone)return null;
  const c=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  const mesh=new THREE.Mesh(new THREE.TubeGeometry(c,24,radius,8,false),standard(color));
  mesh.castShadow=true;bone.add(mesh);accessory.push(mesh);return mesh;
 }
 if(id==='E01'){
  tube('C_Head',[[-.045,.16,0],[-.015,.3,.012],[.09,.37,.02],[.145,.29,.02]],.013,'#9e5664');
  const clip=box('C_Head',[.092,.017,.012],[-.09,.113,.119],'#f8d28d');if(clip)clip.rotation.z=-.25;
  tube('C_Chest',[[-.13,.09,.12],[-.08,-.05,.19],[.04,-.25,.19],[.13,-.36,.12]],.017,'#f7e3bc');
  const satchel=box('C_Hips',[.29,.27,.09],[.17,.01,.15],'#b46c54');
  if(satchel)satchel.rotation.z=.12;
  box('C_Hips',[.22,.045,.012],[.17,.03,.207],'#f7e3bc');
  box('L_Hand',[.085,.025,.16],[0,-.025,.045],'#edba85');
 }else{
  const mat=standard('#24374d',.3);
  for(const x of [-.078,.078]){
   const bone=bones.get('J_Bip_C_Head');
   if(!bone)continue;
   const mesh=new THREE.Mesh(new THREE.TorusGeometry(.067,.008,7,44),mat);
   mesh.position.set(x,.088,.128);mesh.scale.y=.77;
   bone.add(mesh);accessory.push(mesh);
  }
  tube('C_Head',[[-.012,.09,.128],[.012,.09,.128]],.008,'#24374d');
  tube('C_Chest',[[-.13,.045,.12],[-.005,-.13,.19],[.14,-.31,.13]],.02,'#b99c68');
  const bag=box('C_Hips',[.24,.32,.12],[-.17,-.035,.15],'#5d766a');
  if(bag)bag.rotation.z=-.12;
  box('C_Hips',[.21,.035,.014],[-.17,.015,.217],'#f7e3bc');
 }
 return{recolored,accessories:accessory.length,palette};
}

// Distinct original-color stories for the two *operators*, applied only to
// licensed source garments/hair, never generic geometry stand-ins or card units.
function styleHostAvatar(source,id){
 const palette=id==='E01'?
  {tops:'#ef826d',bottoms:'#552f55',shoes:'#f0a45e',hair:'#63415d'}:
  {tops:'#285d89',bottoms:'#27354e',shoes:'#a7d6ec',hair:'#614334'};
 let recolored=0;
 const variants=new Map();
 source.traverse(node=>{
  if(!node.isMesh||!node.material)return;
  const adapt=mat=>{
   const n=(mat.name||'').toLowerCase();
   const key=n.includes('_tops_')?'tops':n.includes('_bottoms_')?'bottoms':
    n.includes('_shoes_')?'shoes':n.includes('_hair_')?'hair':null;
   if(!key)return mat;
   if(!variants.has(mat.uuid)){
    const copy=mat.clone();
    copy.color?.set(palette[key]);
    copy.name=(mat.name||'')+'_R105_DISTINCT_HOST';
    variants.set(mat.uuid,copy);recolored++;
   }
   return variants.get(mat.uuid);
  };
  node.material=Array.isArray(node.material)?node.material.map(adapt):adapt(node.material);
 });
 return{recolored,accessories:0,palette};
}
async function loadActor(spec,idx,onTransfer){
 const originalURL=r125VersionedAssetURL(new URL('../assets/model/'+spec.source,location.href)).href;
 const packed=r207Option('r208Assets')!=='off'?R208_VRM_ASSETS[spec.source]:null;
 const candidateURL=packed?new URL('../assets/model/'+packed.file,location.href):null;
 if(candidateURL)candidateURL.searchParams.set('v',packed.sha.slice(0,16));
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
 let gltf,assetVariant='original';
 if(candidateURL){
  try{
   const url=candidateURL.href;
   gltf=await loadEmbeddedModel(loader,url,onTransfer);
   // A decodable but incorrect rig must also fall back, not only a failed fetch.
   const identity=indexBones(gltf.scene);
   if(identity.skins<spec.minSkins||identity.bones<spec.minBones||identity.vertices<20000)
    throw Error('R208 candidate rig identity mismatch');
   assetVariant='r208-metadata';
  }catch{
   gltf=await loadEmbeddedModel(loader,originalURL,onTransfer);
   assetVariant='original-fallback';
  }
 }else gltf=await loadEmbeddedModel(loader,originalURL,onTransfer);
 const original=gltf.scene;
 const faceExpressions=extractVrm0Expressions(gltf);
 const {m,skins,bones,vertices}=indexBones(original);
 const style=spec.host?styleHostAvatar(original,spec.id):restoreR22Style(original,spec.id,m);
 if(skins<spec.minSkins||bones<spec.minBones||vertices<20000)
  throw Error(spec.id+' R22 identity mismatch: skins='+skins+' bones='+bones);
 const box=new THREE.Box3().setFromObject(original,true),dims=box.getSize(new THREE.Vector3());
 const scale=2.12/dims.y;
 const pivot=new THREE.Group(),character=new THREE.Group();
 original.scale.setScalar(scale);original.position.set(-(box.min.x+box.max.x)/2*scale,-box.min.y*scale,-(box.min.z+box.max.z)/2*scale);
 character.add(original);pivot.add(character);
 pivot.position.set(idx===0?-1.75:1.75,0,0);
 pivot.rotation.y=faceOpponentYaw(spec.id,idx===0?'player':'ai');
 pivot.visible=false;
 scene.add(pivot);
 const base=new Map();m.forEach((b,n)=>base.set(n,b.quaternion.clone()));
 // Very restrained color accents: preserve existing VRM source facial textures
 // and mesh identity; do not replace character geometry with generic proxy.
 const actor={id:spec.id,name:spec.name,source:spec.source,model:original,
  pivot,character,bones:m,base,skins,boneCount:bones,assetVariant,triangles:Math.round(vertices/3),style,
  restX:idx===0?-1.75:1.75,side:idx===0?'left':'right',faceExpressions};
 return actor;
}
function stageText(phase,details){
 if(phase!==activePhase){
  activePhase=phase;$('phase').textContent=PHASES[phase]||phase;
 }
 if(details)$('details').textContent=details;
}
function reactActor(a,sec,absoluteSec){
 const left=a.side==='left';
 const sign=left?1:-1;
 const approach=smoothPulse(sec,.8,1.5,3.55,4.7);
 const attack=left?smoothPulse(sec,2.1,2.43,2.85,3.16):
   smoothPulse(sec,3.17,3.43,3.8,4.08);
 const block=left?smoothPulse(sec,3.75,3.86,4.12,4.42):
   smoothPulse(sec,2.69,2.8,3.16,3.5);
 const hit=left?smoothPulse(sec,3.84,3.90,4.15,4.35):
   smoothPulse(sec,2.79,2.9,3.20,3.46);
 const idle=Math.sin(absoluteSec*1.43+(left?0:1.8))*.022;
 // A planted, alternating step cycle, driven only during approach/retreat.
 // Smoothly return the original source rig to rest between exchanges.
 const locomotion=smoothPulse(sec,.62,1.03,4.16,5.18);
 const walkPhase=sec*11.2+(left?0:Math.PI);
 const stride=.34*locomotion*Math.sin(walkPhase);
 const guard=.11*block;
 if(left){
  choreographyQA.stride=Number(stride.toFixed(4));
  choreographyQA.guard=Number(guard.toFixed(4));
  choreographyQA.maxStride=Math.max(choreographyQA.maxStride,Math.abs(stride));
 }
 a.pivot.position.x=a.restX+sign*(approach*.86+attack*.29-hit*.12);
 a.pivot.position.y=.016*Math.sin(absoluteSec*1.7+(left?0:2))+(attack*.065);
 a.pivot.rotation.y=faceOpponentYaw(a.id,left?'player':'ai')+sign*(attack*.20+block*.13);
 a.pivot.rotation.z=sign*(-attack*.11+hit*.16);
 a.character.rotation.x=attack*.10-hit*.14;
 a.character.rotation.z=sign*(-attack*.14+hit*.16);
 // Bone rotations are measured relative to this character's actual VRM rest
 // pose. Both characters retain unique mesh, skeleton, skin and face.
 setBone(a,'C_Spine',idle*.30,0,sign*(-attack*.12+hit*.15));
 setBone(a,'C_Chest',idle*.55-attack*.18+hit*.17,0,sign*(-attack*.12+hit*.16));
 setBone(a,'C_Head',idle*.6,0,sign*(-attack*.09+hit*.13));
 setBone(a,'R_UpperArm',-.95*attack-.28*block,0,-1.12+.35*attack);
 setBone(a,'R_LowerArm',-.60*attack-.2*block,0,-.08);
 setBone(a,'L_UpperArm',-.26*attack-.45*block,0,1.12-.25*attack);
 setBone(a,'L_LowerArm',-.25*block,0,.08);
 setBone(a,'L_UpperLeg',stride,0,0);
 setBone(a,'R_UpperLeg',-stride,0,0);
 setBone(a,'L_LowerLeg',Math.max(0,-stride)*.8,0,0);
 setBone(a,'R_LowerLeg',Math.max(0,stride)*.8,0,0);
 // Guard reads through the actual upper body rather than a proxy object.
 setBone(a,'C_LeftShoulder',0,0,guard*sign);
 if(attack>.03||hit>.03)actionFrames++;
 if(hit>.1)impactFrames++;
}
// Two podium humans now use *different* genuine CC0 source VRMs from the
// 14 summon identities. Never clone E01/G01 cards as their operators.
function makeDuelistHosts(){
 if(hostSourceActors.length!==2||hostSourceActors.some(h=>
    actors.some(unit=>unit.source===h.source)))
  throw Error('R105 host/source identity collision');
 duelistHosts=hostSourceActors.map((actor,i)=>{
  const pivot=cloneSkeleton(actor.pivot);
  pivot.name='R74_PERMANENT_DUELIST_'+actor.id;
  pivot.position.set(i===0?-5.55:5.55,.48,.60);
  pivot.rotation.y=faceOpponentYaw(actor.id,i===0?'player':'ai');
  pivot.visible=true;scene.add(pivot);
  const {m,bones,skins}=indexBones(pivot),base=new Map();
  m.forEach((bone,key)=>base.set(key,bone.quaternion.clone()));
  if(skins<actor.skins||bones<actor.boneCount)
   throw Error('R74 permanent duelist clone lost source VRM skin/bones '+actor.id);
  const pose=createVrmTwoBonePose(THREE,pivot,actor.id);
  if(!pose)throw Error('R85 two-bone IK control missing for duelist '+actor.id);
  const face=createVrmCharacterActing(THREE,pivot,{id:actor.id,
   expressions:actor.faceExpressions,sourceRest:actor.base});
  // Released by default after exact-index and combat regression; opt out via URL.
  // Original identity gates and source rig remain unchanged.
  const hairBatch=r207HostHair?batchHostHairIndices(THREE,pivot):null;
  return{id:actor.id,pivot,bones:m,base,pose,face,hairBatch,
   choreography:{phase:'idle',draw:0,display:0,cast:0,recoil:0},
   side:i===0?'player':'ai',baseX:pivot.position.x,
   sourceRig:actor.source,assetVariant:actor.assetVariant,hostAvatar:i===0?'HOST_FEMALE':'HOST_MALE',sourceBones:bones,skinnedMeshes:skins};
 });
}
// R85: A full-body, believable baseline for permanent podium duelists.
// We solve BOTH real shoulder-elbow-wrist chains every frame, including when
// no cards are played; old R74 only rolled shoulders, leaving open A/T arms.
const DUELIST_POSE_SPEC=Object.freeze({
 // Expressive children: source VRM IK wrist positions relative to the
 // actual chest. Raise the illustrated card above shoulder/head height,
 // snap it forward, then recoil. No proxy limbs / no detached card hologram.
 E01:{hold:{R:[.035,-.12,-.16],L:[-.14,-.27,-.06]},
  draw:{R:[.075,-.26,-.01],L:[-.12,-.08,-.11]},
  show:{R:[.55,.43,-.45],L:[-.15,.12,-.20]},
  cast:{R:[.50,.31,-.39],L:[-.10,.30,-.22]},
  guard:{R:[.11,.32,-.16],L:[-.16,.23,-.23]},
  victory:{R:[.13,.64,-.15],L:[-.23,.52,-.16]},
  defeat:{R:[.08,.36,-.07],L:[-.11,.35,-.07]}},
 G01:{hold:{R:[.045,.12,-.18],L:[-.17,-.26,-.07]},
  draw:{R:[.06,-.26,-.01],L:[-.16,-.13,-.09]},
  show:{R:[.52,.48,-.43],L:[-.25,.28,-.16]},
  cast:{R:[.54,.36,-.37],L:[-.04,.18,-.19]},
  guard:{R:[.12,.35,-.15],L:[-.20,.25,-.18]},
  victory:{R:[.25,.70,-.10],L:[-.20,.43,-.12]},
  defeat:{R:[.10,.37,-.08],L:[-.10,.35,-.08]}}
});
function updateDuelistHosts(seconds){
 const ageOf=side=>seconds-hostAction[side].started;
 const hitAgeOf=side=>seconds-hostHits[side].time;
 const busy=side=>(ageOf(side)>=0&&ageOf(side)<2.6)||
  (hitAgeOf(side)>=0&&hitAgeOf(side)<.9);
 const ambientActs=livingCast.update(seconds,{
  busyPlayer:busy('player'),busyAi:busy('ai'),reduced});
 for(const line of livingCast.drainDialogue())
  reply('ASDC_R112_DIALOGUE',line);
 const targetVector=new THREE.Vector3(),targetOut={R:[0,0,0],L:[0,0,0]};
 for(const host of duelistHosts){
  const side=host.side,gesture=hostAction[side],strike=hostHits[side];
  const age=seconds-gesture.started,hitAge=seconds-strike.time;
  const breath=Math.sin(seconds*1.18+(side==='player'?0:1.6));
  const glance=Math.sin(seconds*.52+(side==='player'?.4:2.1));
  const sign=side==='player'?1:-1;
  // R120 full readable card choreography, using the original VRM elbow IK.
  // Each card has a low draw, an ABOVE-SHOULDER proud reveal, a full arm
  // forward snap and a bodily aftershock. All phrases are interruptible.
  const draw=smoothPulse(age,.015,.18,.45,.83);
  const display=smoothPulse(age,.29,.68,1.20,1.56);
  const cast=smoothPulse(age,1.19,1.39,1.78,2.30);
  const follow=smoothPulse(age,1.57,1.71,1.99,2.49);
  const recoil=smoothPulse(hitAge,.015,.09,.29,.88);
  const act=ambientActs[side],strength=act.weight||0;
  const victory=act.type==='dance'?Math.max(0,strength):0;
  const defeat=act.type==='defeat'?Math.max(0,strength):0;
  const ceremony=Math.max(victory,defeat);
  const cardWeight=ceremony>.005?0:1;
  const doDraw=draw*cardWeight,doDisplay=display*cardWeight,
   doCast=cast*cardWeight,doFollow=follow*cardWeight;
  const actionStrength=Math.max(doDraw,doDisplay,doCast,doFollow,recoil,ceremony);
  const r134Idle=R134_HOST_IDLE_ENABLED?
   r134HostIdleBeat(host.id,seconds,{busy:actionStrength,reduced}):null;
  // R120 campus-comedy exaggeration. Irregular unique individual beats,
  // not a passive, genteel shoulder sway while waiting between turns.
  const idleBlend=(1-actionStrength)*strength*(reduced?.45:1.55);
  const inspectCard=(act.type==='inspect'?idleBlend:0);
  // The podium actors share the same stance schedule as the 3D summoned
  // units. Their standing foot remains on the plinth instead of bobbing
  // along with the entire puppet during victory choreography.
  const footwork=act.type==='dance'?
   contactStep(seconds,act.stage,side==='player'?0:1,reduced):null;
  const legSwing=footwork?.lift||0;
  // Small physical hops are timed to the exact card release or victory,
  // never random full-body idle bobbing. The opponent has a different
  // tempo and larger right arm follow-through, not cloned mirror motion.
  const intensity=reduced?.28:1;
  const cardHop=doCast*Math.abs(Math.sin(Math.PI*Math.max(0,Math.min(1,(age-1.2)/1.08))))*.095*intensity;
  const winnerHop=victory*.19*Math.max(0,Math.sin(seconds*11.7+(side==='player'?.2:1.1)))*intensity;
  host.pivot.position.x=host.baseX+
    sign*(.13*doCast+.09*doFollow-.25*recoil)+
    sign*.14*victory-sign*.13*defeat+
    .018*glance*(1-actionStrength)+sign*(act.step||0)*idleBlend*
      (footwork?.stance?.32:1)+(r134Idle?.shiftX||0);
  host.pivot.position.y=.48+.012*breath+cardHop+winnerHop+
    (footwork?0:(act.jump||0)*idleBlend*.6)+(r134Idle?.liftY||0);
  host.pivot.rotation.y=faceOpponentYaw(host.id,side)+sign*(.21*doDisplay+.29*doCast)+
    sign*(act.headYaw||0)*idleBlend*.30+
    sign*.16*victory-sign*.12*defeat+(r134Idle?.yaw||0);
  host.pivot.rotation.z=sign*(-.12*doCast+.15*doFollow+.23*recoil-
    .095*victory+.24*defeat)+.011*glance+
    sign*(act.tilt||0)*idleBlend;
  // Facial blink and the source VRM blendshapes remain animated independently.
  const lifeMood=arenaLife.read('host:'+side,seconds);
  // Winner/loser and attack states deform the actual original face mesh.
  const faceMood=recoil>.13?'surprised':defeat>.10?'sorrow':
   victory>.10?'joy':doCast>.18?(side==='player'?'joy':'angry'):
   doDisplay>.16?'surprised':null;
  const faceMoodAmount=faceMood==='sorrow'?.98*defeat:
   faceMood==='joy'?.92*Math.max(victory,doCast):
   faceMood==='angry'?.79*doCast:
   faceMood==='surprised'?Math.max(.85*recoil,.68*doDisplay):0;
  const voice=hostSpeech[side];
  if(voice&&seconds>voice.started+voice.duration+.1)hostSpeech[side]=null;
  const speaking=hostSpeech[side];
  host.face.update(seconds,{seed:side==='player'?.35:2.7,
   suppressEntrance:true,suppressGesture:true,
   emotion:faceMood,emotionAmount:faceMoodAmount,
   speech:speaking,
   // Trigger authentic VRM joy/fun morphs for card reveal/cast; during hits
   // return the face to neutral instead of smiling through damage.
   previewAmount:recoil>.14||defeat>.18?0:Math.max(doDisplay*.92,
    doCast*1.0,doFollow*.80,victory*.96,
    inspectCard*.29,(act.type==='laugh'||act.type==='smirk'?idleBlend*.68:0),
    lifeMood?.emotion==='elated'?.60:
    lifeMood?.emotion==='playful'?.32:0)});
  setBone(host,'C_Spine',.014*breath-.17*doCast+.24*recoil+
   .16*victory+.21*defeat+(act.chest||0)*idleBlend*.36+(r134Idle?.spinePitch||0),0,
   sign*(.015*glance-.12*doCast+.18*recoil)+(r134Idle?.spineRoll||0));
  setBone(host,'C_Chest',.015*breath-.15*doDisplay-.30*doCast+
   .24*recoil-.17*victory+.24*defeat+
   (act.chest||0)*idleBlend+(r134Idle?.chestPitch||0),sign*.09*doDisplay,
   sign*(-.12*doCast+.16*recoil)+(r134Idle?.chestRoll||0));
  // A short speaking nod on the source head bone creates visible
  // participation without rotating a proxy body away from the opponent.
  const syllableNod=speaking?
   Math.sin((seconds-speaking.started)*13.1+(side==='ai'?.7:0))*.032:0;
  setBone(host,'C_Head',-.030*inspectCard-.12*doDisplay-.13*doCast+
   .27*recoil-.13*victory+.28*defeat+(act.headPitch||0)*idleBlend+
   syllableNod+(r134Idle?.headPitch||0),
   sign*(.065*glance+.13*doDisplay+(act.headYaw||0)*idleBlend)+(r134Idle?.headYaw||0),
   sign*.02*glance+(r134Idle?.headRoll||0));
  setBone(host,'L_UpperLeg',.026*glance-.10*doCast+.16*recoil+
   .20*victory-.27*defeat+(footwork?.swing==='L'?legSwing*2:0)+(r134Idle?.thighL||0),0,0);
  setBone(host,'R_UpperLeg',-.026*glance+.11*doCast-.12*recoil+
   .18*victory-.27*defeat+(footwork?.swing==='R'?legSwing*2:0)+(r134Idle?.thighR||0),0,0);
  setBone(host,'L_LowerLeg',.02*doCast-.16*defeat+
   (footwork?.swing==='L'?-legSwing:0)+(r134Idle?.kneeL||0),0,0);
  setBone(host,'R_LowerLeg',-.02*doCast-.16*defeat+
   (footwork?.swing==='R'?-legSwing:0)+(r134Idle?.kneeR||0),0,0);
  // We restore BOTH source arm segments before IK, avoiding accumulating
  // twist from frame to frame or mixing cinematic and game idle rigs.
  for(const name of ['R_UpperArm','R_LowerArm','L_UpperArm','L_LowerArm']){
   const key='J_Bip_'+name,bone=host.bones.get(key),base=host.base.get(key);
   if(bone&&base)bone.quaternion.copy(base);
  }
  const specs=DUELIST_POSE_SPEC[host.id];
  for(const hand of ['R','L']){
   targetVector.set(...specs.hold[hand]);
   const idleShift=hand==='R'?.011*breath:-.009*breath;
   targetVector.y+=idleShift;
   if(hand==='R')targetVector.y+=.12*inspectCard;
   if(r134Idle)targetVector.add(new THREE.Vector3(
    ...(hand==='R'?r134Idle.handR:r134Idle.handL)));
   const actingHand=act[hand==='R'?'right':'left'];
   if(actingHand)for(let j=0;j<3;j++)targetVector.setComponent(j,
    targetVector.getComponent(j)+actingHand[j]*idleBlend);
   for(const [phase,amount] of [[specs.draw,doDraw],
      [specs.show,doDisplay],[specs.cast,doCast],
      [specs.guard,recoil],[specs.victory,victory],[specs.defeat,defeat]]){
    targetVector.lerp(new THREE.Vector3(...phase[hand]),Math.min(1,amount));
   }
   if(hand==='R'&&doFollow>.01){
    targetVector.x+=sign*.055*doFollow;
    targetVector.y-=.12*doFollow;
   }
   targetOut[hand]=targetVector.toArray();
  }
  host.pose.applyTargets(targetOut,VRM_HERO_POSES[host.id].pole);
  // Apply element-specific recoil only after the existing R120 body, face
  // and wrist choreography has solved. No changed camera or card timeline.
  const r121Age=seconds-strike.time;
  if(strike.element&&r121Age>=0&&r121Age<.88){
   const envelope=Math.sin(Math.PI*r121Age/.88);
   const kind=strike.element;
   const lean=({wind:.18,electric:.13,fire:.12,water:.14,ice:.025,
     time:.012,earth:.11,metal:.10,absurd:.19,space:.14})[kind]??.10;
   host.pivot.rotation.z+=sign*lean*envelope;
   host.pivot.position.x+=-sign*(kind==='wind'?.17:kind==='time'?.012:.08)*envelope;
   host.pivot.rotation.x+=(kind==='electric'?.075*Math.sin(r121Age*55):
      kind==='ice'?.025*Math.sin(r121Age*27):kind==='absurd'?.075*Math.sin(r121Age*19):0)*envelope;
   const chest=host.bones.get('J_Bip_C_Chest');
   if(chest)chest.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(
     new THREE.Vector3(0,0,1),sign*lean*.38*envelope));
  }
  host.choreography={phase:victory>.1?'victory_jump':defeat>.1?'loss_despair':
    recoil>.1?'hit':doFollow>.22?'follow_through':doCast>.1?'cast':
    doDisplay>.1?'raise_card':doDraw>.1?'draw':idleBlend>.08?act.type:'idle',
    draw:+doDraw.toFixed(3),display:+doDisplay.toFixed(3),
    cast:+doCast.toFixed(3),follow:+doFollow.toFixed(3),
    victory:+victory.toFixed(3),defeat:+defeat.toFixed(3),
    hop:+(cardHop+winnerHop).toFixed(3),
    recoil:+recoil.toFixed(3),
    speaking:!!speaking,speechSerial:speaking?.serial??null,
    inspected:+inspectCard.toFixed(3),livingBeat:act.type,
    r134Idle:r134Idle?{story:r134Idle.story,
     strength:r134Idle.strength,phase:r134Idle.phase,
     headYaw:+r134Idle.headYaw.toFixed(4),
     thighL:+r134Idle.thighL.toFixed(4),thighR:+r134Idle.thighR.toFixed(4),
     inspect:r134Idle.inspect,challenge:r134Idle.challenge}:null,
    footContact:footwork?{stance:footwork.stance,
      lift:+footwork.lift.toFixed(4),stage:act.stage}:null,
    livingStrength:+idleBlend.toFixed(3)};
 }
}
function inspectDuelistPosture(host){
 const measure=side=>{
  const base='J_Bip_'+side+'_';
  const upper=host.bones.get(base+'UpperArm'),elbow=host.bones.get(base+'LowerArm'),
   hand=host.bones.get(base+'Hand');
  if(!upper||!elbow||!hand)return null;
  const a=upper.getWorldPosition(new THREE.Vector3()),b=elbow.getWorldPosition(new THREE.Vector3()),
   w=hand.getWorldPosition(new THREE.Vector3()),upperDir=b.clone().sub(a).normalize();
  return {drop:+upperDir.y.toFixed(3),spread:+Math.abs(upperDir.x).toFixed(3),
   worldHand:w.toArray().map(v=>+v.toFixed(3)),
   wristToShoulder:+w.distanceTo(a).toFixed(3)};
 };
 return {phase:host.choreography.phase,...host.choreography,
  arms:{R:measure('R'),L:measure('L')},
  ik:host.pose.inspect().arms,face:host.face.inspect().mode};
}


function play(payload){
 if(!checkIncoming(payload))throw Error('R45 fight validation: only real E01 vs G01 roles accepted');
 currentPayload=structuredClone(payload);mode=payload.mode;playing=true;
 actors.forEach(a=>a.pivot.visible=true);
 time=0;hadContact=false;
 if(duelEffects){duelEffects.pulse('player',absoluteSeconds);duelEffects.pulse('ai',absoluteSeconds)}
 stageText('approach',mode==='demo'?'独立角色对打试演 · 不改变当前牌局':
  '来自真实对局 · 交锋事件 #'+payload.event.serial);
 const ev=payload.event;
 $('evidence').textContent=ev?
  '规则实算：伤害 '+ev.damage+' / 格挡 '+ev.blocked+' / 反击 '+ev.retaliation+' · 不重新扣血':
  '独立动作试演，非实际牌局 · 真实 E01 与 G01 源人物网格';
 $('replay').hidden=false;
}
function loop(){
 requestAnimationFrame(loop);
 if(!renderer||!renderLoopActive)return;
 gpuTimer?.poll();
 const frameNow=performance.now();
 if(perfLastFrameAt){
  perfFrameMs[perfFrameCount%PERF_WINDOW]=Math.min(1000,frameNow-perfLastFrameAt);
  perfFrameCount++;
 }
 perfLastFrameAt=frameNow;
 const delta=presentationClock.step(frameNow,document.hidden);
 if(document.hidden)return;
 if(playing)time=Math.min(DURATION,time+delta);
 let t=time;
 if(t<1.4)stageText('approach');
 else if(t<2.4)stageText('windup');
 else if(t<3.13)stageText('strike');
 else if(t<4.22)stageText('counter');
 else if(t<5.25)stageText('retreat');
 else stageText('settled');
 absoluteSeconds+=delta;
 liveScoreboard?.update(performance.now());
 stadiumEvidence?.update?.(absoluteSeconds,{reduced});
 spellImpact?.update(absoluteSeconds);
 elementalVfx?.update(absoluteSeconds);
 spellContactFX?.update(absoluteSeconds);
 spectatorChaosFX?.update(absoluteSeconds);
 bleacherProps?.update(absoluteSeconds);
 // All props update inside the 3D arena; 3 phases, then remove cleanly.
 comboDirector?.update(absoluteSeconds,reduced);
 comedySpectacle?.update(absoluteSeconds,reduced);
 const impactCombo=comboDirector?.drainImpact();
 if(impactCombo){
  // The R100 source event has already been strictly normalized, and only
  // the exact animation payoff frame may start the extra 3D celebration.
  comedySpectacle?.trigger('combo_'+impactCombo.effect,
   impactCombo.side,impactCombo.serial,absoluteSeconds,{reduced});
  reply('ASDC_R100_COMBO_IMPACT',impactCombo);
 }
 const finishedCombo=comboDirector?.drainDone();
 if(finishedCombo)reply('ASDC_R100_COMBO_DONE',finishedCombo);
 // One authoritative 3D contact frame; the rules and HP were resolved
 // by engine.mjs, never by this renderer.
 for(let i=pendingSpellContacts.length-1;i>=0;i--){
  const pending=pendingSpellContacts[i];
  if(absoluteSeconds<pending.due)continue;
  pendingSpellContacts.splice(i,1);
  const d=pending.descriptor;
  const targets=d.unitDamage>0?
   summonPresence?.spellWorldAnchors?.(d.victim,d.targetUids)||[]:[];
  // Area spells can hit up to five units at once. Preserve the full authored
  // contact on single targets; use the dedicated compact silhouette for
  // multi-target bursts so one spell does not multiply 20+ meshes per victim.
  const compactAreaContact=pending.nativeVisual||targets.length>2;
  if(d.unitDamage>0&&d.targetUids.length){
   summonPresence?.reactToSpell?.(d.victim,d.targetUids,absoluteSeconds,d.element);
   for(const t of targets)spellContactFX?.play(d,t,absoluteSeconds,{kind:'unit',compact:compactAreaContact});
  }
  if(d.directDamage>0){
   hostHits[d.victim]={time:absoluteSeconds,damage:d.directDamage,element:d.element};
   arenaLife.observe('hit',{side:d.victim,at:absoluteSeconds});
   livingCast.signal(d.victim,'hurt',absoluteSeconds);
   stadiumEvidence?.reactAudience?.('hit',d.victim,absoluteSeconds);
   actualHostHits++;
   const host=duelistHosts.find(h=>h.side===d.victim);
   if(host?.pivot){
    const p=host.pivot.getWorldPosition(new THREE.Vector3());
    spellContactFX?.play(d,p,absoluteSeconds,{kind:'host',compact:pending.nativeVisual});
   }
  }else if(!d.damaging){
   // Healing and buffs are self-side effects, not pretend enemy damage.
   const host=duelistHosts.find(h=>h.side===d.caster);
   if(host?.pivot){
    const p=host.pivot.getWorldPosition(new THREE.Vector3());
    spellContactFX?.play(d,p,absoluteSeconds,{kind:'host',compact:pending.nativeVisual});
   }
  }
  r121ContactReceipts++;
  reply('ASDC_R121_SPELL_CONTACT',{serial:d.serial,card:d.id,
   caster:d.caster,victim:d.victim,element:d.element,
   directDamage:d.directDamage,unitDamage:d.unitDamage,
   targetIds:targets.map(t=>t.id),contactCount:targets.length+(d.directDamage>0?1:0)});
 }
 // R125: only a real R81 spell can launch a non-damaging spectator gag.
 for(let i=pendingCrowdAccidents.length-1;i>=0;i--){
  const pending=pendingCrowdAccidents[i],accident=pending.incident;
  if(!pending.launched){
   if(absoluteSeconds<pending.launchAt)continue;
   const anchor=stadiumEvidence?.spectatorAnchor?.(accident.spectatorIndex);
   if(!anchor){pendingCrowdAccidents.splice(i,1);continue}
   pending.launched=spectatorChaosFX?.play(accident,anchor,absoluteSeconds)===true;
   if(!pending.launched){pendingCrowdAccidents.splice(i,1);continue}
   pending.hitAt=absoluteSeconds+(reduced?.24:.49);
  }
  if(absoluteSeconds<pending.hitAt)continue;
  pendingCrowdAccidents.splice(i,1);
  const hit=stadiumEvidence?.reactSpectatorAccident?.(accident,absoluteSeconds);
  if(!hit)continue;
  const prop=bleacherProps?.play(accident,absoluteSeconds);
  // Keep the crowd gag visible in the shared wide arena; no camera cut.
  r122AccidentReceipts++;
  reply('ASDC_R122_CROWD_ACCIDENT',{
   serial:accident.serial,card:accident.card,side:accident.side,
   scenario:accident.scenario,spectatorIndex:accident.spectatorIndex,
   spectatorId:hit.spectatorId,element:accident.element,
   caption:accident.caption,line:accident.line,
   prop:prop?.kind||null,propLine:resolveSpectatorProp(accident)?.line||null,
   gameplayHit:false,ruleDamage:0
  });
 }
 arenaLife.tick(absoluteSeconds,{quiet:playing});
 r234Cpu.measure('host-and-summon-actor-reactions',()=>actors.forEach(a=>reactActor(a,t,absoluteSeconds)));
 r234Cpu.measure('duelist-host-pose-and-face',()=>updateDuelistHosts(absoluteSeconds));
 duelEffects?.update({absoluteSec:absoluteSeconds,fightTime:t,playing,
   visible:actors.map(a=>a.pivot.visible),
   reducedMotion:reduced});
 podiumCards?.update(absoluteSeconds,playing,camera.aspect<.95);
 handCards?.update(absoluteSeconds,camera);
 r234Cpu.measure('summon-presence-and-board-actors',()=>summonPresence?.update(absoluteSeconds,camera,{cinematic:playing}));
 // Resolve moving spell anchors after the current frame has posed the actors.
 r234Cpu.measure('mage-guest-pose',()=>mageGuest?.update(absoluteSeconds));
 r234Cpu.measure('magic-arsenal-animation',()=>magicArsenal?.update(absoluteSeconds));
 r207FlashBus?.update();
 // Deliberate single slow push-in during actual contact. No shake or
 // random camera jitter. Stays inside the same view and card layout.
 const narrow=camera.aspect<.85;
 // Automatic attack/card push-ins are prohibited.
 const push=0;
 orbitYaw+=(orbitTargetYaw-orbitYaw)*(1-Math.exp(-delta*8));
 const angle=orbitYaw*Math.PI/180;
 // World-space orbital viewpoint with a dynamically fitted camera distance.
 // A restrained, deterministic push maintains the R47 cinematic style.
 // At diagonal angles the projected character footprint grows. Ease the
 // orbit radius rather than cropping an actor or altering its world scale.
 const diagonalFit=1+.14*Math.abs(Math.sin(2*angle));
 const distance=orbitBaseDistance*orbitZoom*diagonalFit-push*(narrow?.10:.25);
 // The player may orbit manually; attacks do not steer this camera.
 const arc=0;
 // R104: natural *front-row audience* camera; no overhead-isometric shot.
 // Scale the modest elevation with fitted orbit distance so desktop and phone
 // always share a stable 15-degree viewing pitch despite aspect differences.
 // Keep the old high camera behind explicit ?r104Camera=old rollback only.
 const height=legacyCamera?(narrow?7.65:Math.max(8.35,distance*.66)):
  CAMERA_LOOK_AT.y+distance*(narrow?FRONT_PITCH_PORTRAIT:FRONT_PITCH_DESKTOP);
 const qaActor=R131_IS_QA()&&r131QaCloseup?
  summonPresence?.getStudyActorWorldPosition(r131QaCloseup):null;
 let aimX=CAMERA_LOOK_AT.x,aimY=CAMERA_LOOK_AT.y+push*.07,aimZ=CAMERA_LOOK_AT.z;
 if(qaActor){
  // Explicit QA-only turntable: frame one real source actor for art review.
  // The public battle camera remains permanently wide and never uses this.
  const qaDistance=narrow?4.9:4.25,qaYaw=qaActor.yaw+r131QaAngle;
  camera.position.set(qaActor.x+Math.sin(qaYaw)*qaDistance,
   qaActor.y+1.55,qaActor.z+Math.cos(qaYaw)*qaDistance);
  aimX=qaActor.x;aimY=qaActor.y+1.05;aimZ=qaActor.z;
 }else{
  camera.position.set(Math.sin(angle)*distance+Math.cos(angle)*arc,
   height+push*.055,CAMERA_LOOK_AT.z+Math.cos(angle)*distance-Math.sin(angle)*arc);
 }
 choreographyQA.cameraOrbit=Number(arc.toFixed(4));
 choreographyQA.maxOrbit=Math.max(choreographyQA.maxOrbit,Math.abs(arc));
 r123ShotWeight=0;
 // Do not apply the R145 action camera under any URL or action.
 r145LastShot=null;
 camera.lookAt(aimX,aimY,aimZ);
 // No QA face/actor zoom either; both opponents remain visible.
 keepArenaVisible();
 const contact=t>=2.83&&t<3.11||t>=3.88&&t<4.15;
 const impactNode=$('impact');
 const hideImpact=!playing||!contact;
 if(impactNode.hidden!==hideImpact)impactNode.hidden=hideImpact;
 if(!hideImpact){
  const label=t<3.5?(currentPayload?.event?
   '命中 · '+currentPayload.event.damage+'伤害':'攻击命中'):
   (currentPayload?.event?'反击 · '+currentPayload.event.retaliation:'反击');
  if(impactNode.textContent!==label)impactNode.textContent=label;
 }
 if(contact)hadContact=true;
 if(playing&&time>=DURATION){
  playing=false;time=0;
  summonPresence?.sync(shownUnits);
  if(pendingCombatEvents){
   summonPresence?.startSequence(pendingCombatEvents,absoluteSeconds);
   pendingCombatEvents=null;
  }
  stageText('idle','双方待命 · 真实三维竞技场');
 }
 if(!r124Legacy){
  shadowAccumulator+=delta;
  const spellBusy=!!(mageGuest?.stats.activeCount||magicArsenal?.stats.active||spellImpact?.stats.active||spellContactFX?.stats.active);
  const period=1/r207Budget.shadowHz(playing||spellBusy);
  if(shadowAccumulator>=period){
   renderer.shadowMap.needsUpdate=true;
   shadowAccumulator%=period;shadowPassRequests++;
  }
 }
 const timedGpuFrame=gpuTimer?.begin()??false;
 try{renderer.render(scene,camera);}finally{if(timedGpuFrame)gpuTimer.end();}
 // Exactly one full-arena render; no portrait inset or second GPU pass.
 const currentDraws=renderer.info.render.calls;
 heroLens.visible=false;heroLens.side=null;heroLens.phase='idle';
 heroInsetDraws=0;
 frames++;drawCount=currentDraws;
 if(frameNow-perfLastPublishedAt>=1000&&perfFrameCount){
  const samples=Array.from(perfFrameMs.subarray(0,Math.min(PERF_WINDOW,perfFrameCount)))
   .sort((a,b)=>a-b);
  const quantile=p=>samples[Math.min(samples.length-1,Math.floor(p*(samples.length-1)))];
  const p50=quantile(.50),p95=quantile(.95);
  const busy=playing||!!(mageGuest?.stats.activeCount||magicArsenal?.stats.active||spellImpact?.stats.active||spellContactFX?.stats.active||stadiumEvidence?.stats?.finale);
  if(r207Budget.sample({p50,p95,count:samples.length,now:frameNow,busy})){
   renderer.setPixelRatio(r124PixelRatio());
   // Clear the previous tier's measurement window. Never oscillate on old
   // measurements, and never change output size during an active attack.
   perfFrameCount=0;
  }
  window.__ASDC_PERF_METRICS={sampleFrames:samples.length,
   frameP50Ms:Number(p50.toFixed(2)),frameP95Ms:Number(p95.toFixed(2)),
   fpsP50:Number((1000/p50).toFixed(1)),drawCalls:currentDraws,
   triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures,
   geometries:renderer.info.memory.geometries,
   shaderPrograms:renderer.info.programs?.length??null,
   presentationClock:presentationClock.stats,renderBudget:r207Budget.stats,pixelRatio:renderer.getPixelRatio(),
   gpuTimer:gpuTimer?.stats??{supported:false},cpuProfiler:r234Cpu.snapshot(),spellLighting:r207FlashBus?.stats,
   hostHairBatch:duelistHosts.map(h=>({id:h.id,...h.hairBatch})),
   summonHairBatch:actors.map(a=>({id:a.id,...a.hairBatch})),
   vfx:{magic:magicArsenal?.stats,contact:spellContactFX?.stats,
    elemental:elementalVfx?.stats}};
  perfLastPublishedAt=frameNow;
 }
}
function reply(type,other={}){
 if(window.parent!==window)window.parent.postMessage({
  type,roles:['E01','G01'],roleAssets:actors.map(a=>a.source),
  previewArtApproved:false,...other
 },window.location.origin);
}
function onMessage(ev){
 if(ev.source!==window.parent||ev.origin!==location.origin||!ready)return;
 const msg=ev.data;
 if(msg?.type==='ASDC_R122_VOICE_START'){
  // The parent only emits this packet after an actual Audio element starts.
  // Never accept QA text-only "voice" as speech, and never mutate game rules.
  if(R140_SOURCE_VOICES.has(msg.actor)){
   const valid=Number.isInteger(msg.serial)&&
    msg.serial>sourceSpeechSeen[msg.actor]&&msg.serial<=100000000&&
    typeof msg.text==='string'&&msg.text.length>0&&msg.text.length<=180&&
    Number.isFinite(msg.duration_seconds)&&
    msg.duration_seconds>=.5&&msg.duration_seconds<=18;
   if(!valid){speechQA.ignored++;return;}
   sourceSpeechSeen[msg.actor]=msg.serial;
   const accepted=summonPresence?.startSourceSpeech?.(msg.actor,{
    serial:msg.serial,text:msg.text,duration:msg.duration_seconds,
    kind:String(msg.kind||'voice').slice(0,40)})===true;
   if(accepted)speechQA.sourceStarted++;
   else speechQA.sourceAbsent++;
   return;
  }
  const side=msg.actor==='HOST_PLAYER'?'player':
   msg.actor==='HOST_AI'?'ai':null;
  const valid=side&&Number.isInteger(msg.serial)&&msg.serial>hostSpeechSeen[side]&&
   msg.serial<=100000000&&typeof msg.text==='string'&&
   msg.text.length>0&&msg.text.length<=180&&
   Number.isFinite(msg.duration_seconds)&&
   msg.duration_seconds>=.5&&msg.duration_seconds<=18;
  if(!valid){speechQA.ignored++;return;}
  hostSpeechSeen[side]=msg.serial;
  hostSpeech[side]={started:absoluteSeconds,duration:msg.duration_seconds,
   text:msg.text,serial:msg.serial,kind:String(msg.kind||'voice').slice(0,40)};
  speechQA.started++;
  return;
 }
 if(msg?.type==='ASDC_R122_VOICE_STOP'){
  if(R140_SOURCE_VOICES.has(msg.actor)){
   if(summonPresence?.stopSourceSpeech?.(msg.actor,msg.serial))
    speechQA.sourceStopped++;
   else speechQA.ignored++;
   return;
  }
  const side=msg.actor==='HOST_PLAYER'?'player':
   msg.actor==='HOST_AI'?'ai':null;
  if(side&&hostSpeech[side]&&msg.serial===hostSpeech[side].serial){
   hostSpeech[side]=null;speechQA.stopped++;
  }else speechQA.ignored++;
  return;
 }
 if(msg?.type==='ASDC_R53_HP_MODE'){
  summonPresence?.setHpDisplayMode(msg.mode);
  return;
 }
 if(msg?.type==='ASDC_R48_CAMERA_SET'){
  setOrbit(Number(msg.degrees));return;
 }
 if(msg?.type==='ASDC_R48_CAMERA_DELTA'){
  setOrbit(orbitTargetYaw+Number(msg.degrees));return;
 }
 if(msg?.type==='ASDC_R100_COMBO_RESET'){
  mageGuest?.stop();
  comboDirector?.reset();
  comedySpectacle?.clear();
  summonPresence?.clearComicCombo();
  summonPresence?.clearSpellTargets?.();
  pendingSpellContacts.length=0;
  hostSpeech.player=null;hostSpeech.ai=null;
  spellSerials.clear(); // serials restart at each tutorial stage / deck
  spellContactFX?.reset();
  pendingCrowdAccidents.length=0;crowdCloseup=null;r123ShotWeight=0;
  spectatorChaosFX?.reset();bleacherProps?.reset();
  stadiumEvidence?.resetAudience?.();
  hostHits.player={time:-100,damage:0};
  hostHits.ai={time:-100,damage:0};
  return;
 }
 if(msg?.type==='ASDC_R100_REAL_COMBO'){
  const accepted=comboDirector?.play(msg.event,absoluteSeconds,msg.chapter)===true;
  if(accepted)summonPresence?.reactToCombo(
    msg.event.side,msg.event.effect,msg.event.target||null,
    msg.event.serial,absoluteSeconds);
  reply('ASDC_R100_COMBO_ACCEPTED',{accepted,
    serial:msg.event?.serial??null,effect:msg.event?.effect??null});
  return;
 }
 if(msg?.type==='ASDC_R112_VICTORY'){
  if(!['player','ai','draw'].includes(msg.winner))return;
  arenaLife.observe('result',{side:msg.winner,winner:msg.winner,at:absoluteSeconds});
  livingCast.celebrate(msg.winner,absoluteSeconds);
  heroResult={winner:msg.winner,started:absoluteSeconds};
  summonPresence?.celebrate?.(msg.winner,absoluteSeconds,{reduced});
  stadiumEvidence?.beginFinale?.(msg.winner,absoluteSeconds);
  stageText('settled',msg.winner==='draw'?'本场平局 · 体育馆欢呼':
    (msg.winner==='player'?'我方':'对方')+'胜利 · 全队庆祝');
  return;
 }
 if(msg?.type==='ASDC_R81_SCORE'){
  if(liveScoreboard?.setState(msg,performance.now()))
   arenaLife.setMatch(msg,absoluteSeconds);
  return;
 }
 if(msg?.type==='ASDC_R81_HIT_HOST'){
  if(['player','ai'].includes(msg.side)&&Number.isInteger(msg.damage)&&msg.damage>0&&msg.damage<=20){
   hostHits[msg.side]={time:absoluteSeconds,damage:msg.damage};
   arenaLife.observe('hit',{side:msg.side,at:absoluteSeconds});
   livingCast.signal(msg.side,'hurt',absoluteSeconds);
   actualHostHits++;
   duelEffects?.pulse(msg.side,absoluteSeconds);
   stadiumEvidence?.reactAudience?.('hit',msg.side,absoluteSeconds);
  }
  return;
 }
 if(msg?.type==='ASDC_R81_SPELL_RESULT'){
  // Only rule-emitted card identifiers and serials are permitted; this layer
  // displays the authoritative result but cannot mutate HP or winner.
  if(!Number.isInteger(msg.serial)||msg.serial<=0||spellSerials.has(msg.serial))return;
  // R207: avoid two overlapping visual systems for the five signature cards.
  // Validation is unchanged, and target-contact animation remains separate.
  const legacyEraser=['E06','Q01','X07'].includes(msg.card);
  const cinematicOwner=!legacyEraser&&
   !!magicArsenal&&BY_ID[msg.card]?.kind==='spell'&&
   (msg.effect===undefined||msg.effect===BY_ID[msg.card].effect);
  const accepted=spellImpact?.play(msg,absoluteSeconds,{cinematicOwner});
  if(!accepted)return;
  const descriptor=describeSpellContact(msg);
  let anchors=null,mageBeat=null;
  if(descriptor&&(mageGuest||cinematicOwner&&(['electric','fire'].includes(descriptor.element)||descriptor.motif==='volcano'))){
   const caster=duelistHosts.find(h=>h.side===descriptor.caster);
   let hand=caster?.bones.get('J_Bip_R_Hand');
   const retainUntil=absoluteSeconds+2.0;
   const collectTargets=()=>{
    if(descriptor.unitDamage>0&&absoluteSeconds<retainUntil)summonPresence?.reserveSpellTargets?.(descriptor.victim,descriptor.targetUids,retainUntil);
    const result=[];
    if(descriptor.directDamage>0){
     const victim=duelistHosts.find(h=>h.side===descriptor.victim);
     const chest=victim?.bones.get('J_Bip_C_Chest');
     if(chest)result.push(chest.getWorldPosition(new THREE.Vector3()));
    }
    if(descriptor.unitDamage>0){
     for(const unit of summonPresence?.spellWorldAnchors?.(descriptor.victim,descriptor.targetUids)||[])
      result.push({...unit,y:unit.y+.7});
    }
    if(!descriptor.damaging&&msg.card==='K05'){const p=caster?.pivot.getWorldPosition(new THREE.Vector3());if(p){p.y+=.7;result.push(p)}}
    if(!descriptor.damaging&&msg.card==='P07'){const rival=duelistHosts.find(h=>h.side===descriptor.victim);const p=rival?.pivot.getWorldPosition(new THREE.Vector3());if(p){p.y+=.7;result.push(p)}}
    if(msg.card==='Q07'){const self=duelistHosts.find(h=>h.side===descriptor.caster);const chest=self?.bones.get('J_Bip_C_Chest');if(chest&&(!descriptor.damaging||descriptor.unitDamage>0)){const p=chest.getWorldPosition(new THREE.Vector3());result.push({x:p.x,y:p.y,z:p.z,uid:'SELF',role:'self'})}}
    return result.slice(0,5);
   };
   const targets=collectTargets();
   mageBeat=mageGuest?.play(msg,absoluteSeconds,targets,collectTargets);
   if(mageBeat)hand=mageBeat.hand;
   const source=hand?.getWorldPosition(new THREE.Vector3());
   if(source)anchors={source,target:targets[0],targets,contactDelay:mageBeat?.hit,resolve:()=>({
    source:hand.getWorldPosition(new THREE.Vector3()),targets:collectTargets()
   })};
  }
  const nativeVisual=!!mageBeat&&['K04','K06','K05','P07','P08','X05','Q07'].includes(msg.card);
  // One primary visual owner per spell; native projectiles replace old motifs.
  if(!legacyEraser&&!nativeVisual)magicArsenal?.play(msg,absoluteSeconds,anchors);
  spellSerials.add(msg.serial);
  const accident=PARAMS.get('r122Crowd')==='off'?null:
   chooseCrowdAccident(msg,{force:PARAMS.get('qa')==='1'&&
    PARAMS.get('r122Crowd')==='force'});
  if(accident){
   pendingCrowdAccidents.push({incident:accident,
    launchAt:absoluteSeconds+.28,launched:false,hitAt:Infinity});
   if(pendingCrowdAccidents.length>5)pendingCrowdAccidents.shift();
  }
  // The distinct primary spell and target contact replace generic spell celebrations.
  if(spellSerials.size>500)spellSerials.clear();
  if(descriptor){
   // The authoritative spell arrives before the post-resolution board sync.
   // Retain a KO'd source model until its hit and recoil have finished.
   if(descriptor.unitDamage>0&&descriptor.targetUids.length)
    summonPresence?.reserveSpellTargets?.(
     descriptor.victim,descriptor.targetUids,absoluteSeconds+(mageBeat?.hit||.46)+.82);
   pendingSpellContacts.push({descriptor,nativeVisual,due:absoluteSeconds+(mageBeat?.hit||.46)});
   if(pendingSpellContacts.length>12)pendingSpellContacts.shift();
  }
  return;
 }
 if(msg?.type==='ASDC_R51_COMBAT_EVENTS'){
  let ok=false;
  if(playing){
   pendingCombatEvents=msg;ok=true;
  }else ok=summonPresence?.startSequence(msg,absoluteSeconds)||false;
  reply('ASDC_R51_COMBAT_ACCEPTED',{accepted:ok,deferred:playing,count:msg.events?.length||0});
  return;
 }
 if(msg?.type==='ASDC_R46_CARD_PLAY'){
  const card=BY_ID[msg.id];
  const authorized=['player','ai'].includes(msg.side)&&
    card?.kind===msg.kind&&Number.isInteger(msg.serial)&&msg.serial>0;
  if(authorized){
   hostAction[msg.side]={started:absoluteSeconds,kind:msg.kind,id:msg.id};
   handCards?.show(msg.side,msg.id,msg.serial,absoluteSeconds);
   arenaLife.observe('card',{side:msg.side,at:absoluteSeconds,kind:msg.kind});
   livingCast.signal(msg.side,'card',absoluteSeconds);
   stadiumEvidence?.reactAudience?.('card',msg.side,absoluteSeconds);
   if(card.kind==='unit'){
    summonPresence?.reactToSummon(msg.side,msg.id,msg.serial,absoluteSeconds);
    // R79 recovered 3D portal effect on existing summoned characters.
    elementalVfx?.playCard(msg,absoluteSeconds);
    comedySpectacle?.trigger('summon_'+card.style,
      msg.side,msg.serial,absoluteSeconds,{reduced});
   }
  }
  podiumCards?.show(msg,absoluteSeconds);
  return;
 }
 if(msg?.type==='ASDC_R45_BOARD'){
  if(!Array.isArray(msg.player)||!Array.isArray(msg.ai))return;
  const validId=id=>typeof id==='string'&&/^[EGTM][0-9]{2}$/.test(id);
  const safe=list=>list.filter(validId).slice(0,5);
  const wasShown=structuredClone(shownCards);
  shownCards={player:safe(msg.player),ai:safe(msg.ai)};
  const unitsFor=side=>{
   const raw=Array.isArray(msg.units?.[side])?msg.units[side]:shownCards[side].map((id,i)=>({id,uid:'LEGACY'+i}));
   return raw.filter(u=>u&&validId(u.id)&&typeof u.uid==='string'&&/^(U\d+|LEGACY\d+)$/.test(u.uid)).slice(0,5);
  };
  shownUnits={player:unitsFor('player'),ai:unitsFor('ai')};
  for(const side of ['player','ai']){
   if(shownCards[side].some((id,i)=>id!==wasShown[side][i]))
    duelEffects?.pulse(side,absoluteSeconds);
  }
  summonPresence?.sync(shownUnits,{cinematic:playing});
  return;
 }
 if(!checkIncoming(msg))return;
 play(msg);
 reply('ASDC_R45_FIGHT_ACCEPTED',{mode:msg.mode,serial:msg.event?.serial??null});
}
window.addEventListener('message',onMessage);
$('replay').addEventListener('click',()=>{
 if(currentPayload)play(currentPayload);
});
function exposeQA(){
 Object.defineProperty(window,'__r45SceneQA',{value:{
  setStudyCloseup(id){
   if(!R131_IS_QA())return false;
   r131QaCloseup=typeof id==='string'&&/^(E03|E04|G02|G03|G04|T03|T04|M01)$/.test(id)?id:null;
   return true;
  },
  studyLowestSourceMeshes(id){
   if(!R131_IS_QA()||!(/^(E03|E04|G02|G03|G04|T03|T04|M01)$/.test(id)))return [];
   return summonPresence?.inspectLowestSourceMeshes(id)||[];
  },
  studyAction(id,action){
   if(!R131_IS_QA())return false;
   if(!/^(idle|attack|hit|walk|celebrate)$/.test(action))return false;
   return summonPresence?.playSourceStudyAction(id,action)===true;
  },
  setStudyViewAngle(degrees){
   if(!R131_IS_QA()||!Number.isFinite(degrees))return false;
   r131QaAngle=degrees*Math.PI/180;return true;
  },
  get studyCloseup(){return r131QaCloseup},
  get studyCameraMode(){return R131_IS_QA()&&r131QaCloseup?'qa_actor_turntable':'production_wide'},
  studyActorAnatomy(id){return R131_IS_QA()?summonPresence?.getStudyActorAnatomy(id)||null:null},
  get ready(){return ready},
  get shownCards(){return structuredClone(shownCards)},
  get summonPresence(){return summonPresence?.inspect(camera)||null},
  get summonModels(){return summonModels?[...summonModels.values()].map(x=>({id:x.id,file:x.selectedFile||x.spec.file,baselineFile:x.spec.file,assetVariant:x.assetVariant,meshes:x.meshes,clips:x.clips.length,scale:x.scale,measured:x.measured})):[];},
  get combatEvents(){return summonPresence?.sequenceStats()||null},
  get r145ActionShot(){return {
   ...r145ActionLens.inspect(),enabled:r145ActionCameraEnabled,
   active:r145LastShot,
   sourceFocus:summonPresence?.getR145RealFocus?.(absoluteSeconds)||null,
   cameraPosition:camera?.position.toArray().map(x=>+x.toFixed(4)),
   cameraFov:camera?.fov,
   orbitDegrees:orbitYaw,
   crowdShotWeight:r123ShotWeight
  }},
  get spellReactions(){return summonPresence?.spellReactions||0},
  get r121Retentions(){return summonPresence?.r121Retentions||null},
  get scoreboard(){return liveScoreboard?.stats||null},
  get drawCalls(){return renderer?.info?.render?.calls??null},
  get renderPerformance(){return {profile:r124Legacy?'legacy':r124Mobile()?'balanced-mobile':'balanced-desktop',
   pixelRatio:renderer?.getPixelRatio()??null,shadowAutoUpdate:renderer?.shadowMap?.autoUpdate,
   shadowPassRequests,shadowSize:r124Legacy?2048:r124Mobile()?1024:2048,
   heroInsetDraws,heroLayerSide,heroCameraLayer:null,
   totalDrawCalls:drawCount};},
  get spellImpact(){return spellImpact?.stats||null},
  get mageGuest(){return mageGuest?.stats||null},
  get magicArsenal(){return magicArsenal?.stats||null},
  get elementalVfx(){return elementalVfx?.stats||null},
  get spellContactFX(){return spellContactFX?.stats||null},
  get r121ContactReceipts(){return r121ContactReceipts},
  get r122AccidentReceipts(){return r122AccidentReceipts},
  get registeredSpellSerials(){return spellSerials.size},
  get pendingSpellContacts(){return pendingSpellContacts.length},
  get pendingCrowdAccidents(){return pendingCrowdAccidents.length},
  get spectatorChaosFX(){return spectatorChaosFX?.stats||null},
  get bleacherProps(){return bleacherProps?.stats||null},
  get r123Camera(){return {cuts:r123ReactionCuts,weight:+r123ShotWeight.toFixed(3),
   spectatorIndex:crowdCloseup?.spectatorIndex??null,
   frontFacingCloseup:false,teacherIntervention:!!crowdCloseup&&absoluteSeconds-crowdCloseup.started>=2.32,extraRenderPasses:0}},
  get comboDirector(){return comboDirector?.stats||null},
  get comedySpectacle(){return comedySpectacle?.stats||null},
  get hostHits(){return structuredClone(hostHits)},
  get actualHostHits(){return actualHostHits},
  get actorVisibility(){return actors.map(a=>({id:a.id,visible:a.pivot.visible}))},
  get duelistHosts(){return duelistHosts.map(a=>({id:a.id,side:a.side,visible:a.pivot.visible,
    x:Number(a.pivot.position.x.toFixed(3)),y:Number(a.pivot.position.y.toFixed(3)),
    z:Number(a.pivot.position.z.toFixed(3)),bones:a.sourceBones,skins:a.skinnedMeshes,
    modelSource:a.sourceRig,assetVariant:a.assetVariant,hostAvatar:a.hostAvatar,
    trueWorldYaw:Number(a.pivot.rotation.y.toFixed(6)),
    renderedSkins:a.skinnedMeshes-(a.hairBatch?.removedDraws||0),hairBatch:a.hairBatch,
    independentFromSummons:!actors.some(unit=>unit.source===a.sourceRig),
    posture:inspectDuelistPosture(a),expression:a.face.inspect()}))},
  get duelistAction(){return structuredClone(hostAction)},
  get realVoiceActing(){return {
   speakers:Object.fromEntries(Object.entries(hostSpeech).map(([side,speech])=>
    [side,speech?{id:speech.kind,serial:speech.serial,duration:speech.duration,
     age:+(absoluteSeconds-speech.started).toFixed(3)}:null])),
   ...speechQA
  }},
  get heroLens(){return structuredClone(heroLens)},
  get livingCast(){return livingCast.inspect()},
  get arenaLife(){return arenaLife.inspect()},

  get roles(){return actors.map(a=>({id:a.id,name:a.name,asset:a.source,
   bones:a.boneCount,skinnedMeshes:a.skins,triangles:a.triangles,
   assetVariant:a.assetVariant,renderedSkins:a.skins-(a.hairBatch?.removedDraws||0),hairBatch:a.hairBatch||null,
   recoloredMeshes:a.style.recolored,accessories:a.style.accessories}))},
  get sourceMatchesR22(){return source3DAssetsVerified},
  get renderer(){return renderInfo},
  get stadium(){return stadiumEvidence?.stats||null},
  get stadiumSeatBanks(){return stadiumEvidence?.seatBanks||null},
  get stadiumAmbience(){return stadiumEvidence?.ambience||null},
  get effects(){return duelEffects?.stats||null},
  get podiumCards(){return podiumCards?.stats||null},
  get handCards(){return handCards?.stats||null},
  get cameraDistance(){return camera?.position.distanceTo(new THREE.Vector3(0,1.3,0))||null},
  get framing(){return cameraFrameStats()},
  get occlusion(){
    const sign=stadiumEvidence?.group?.getObjectByName('3D_Championship_Sign_Actual_Framed_Box');
    const reverse=stadiumEvidence?.group?.getObjectByName('R49_Reverse_Grandstand');
    return {championshipVisible:sign?.visible??null,reverseVisible:reverse?.visible??null};
  },
  get choreography(){return {...choreographyQA}},
  get frameCount(){return frames},
  get actionFrameCount(){return actionFrames},
  get impactFrames(){return impactFrames},
  get drawCalls(){return drawCount},
  get seconds(){return time},
  get mode(){return mode},
  get active(){return playing},
  get phase(){return activePhase},
  get hadContact(){return hadContact},
  get payload(){return currentPayload?structuredClone(currentPayload):null},
  get actorPositions(){return actors.map(a=>({id:a.id,x:Number(a.pivot.position.x.toFixed(3))}))},
  playDemo(){play({type:'ASDC_R45_FIGHT',mode:'demo',actor:'E01',target:'G01',
   source:'INDEPENDENT_CORE_GENERATED_DEMO_NOT_CURRENT_MATCH'});}
 }});
}
// R116: count actual GLB/VRM response bytes (independent from verified assets).
// A file can be fully downloaded but still be decoding or fail validation.
const transferProgress=new Map();
let transferPaintPending=false;
function updateTransferProgress(url,event){
 const loaded=Number(event?.loaded);
 if(!Number.isFinite(loaded)||loaded<0)return;
 const previous=transferProgress.get(url)||{loaded:0,total:0};
 const total=event.lengthComputable&&Number.isFinite(Number(event.total))?
  Math.max(loaded,Number(event.total)):previous.total;
 transferProgress.set(url,{loaded:Math.max(previous.loaded,loaded),total});
 const entries=[...transferProgress.values()];
 const bytes=entries.reduce((sum,item)=>sum+item.loaded,0);
 const known=entries.reduce((sum,item)=>sum+item.total,0);
 window.__ASDC_LOAD_METRICS.downloadedBytes=Math.round(bytes);
 window.__ASDC_LOAD_METRICS.knownTotalBytes=Math.round(known);
 // Render the latest sampled byte count on the next frame. A timed throttle
 // without a final flush can leave the visible bytes behind the real count.
 if(transferPaintPending)return;
 transferPaintPending=true;
 requestAnimationFrame(()=>{
  transferPaintPending=false;
  if(loadedRealResources===TOTAL_REAL_ASSETS)return;
  const element=$('load-download');
  const current=window.__ASDC_LOAD_METRICS.downloadedBytes;
  if(element)element.textContent='已接收 '+(current/1048576).toFixed(1)+' MiB 模型数据';
 });
}
let loadedRealResources=0;
const loadedResourceIds=new Set();
// A slow connection is a recoverable state, never fake a completed arena.
const slowLoadTimer=setTimeout(()=>{
 if(loadedRealResources===TOTAL_REAL_ASSETS||$('loading')?.dataset.error==='true')return;
 const hint=$('load-slow');
 if(hint)hint.hidden=false;
},12000);
$('load-retry-slow')?.addEventListener('click',()=>location.reload());
function verifiedModelLoaded(id){
 if(loadedResourceIds.has(id))return;
 loadedResourceIds.add(id);loadedRealResources++;
 const count=$('load-count'),bar=$('load-progress');
 if(count)count.textContent='已验证 '+loadedRealResources+' / '+TOTAL_REAL_ASSETS+' 个三维人物资源';
 if(bar){bar.value=loadedRealResources;bar.textContent=loadedRealResources+'/'+TOTAL_REAL_ASSETS;}
 window.__ASDC_LOAD_METRICS.modelsVerified=loadedRealResources;
 const step=$('load-step');
 if(step){
  const verifiedSummons=[...loadedResourceIds].filter(value=>value.startsWith('GLB:')).length;
  step.textContent=verifiedSummons===12?'所有角色资源已验证':
   verifiedSummons>0?'召唤角色集结中 · '+verifiedSummons+' / 12':
   '正在迎接决斗者与召唤角色';
 }
}
try{
 makeScene();
 // Run the four priority VRMs alongside a bounded GLB pipeline. The old
 // sequence waited for VRM group A, then VRM group B, then all 12 summons.
 // Full readiness is still gated on every actual model, not a synthetic %.
 const [loadedActors,loadedHosts]=await Promise.all([
  Promise.all(MODEL_SPECS.map(async(spec,idx)=>{
   const actor=await loadActor(spec,idx,updateTransferProgress);
   verifiedModelLoaded('VRM:'+spec.id);
   return actor;
  })),
  Promise.all(HOST_MODEL_SPECS.map(async(spec,idx)=>{
   const actor=await loadActor(spec,idx,updateTransferProgress);
   verifiedModelLoaded('HOST:'+spec.source);
   return actor;
  }))
 ]);
 actors=loadedActors;
 hostSourceActors=loadedHosts;
 source3DAssetsVerified=actors[0].source==='Shino-original-CC0.vrm'&&
  actors[1].source==='Fumiriya-original-CC0.vrm'&&actors[0].boneCount>=140&&actors[1].boneCount>=100;
 if(!source3DAssetsVerified)throw Error('R22 original VRM identity gate failed');
 // Priority stage: show the real arena and both original duelists before
 // decoding the twelve summoned GLBs. No proxy actors or synthetic progress.
 if(r207SummonHair)for(const actor of actors)actor.hairBatch=batchHostHairIndices(THREE,actor.model);
 makeDuelistHosts();
 handCards?.attach(duelistHosts);
 const stageTextNode=$('load-step');
 if(stageTextNode)stageTextNode.textContent='双方决斗者已就位，正在准备召唤角色';
 $('load-explain').textContent='真实体育馆与双方人物已渲染，召唤角色正在后台加载…';
 const firstPaintStarted=performance.now();
 let firstPaintFrames=0;
 do {
  await new Promise(resolve=>requestAnimationFrame(()=>{
   renderer.render(scene,camera);
   resolve();
  }));
  firstPaintFrames++;
 } while((performance.now()-firstPaintStarted<(PARAMS.has('qa')||navigator.webdriver?850:320)||firstPaintFrames<7)&&firstPaintFrames<95);
 window.__ASDC_LOAD_METRICS.firstFrameReadyMs=Math.round(performance.now()-loadingStartedAt);
 window.__ASDC_LOAD_METRICS.priorityStageReadyMs=window.__ASDC_LOAD_METRICS.firstFrameReadyMs;
 $('loading').classList.add('priority-ready');
 renderLoopActive=true;
 broadcastCamera();
 requestAnimationFrame(loop);
 // Secondary stage: bounded GLB concurrency starts only after the priority
 // scene has painted. The final gameplay-ready signal remains gated on all 12.
 const connection=navigator.connection;
 const slowNetwork=connection?.saveData||/2g/.test(connection?.effectiveType||'');
 const glbConcurrency=slowNetwork?2:matchMedia('(pointer:coarse)').matches?3:4;
 summonModels=await preloadSummonModels(THREE,new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),{
  concurrency:glbConcurrency,
  onLoaded:({id})=>verifiedModelLoaded('GLB:'+id),
  onTransfer:updateTransferProgress
 });
 if(loadedRealResources!==TOTAL_REAL_ASSETS||summonModels.size!==12)
  throw Error('R101 genuine asset readiness gate: '+loadedRealResources+'/'+TOTAL_REAL_ASSETS);
 stadiumEvidence?.mountAudience?.(summonModels);
 bleacherProps?.mount?.([0,1,2,3].map(index=>stadiumEvidence?.spectatorAnchor?.(index)));
 window.__ASDC_LOAD_METRICS.modelReadyMs=Math.round(performance.now()-loadingStartedAt);
 clearTimeout(slowLoadTimer);
 const slowHintOnReady=$('load-slow');
 if(slowHintOnReady)slowHintOnReady.hidden=true;
 summonPresence=createSummonPresence(THREE,scene,{
  actors,prototypes:summonModels,lifeWorld:arenaLife,
  onCombatImpact:(event)=>{
   // Only the accepted actual exchange sequence can emit this receipt.
   const type=event.type==='direct_hit'?'direct_hit':'actual_exchange';
   comedySpectacle?.trigger(type,event.side,event.serial,absoluteSeconds,{reduced});
   reply('ASDC_R102_COMBAT_IMPACT',{serial:event.serial,side:event.side,
    effect:type,damage:event.damage});
  }
 });
 ready=true;
 // All 12 summon GLBs are now validated; only now expose gameplay readiness.
 stageText('idle','12 种三维召唤实体与体育馆已载入 · 待命');
 const download=$('load-download');
 if(download)download.textContent='所有角色已下载，正在完成三维场景渲染';
 exposeQA();
 // R234 art-direction correction: use the already-authored Techartist mage
 // by default. She is loaded once after the arena's first frame and remains
 // hidden until a mapped magic card is actually cast. Explicit ?r226Mage=off
 // remains available as a rollback/performance diagnostic.
 let mageSetting=PARAMS.get('r226Mage');
 try{mageSetting ||=new URLSearchParams(window.parent.location.search).get('r226Mage')}catch{}
 if(mageSetting!=='off')mageGuest=createMageGuest(THREE,scene,{reducedMotion:reduced});
 reply('ASDC_R45_SCENE_READY',{originalVRMRigs:actors.length,independentHostVRMRigs:hostSourceActors.length,
  loadedSummonGlbs:summonModels.size,unit3dKinds:14,finalArtApproved:false});
 broadcastCamera();
 requestAnimationFrame(loop);
 if(PARAMS.get('preview')==='1')window.__r45SceneQA.playDemo();
}catch(e){
 console.error('R45_SCENE_MODEL_LOAD_FAILED',e);
 // Never pretend a partially loaded arena is ready. Show a playable recovery
 // action instead of leaving the player stuck with an unclickable error.
 clearTimeout(slowLoadTimer);
 const loading=$('loading');
 renderLoopActive=false;ready=false;
 loading.classList.remove('priority-ready');
 loading.hidden=false;
 const slowHint=$('load-slow');
 if(slowHint)slowHint.hidden=true;
 loading.dataset.error='true';
 const message=document.createElement('div');
 message.className='load-error';
 message.textContent='三维资源加载失败，游戏已暂停出牌以避免错误。'+
  String(e.message||e).slice(0,240);
 const retry=document.createElement('button');
 retry.id='retry-scene';
 retry.type='button';
 retry.textContent='↻ 重新加载三维场景';
 retry.addEventListener('click',()=>location.reload());
 const shell=loading.querySelector('.load-shell');
 const step=loading.querySelector('#load-step');
 if(step)step.textContent='入场准备遇到问题';
 const explain=loading.querySelector('#load-explain');
 if(explain)explain.textContent='已暂停出牌，避免人物缺失或不完整的战斗。';
 if(shell)shell.append(message,retry);
 else loading.replaceChildren(message,retry);
 reply('ASDC_R45_SCENE_FAILED',{retryAvailable:true,modelReady:false});
}
