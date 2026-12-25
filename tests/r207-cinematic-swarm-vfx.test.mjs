import test from 'node:test';
import assert from 'node:assert/strict';
import {createCinematicSwarmFX,isCinematicMotif} from '../r45-duel/scene/r207-cinematic-swarm-vfx.mjs';

class Group {
 constructor(){this.children=[];}
 add(object){this.children.push(object);object.parent=this;}
 remove(object){this.children=this.children.filter(x=>x!==object);object.parent=null;}
}
class Geometry {
 constructor(){this.attributes={};this.disposed=false;}
 setAttribute(key,value){this.attributes[key]=value;}
 dispose(){this.disposed=true;}
}
class Points {
 constructor(geometry,material){this.geometry=geometry;this.material=material;
  this.position={set:(x,y,z)=>{this.coords=[x,y,z];}};this.visible=true;}
 removeFromParent(){this.parent?.remove(this);}
}
class Material {
 constructor(args){Object.assign(this,args);this.disposed=false;}
 dispose(){this.disposed=true;}
}
class Color {
 constructor(value){this.value=value;}
 set(value){this.value=value;}
}
const THREE={
 BufferGeometry:Geometry,
 BufferAttribute:class {constructor(array,size){this.array=array;this.itemSize=size;}},
 ShaderMaterial:Material,Points,Color,AdditiveBlending:2
};
test('five cinematic signatures reuse one draw per active slot',()=>{
 const root=new Group();
 const fx=createCinematicSwarmFX(THREE,root,{capacity:2,particles:12});
 const first=fx.start('dream',{x:-1,y:0,z:0},'#aa9988');
 const second=fx.start('lightning',{x:1,y:0,z:0},'#3366ee');
 assert.ok(first&&second);
 assert.equal(first.mesh.coords[0],-1);
 assert.equal(fx.stats.active,2);
 assert.equal(fx.stats.drawCallsPerActiveEffect,1);
 assert.equal(root.children.length,2);
 assert.equal(fx.start('papers',{x:0,y:0,z:0},'#ffffff'),null);
 assert.equal(fx.stats.skipped,1);
 fx.update(first,.35,1);
 assert.equal(first.uniforms.uAge.value,.35);
 assert.ok(first.uniforms.uOpacity.value>0);
 fx.release(first);
 assert.equal(fx.stats.active,1);
 const reused=fx.start('cosmic',{x:0,y:0,z:0},'#ddddff');
 assert.equal(reused,first);
 assert.equal(fx.stats.emitted,3);
 fx.dispose();
 assert.equal(fx.stats.active,0);
 assert.equal(root.children.length,0);
 assert.ok(first.mesh.material.disposed);
 assert.ok(first.mesh.geometry.disposed);
});
test('unsupported signatures and accessibility budget',()=>{
 const root=new Group();
 const fx=createCinematicSwarmFX(THREE,root,{capacity:1,particles:120,reducedMotion:true});
 assert.equal(fx.stats.particlesPerEffect,72);
 assert.equal(fx.start('unmapped',{x:0,y:0,z:0},'#ffffff'),null);
 assert.equal(fx.stats.skipped,0);
 const slot=fx.start('lamp',{x:0,y:0,z:0},'#ffffff');
 assert.ok(slot);
 fx.update(slot,99,1);
 assert.equal(slot.uniforms.uAge.value,1);
 assert.equal(slot.uniforms.uOpacity.value,0);
 fx.release(slot);
 fx.release(slot);
 assert.equal(fx.stats.released,1);
 fx.dispose();
});

test('all ten cinematic motifs retain one reusable slot and stable IDs',()=>{
 const root=new Group();
 const fx=createCinematicSwarmFX(THREE,root,{capacity:1,particles:48});
 const motifs=['dream','papers','lamp','lightning','cosmic','chili','tidal','steam','tornado','volcano'];
 for(const [index,motif] of motifs.entries()){
  assert.equal(isCinematicMotif(motif),true);
  const slot=fx.start(motif,{x:1,y:0,z:0},'#ffffff',{sourceX:-2});
  assert.ok(slot);
  assert.equal(slot.uniforms.uMode.value,index+1);
  fx.update(slot,.5,1);
  assert.ok(slot.uniforms.uOpacity.value>0);
  assert.equal(fx.stats.drawCallsPerActiveEffect,1);
  fx.release(slot);
 }
 assert.equal(isCinematicMotif('unknown'),false);
 assert.equal(fx.stats.emitted,10);
 assert.equal(fx.stats.released,10);
 assert.equal(fx.stats.active,0);
 assert.equal(root.children.length,1);
 fx.dispose();
});

test('particle shader bounds blended sprite footprint and rejects empty radial corners early',()=>{
 const root=new Group();
 const fx=createCinematicSwarmFX(THREE,root,{capacity:1,particles:24});
 const slot=fx.start('cosmic',{x:0,y:0,z:0},'#ffffff');
 assert.ok(slot);
 assert.match(slot.mesh.material.vertexShader,/3\.0,24\.0/);
 assert.match(slot.mesh.material.fragmentShader,/dot\(p,p\)>0\.245\) discard/);
 assert.match(slot.mesh.material.fragmentShader,/papers retain their full sheet corners|vMode<2\.5/);
 fx.dispose();
});
