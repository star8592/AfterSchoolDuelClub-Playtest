import test from 'node:test';
import assert from 'node:assert/strict';
import {batchHostHairIndices} from '../r45-duel/scene/r207-hair-index-batching.mjs';
class Matrix {constructor(value=0){this.value=value}equals(m){return this.value===m.value}}
class BufferAttribute {constructor(array,itemSize){this.array=array;this.itemSize=itemSize;this.count=array.length/itemSize}}
class BufferGeometry {
 constructor(){this.attributes={};this.groups=[];this.drawRange={start:0,count:Infinity};this.morphAttributes={};}
 setAttribute(k,v){this.attributes[k]=v;}
 setIndex(i){this.index=i;}
}
const THREE={BufferAttribute,BufferGeometry};
function fixture(){
 const material={alphaTest:.5,transparent:false,depthWrite:true};
 const bone={};const attributes={position:new BufferAttribute(new Float32Array(12),3),skinIndex:new BufferAttribute(new Uint16Array(16),4),skinWeight:new BufferAttribute(new Float32Array(16),4)};
 function mesh(name,indices,overrides={}){
  const geometry=new BufferGeometry();geometry.attributes={...attributes};geometry.setIndex(new BufferAttribute(Uint32Array.from(indices),1));
  return {name,isSkinnedMesh:true,visible:true,children:[],material,geometry,skeleton:{bones:[bone],boneInverses:[new Matrix()]},bindMode:'attached',castShadow:true,receiveShadow:true,frustumCulled:false,renderOrder:0,layers:{mask:1},matrix:new Matrix(),bindMatrix:new Matrix(),bindMatrixInverse:new Matrix(),updateMatrix(){},...overrides};
 }
 const children=[mesh('Hair001baked',[0,1,2]),mesh('Hair001baked_1',[2,1,3]),mesh('Hair001baked_2',[0,2,3],{bindMatrix:new Matrix(1)}),mesh('Hair001baked_3',[0,1,3],{morphTargetInfluences:[0]})];
 const parent={name:'Hair001',isGroup:true,children,remove(m){this.children=this.children.filter(x=>x!==m)}};
 const pivot={traverse(fn){fn(parent)}};
 return {parent,pivot,children,attributes};
}
test('exact index batching retains all triangles and shares attributes; incompatible rigs remain',()=>{
 const f=fixture(),first=f.children[0],oldGeometry=first.geometry;
 const stats=batchHostHairIndices(THREE,f.pivot);
 assert.deepEqual(stats,{before:4,after:3,batches:1,removedDraws:1,indexCount:6,sharedVertexBuffers:true});
 assert.deepEqual([...first.geometry.index.array],[0,1,2,2,1,3]);
 assert.equal(first.geometry.attributes.position,f.attributes.position);
 assert.equal(first.geometry.attributes.skinWeight,f.attributes.skinWeight);
 assert.deepEqual([...oldGeometry.index.array],[0,1,2]);
 assert.ok(f.parent.children.includes(f.children[2]));
 assert.ok(f.parent.children.includes(f.children[3]));
});
test('transparent materials are not combined',()=>{
 const f=fixture();f.children[0].material.transparent=true;
 assert.equal(batchHostHairIndices(THREE,f.pivot).removedDraws,0);
});
