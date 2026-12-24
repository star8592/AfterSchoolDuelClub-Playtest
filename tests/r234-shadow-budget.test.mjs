import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../r45-duel/assets/three/build/three.module.js';
import {characterMeshCastsShadow,R234_SHADOW_MIN_RADIUS} from '../r45-duel/scene/r234-shadow-budget.mjs';

test('character shadow budget always preserves skinned silhouettes',()=>{
 const mesh=new THREE.SkinnedMesh(new THREE.BoxGeometry(.05,.05,.05),new THREE.MeshBasicMaterial());
 assert.equal(characterMeshCastsShadow(mesh),true);
});
test('large rigid character parts cast shadows; tiny ornaments do not',()=>{
 const body=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial());
 const ornament=new THREE.Mesh(new THREE.SphereGeometry(.06,8,6),new THREE.MeshBasicMaterial());
 assert.equal(characterMeshCastsShadow(body),true);
 assert.equal(characterMeshCastsShadow(ornament),false);
 assert.ok(R234_SHADOW_MIN_RADIUS>=.2&&R234_SHADOW_MIN_RADIUS<=.4);
});
test('non-mesh and missing geometry fail closed as shadow casters',()=>{
 assert.equal(characterMeshCastsShadow(new THREE.Group()),false);
 assert.equal(characterMeshCastsShadow({isMesh:true}),false);
});
