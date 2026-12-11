import assert from 'node:assert/strict';
import {createElectricArcFX} from '../r45-duel/scene/r217-electric-arc.mjs';
class Attribute{constructor(array,itemSize){this.array=array;this.itemSize=itemSize}setUsage(){return this}}
class Geometry{constructor(){this.attributes={};this.disposed=false}setAttribute(n,a){this.attributes[n]=a}dispose(){this.disposed=true}}
class Material{constructor(options){Object.assign(this,options)}dispose(){this.disposed=true}}
class Mesh{constructor(g,m){this.geometry=g;this.material=m}removeFromParent(){this.removed=true}}
const THREE={BufferGeometry:Geometry,BufferAttribute:Attribute,ShaderMaterial:Material,Mesh,DynamicDrawUsage:1,DoubleSide:2,AdditiveBlending:3};
const near=(a,b,epsilon=2e-5)=>assert.ok(Math.abs(a-b)<epsilon, String(a)+' vs '+String(b));
let tests=0;
for(const reducedMotion of [false,true]){
 const meshes=[],root={add(m){meshes.push(m)}};
 const fx=createElectricArcFX(THREE,root,{capacity:4,reducedMotion});
 const targets=Array.from({length:5},(_,i)=>({x:2+i*.5,y:.8+i*.1,z:-1+i*.4,uid:'U'+i}));
 let source={x:-5,y:1.8,z:.6};
 const slot=fx.start({sourceX:source.x,sourceY:source.y,sourceZ:source.z,targetX:targets[0].x,targetY:targets[0].y,targetZ:targets[0].z,targets,serial:17,resolve:()=>({source,targets})});
 fx.update(slot,.23,1.52);near(fx.stats.lastAnchor.progress,.5);
 fx.update(slot,.46,1.52);near(fx.stats.lastAnchor.progress,1);
 assert.deepEqual(fx.stats.lastAnchor.targetUids,targets.map(x=>x.uid));
 const positions=slot.g.attributes.position.array;
 const seg=fx.stats.segments;
 // Last quad's two endpoint edges average to the real target center.
 for(let i=0;i<targets.length;i++){
  const off=(i*seg+seg-1)*18;
  for(let k=0;k<3;k++)near((positions[off+12+k]+positions[off+15+k])/2,[targets[i].x,targets[i].y,targets[i].z][k]);
 }
 tests++;
 source={x:-4.7,y:2.1,z:.8};
 fx.update(slot,.70,1.52);assert.deepEqual(fx.stats.lastAnchor.source,[-4.7,2.1,.8]);
 tests++;
 for(let i=0;i<3;i++)assert.ok(fx.start({sourceX:-5,targetX:2,serial:20+i}));
 assert.equal(fx.start({sourceX:-5,targetX:2}),null);assert.equal(fx.stats.active,4);
 fx.release(slot);assert.equal(fx.stats.active,3);assert.equal(slot.resolve,null);
 fx.dispose();assert.equal(fx.stats.active,0);assert.equal(fx.stats.released,4);assert.ok(meshes.every(x=>x.removed&&x.geometry.disposed&&x.material.disposed));
 tests++;
 console.log(JSON.stringify({reducedMotion,branches:fx.stats.branches,segments:seg,vertices:positions.length/3,allFiveEndpoints:true,tracking:true,poolCleanup:true}));
}
console.log('PASS',tests,'independent geometry checks');
