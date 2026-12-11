import {pathToFileURL} from 'node:url';
const root=process.argv[2],mode=process.argv[3];
const load=p=>import(pathToFileURL(root+'/'+p).href);
const T=await load('assets/three/build/three.module.js');
const {CARDS}=await load('engine.mjs');
const {createSpellImpact}=await load('scene/spell-impact.mjs');
const {createMagicArsenal,isCinematicCard}=await load('scene/magic-arsenal.mjs');
const {createSpellContactFX}=await load('scene/spell-contact-fx.mjs');
const {describeSpellContact}=await load('scene/spell-response-contract.mjs');
const {createElementalVfx}=await load('scene/elemental-vfx.mjs');
const {createComedySpectacle}=await load('scene/comedy-spectacle.mjs');
const {createDuelEffects}=await load('scene/duel-effects.mjs');
const census=root=>{let ring=0,objects=0,triangles=0;root.traverseVisible(o=>{if(o.isMesh||o.isLine||o.isPoints){objects++;if(['TorusGeometry','RingGeometry'].includes(o.geometry?.type))ring++;if(o.isMesh){const n=o.geometry?.index?.count??o.geometry?.attributes.position?.count??0;triangles+=n/3*(o.isInstancedMesh?o.count:1)}}});return{ring,objects,triangles}};
const totals={ring:0,objects:0,triangles:0},rows=[];
for(const c of CARDS.filter(c=>c.kind==='spell')){
 const scene=new T.Scene(),impact=createSpellImpact(T,scene),arsenal=createMagicArsenal(T,scene),contact=createSpellContactFX(T,scene);
 const e={type:'ASDC_R81_SPELL_RESULT',card:c.id,effect:c.effect,serial:1,side:'player',damage:2,directDamage:0,targetUids:['U1']};
 const legacy=['E06','Q01','X07'].includes(c.id);
 if(!impact.play(e,0,{cinematicOwner:mode==='new'?!legacy:isCinematicCard(c.id)}))throw Error('accept '+c.id);
 if(mode!=='new'||!legacy){if(!arsenal.play(e,0))throw Error('arsenal '+c.id)}
 const d=describeSpellContact(e);
 if(!contact.play(d,{x:1.75,y:0,z:0},.2,{kind:'unit'}))throw Error('contact '+c.id);
 impact.update(.4);arsenal.update(.4);contact.update(.4);
 const n=census(scene);if(n.objects===0)throw Error('empty '+c.id);
 for(const k in totals)totals[k]+=n[k];rows.push({id:c.id,...n});
 if(mode==='new'&&n.ring)throw Error('ring '+c.id);
 impact.update(10);arsenal.update(10);contact.update(10);
 if(impact.stats.active||arsenal.stats.active||contact.stats.active)throw Error('cleanup '+c.id);
 impact.dispose();arsenal.dispose();contact.dispose();
}
const scene=new T.Scene();
const spawn=createElementalVfx(T,scene),comic=createComedySpectacle(T,scene),duel=createDuelEffects(T,scene);
spawn.playCard({id:'E01',kind:'unit',side:'player'},0);spawn.update(.4);
comic.trigger('summon_ember','player',1,0);comic.update(.4);
duel.pulse('player',0);duel.update({absoluteSec:.4,playing:true,fightTime:2.93,visible:[true,true]});
const aux=census(scene);
if(mode==='new'&&aux.ring)throw Error('auxiliary ring');
console.log(JSON.stringify({mode,cards:rows.length,totals,aux,rows}));
