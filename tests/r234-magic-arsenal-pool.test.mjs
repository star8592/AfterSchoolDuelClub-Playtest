import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../r45-duel/assets/three/build/three.module.js';
import {BY_ID} from '../r45-duel/engine.mjs';
import {CARD_MAGIC_MOTIFS,createMagicArsenal} from '../r45-duel/scene/magic-arsenal.mjs';

function cast(id,side,serial){
 return {type:'ASDC_R81_SPELL_RESULT',card:id,effect:BY_ID[id].effect,
  side,serial,damage:1,directDamage:0,targetUids:[]};
}

test('46-card magic arsenal reuses exact spell scene and restores side/animation state',()=>{
 const scene=new THREE.Scene(),fx=createMagicArsenal(THREE,scene);
 assert.equal(BY_ID.K01.kind,'spell');
 assert.ok(CARD_MAGIC_MOTIFS.K01);
 assert.equal(fx.play(cast('K01','player',1),0),true);
 const first=fx.root.children.find(x=>x.name==='R111_banana_K01');
 assert.ok(first);
 assert.equal(first.position.x,1.72);
 fx.update(3);
 assert.equal(fx.stats.active,0);
 assert.equal(fx.stats.poolSize,1);
 assert.equal(fx.play(cast('K01','ai',2),4),true);
 assert.equal(fx.stats.poolHits,1);
 assert.equal(fx.stats.poolMisses,1);
 assert.equal(fx.root.children.find(x=>x.name==='R111_banana_K01'),first);
 assert.equal(first.position.x,-1.72);
 assert.equal(fx.stats.active,1);
 fx.update(6);
 assert.equal(fx.stats.poolSize,1);
 assert.equal(fx.stats.active,0);
 fx.dispose();
 assert.equal(fx.stats.poolSize,0);
 assert.equal(fx.root.parent,null);
});

test('magic arsenal pool caps at four distinct card identities and disposes overflow',()=>{
 const scene=new THREE.Scene(),fx=createMagicArsenal(THREE,scene);
 let now=0,serial=0;
 for(const id of ['K01','K02','K03','K04','K05','K06','K07','K08']){
  assert.equal(BY_ID[id].kind,'spell');
  assert.equal(fx.play(cast(id,'player',++serial),now),true);
  now+=3;fx.update(now);
 }
 assert.equal(fx.stats.active,0);
 assert.equal(fx.stats.poolSize,4);
 assert.equal(fx.stats.poolMisses,8);
 assert.equal(fx.stats.poolEvictions,4);
 assert.equal(fx.stats.played,8);
 fx.dispose();
 assert.equal(fx.stats.poolSize,0);
});
