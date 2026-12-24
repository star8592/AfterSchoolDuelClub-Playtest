import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../r45-duel/assets/three/build/three.module.js';
import {createElementalVfx} from '../r45-duel/scene/elemental-vfx.mjs';

const disposeCounters={geometry:0,material:0};
const geometryDispose=THREE.BufferGeometry.prototype.dispose;
const materialDispose=THREE.Material.prototype.dispose;

function trackDisposal(){
 disposeCounters.geometry=0;disposeCounters.material=0;
 THREE.BufferGeometry.prototype.dispose=function(){disposeCounters.geometry++;return geometryDispose.call(this);};
 THREE.Material.prototype.dispose=function(){disposeCounters.material++;return materialDispose.call(this);};
}
function restoreDisposal(){
 THREE.BufferGeometry.prototype.dispose=geometryDispose;
 THREE.Material.prototype.dispose=materialDispose;
}

test('elemental cast reuses exact card resources after expiry and restores side anchor',()=>{
 trackDisposal();
 const scene=new THREE.Scene(),fx=createElementalVfx(THREE,scene);
 const card={id:'E01',side:'player',kind:'unit'};
 assert.equal(fx.playCard(card,0),true);
 assert.equal(fx.stats.poolMisses,1);
 const first=fx.root.children.find(x=>x.name.startsWith('R79_'));
 assert.ok(first);
 assert.equal(first.position.x,-1.75);
 fx.update(.5);
 assert.ok(first.children.find(x=>x.isPoints).material.uniforms.uAlpha.value>0);
 fx.update(3);
 assert.equal(fx.stats.active,0);
 assert.equal(fx.stats.poolSize,1);
 assert.equal(disposeCounters.geometry,0);
 assert.equal(disposeCounters.material,0);
 assert.equal(fx.playCard({...card,side:'ai'},4),true);
 assert.equal(fx.stats.poolHits,1);
 assert.equal(fx.stats.poolMisses,1);
 assert.equal(fx.root.children.find(x=>x.name.startsWith('R79_')),first);
 assert.equal(first.position.x,1.75);
 assert.equal(first.children.find(x=>x.isPoints).material.uniforms.uAlpha.value,0);
 assert.equal(first.children.find(x=>x.isPoints).material.uniforms.uTime.value,0);
 assert.equal(first.children.find(x=>x.isMesh&&x.material.uniforms?.uOpacity).material.uniforms.uOpacity.value,0);
 assert.equal(first.children.find(x=>x.isMesh&&x.material.uniforms?.uTime).material.uniforms.uTime.value,0);
 assert.equal(fx.stats.active,1);
 fx.dispose();
 assert.equal(fx.stats.poolSize,0);
 assert.ok(disposeCounters.geometry>0);
 assert.ok(disposeCounters.material>0);
 restoreDisposal();
});

test('elemental cast pool remains capped and evicts overflow',()=>{
 const scene=new THREE.Scene(),fx=createElementalVfx(THREE,scene);
 let now=0;
 for(let i=1;i<=10;i++){
  const id='E'+String(i).padStart(2,'0');
  assert.equal(fx.playCard({id,side:i%2?'player':'ai',kind:'spell'},now),true);
  now+=2;fx.update(now);
 }
 assert.equal(fx.stats.active,0);
 assert.equal(fx.stats.poolSize,7);
 assert.equal(fx.stats.poolMisses,10);
 assert.equal(fx.stats.poolEvictions,3);
 fx.dispose();
 assert.equal(fx.stats.poolSize,0);
});

test('R79 elemental shards and three lightning branches each use one batched draw object',()=>{
 const scene=new THREE.Scene(),fx=createElementalVfx(THREE,scene);
 for(const id of ['E05','T06','G05']){
  assert.equal(fx.playCard({id,side:'player',kind:'spell'},0),true);
  const group=fx.root.children.find(x=>x.name.startsWith('R79_'));
  assert.ok(group);
  const instanced=group.children.filter(x=>x.isInstancedMesh);
  assert.equal(instanced.length,1,'seven elemental shards are one InstancedMesh');
  assert.equal(instanced[0].count,7);
  const lines=group.children.filter(x=>x.isLineSegments);
  assert.equal(lines.length,1,'all three animated bolt branches share one LineSegments');
  assert.equal(lines[0].geometry.attributes.position.count,48);
  fx.update(.7);fx.update(3);
 }
 fx.dispose();
});
