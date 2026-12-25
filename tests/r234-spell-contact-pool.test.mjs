import test from 'node:test';
import assert from 'node:assert/strict';
import {createSpellContactFX} from '../r45-duel/scene/spell-contact-fx.mjs';
import {SPELL_SIGNATURES} from '../r45-duel/scene/spell-response-contract.mjs';

let geometryCreated=0,materialCreated=0,geometryDisposed=0,materialDisposed=0;
class Vector3 {
 constructor(x=0,y=0,z=0){this.set(x,y,z);}
 set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}
 copy(v){return this.set(v.x,v.y,v.z);}
 clone(){return new Vector3(this.x,this.y,this.z);}
 setScalar(v){return this.set(v,v,v);}
}
class Euler extends Vector3 {set(x,y,z){return super.set(x,y,z);}}
class Color {
 constructor(value){this.value=value;}
 lerp(){return this;}
}
class Object3D {
 constructor(){this.children=[];this.position=new Vector3();this.rotation=new Euler();
  this.scale=new Vector3(1,1,1);this.visible=true;this.userData={};this.matrix={};}
 updateMatrix(){this.matrix={position:this.position.clone(),rotation:this.rotation.clone(),scale:this.scale.clone()};return this;}
 add(o){if(o.parent)o.parent.remove(o);this.children.push(o);o.parent=this;return this;}
 remove(o){this.children=this.children.filter(x=>x!==o);o.parent=null;return this;}
 removeFromParent(){this.parent?.remove(this);}
 traverse(fn){fn(this);for(const c of this.children)c.traverse(fn);}
}
class Group extends Object3D{}
class Geometry {constructor(){geometryCreated++;}setFromPoints(){return this;}dispose(){geometryDisposed++;}}
class Material {constructor(args){Object.assign(this,args);materialCreated++;}dispose(){materialDisposed++;}}
class Mesh extends Object3D {constructor(geometry,material){super();this.geometry=geometry;this.material=material;}}
class InstancedMesh extends Mesh {constructor(geometry,material,count){super(geometry,material);this.count=count;this.instances=[];this.colors=[];this.instanceMatrix={setUsage(){},needsUpdate:false};}
 setMatrixAt(i,m){this.instances[i]=m;} setColorAt(i,c){this.colors[i]=c;}}
class Line extends Mesh{}
class PointLight extends Object3D {constructor(color,intensity,distance,decay){super();this.color=new Color(color);this.intensity=intensity;this.distance=distance;this.decay=decay;}}
const geometryNames=['ConeGeometry','OctahedronGeometry','DodecahedronGeometry','TetrahedronGeometry',
 'SphereGeometry','CylinderGeometry','BoxGeometry','TubeGeometry','TorusGeometry'];
const THREE={Group,Mesh,InstancedMesh,Line,PointLight,Color,Vector3,Object3D,CatmullRomCurve3:class{},
 MeshBasicMaterial:Material,LineBasicMaterial:Material,BufferGeometry:Geometry,
 AdditiveBlending:2,NormalBlending:1};
for(const name of geometryNames)THREE[name]=class extends Geometry{};
const scene=new Group();

test('same spell signature reuses its contact geometry and materials after expiry',()=>{
 geometryCreated=materialCreated=geometryDisposed=materialDisposed=0;
 const fx=createSpellContactFX(THREE,scene);
 const signature=SPELL_SIGNATURES.K04;
 assert.ok(signature);
 assert.equal(fx.play(signature,{x:-5,y:0,z:0},0),true);
 const firstGeometryCount=geometryCreated,firstMaterialCount=materialCreated;
 assert.ok(firstGeometryCount>0&&firstMaterialCount>0);
 fx.update(2); // expire and move the complete effect into the bounded pool
 assert.equal(fx.stats.active,0);
 assert.equal(fx.stats.poolSize,1);
 assert.equal(geometryDisposed,0);
 assert.equal(materialDisposed,0);
 assert.equal(fx.play(signature,{x:5,y:0,z:1},3),true);
 assert.equal(fx.stats.poolHits,1);
 assert.equal(geometryCreated,firstGeometryCount);
 assert.equal(materialCreated,firstMaterialCount);
 assert.equal(fx.stats.active,1);
 assert.equal(scene.children[0].children.find(x=>(x.name||'').startsWith('R121_CONTACT_')).position.x,5);
 fx.dispose();
 assert.equal(fx.stats.active,0);
 assert.equal(fx.stats.poolSize,0);
 assert.equal(geometryDisposed,firstGeometryCount);
 assert.equal(materialDisposed,firstMaterialCount);
});

test('pool stays bounded and evicts old effects with disposal',()=>{
 const fx=createSpellContactFX(THREE,scene);
 const signatures=['K04','K05','K06','S03','S04','S05','Q03','Q04','P01','P02'];
 let now=0;
 for(const id of signatures){
  assert.equal(fx.play(SPELL_SIGNATURES[id],{x:0,y:0,z:0},now),true);
  now+=2;fx.update(now);
 }
 assert.ok(fx.stats.poolSize<=8);
 assert.ok(fx.stats.poolEvictions>=1);
 fx.dispose();
 assert.equal(fx.stats.poolSize,0);
});


test('compact contact retains elemental identity with fewer draw objects for area hits',()=>{
 const fx=createSpellContactFX(THREE,scene);
 const signature=SPELL_SIGNATURES.K04;
 assert.equal(fx.play(signature,{x:0,y:0,z:0},0,{kind:'unit',compact:false}),true);
 assert.equal(fx.play(signature,{x:1,y:0,z:0},0,{kind:'unit',compact:true}),true);
 const root=scene.children.at(-1);
 const detailed=root.children.find(x=>x.name?.includes('K04')&&x.position.x===0);
 const compact=root.children.find(x=>x.name?.includes('K04')&&x.position.x===1);
 assert.ok(detailed&&compact);
 assert.ok(detailed.children.length>compact.children.length);
 assert.equal(compact.children.length,1);
 assert.equal(compact.children[0].count,3);
 assert.equal(compact.children[0].colors.length,3);
 assert.ok(compact.children[0].material&&compact.children[0].material.color);
 fx.dispose();
});


test('all fifteen full-detail elements batch repeated contact forms into instanced meshes',()=>{
 const fx=createSpellContactFX(THREE,scene);
 const signatures=[...new Map(Object.values(SPELL_SIGNATURES).map(x=>[x.element,x])).values()];
 assert.equal(signatures.length,15);
 for(const signature of signatures){
  assert.equal(fx.play(signature,{x:0,y:0,z:0},0,{kind:'unit',compact:false}),true);
  const group=scene.children.at(-1);
  const batches=[];group.traverse(o=>{if(o.isInstancedMesh||o instanceof InstancedMesh)batches.push(o)});
  assert.ok(batches.length>=1,signature.element+' must have instanced shard batch');
  assert.ok(batches.length<=2,signature.element+' must stay within two instanced batches');
  if(!['wood','wind'].includes(signature.element))
   assert.ok(batches.some(o=>o.userData?.role==='batched-forms'),signature.element+' full form must be batched');
  fx.update(2);
 }
 fx.dispose();
});
