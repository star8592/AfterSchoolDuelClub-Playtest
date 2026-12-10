/**
 * Exact-index batching for VRM hair. No vertex welding, decimation, rebind,
 * face morph modification, material changes or bone removal. Only siblings
 * with identical vertex attributes and rig bindings are eligible.
 * Called on the permanent host clone AFTER the original identity/face gate.
 */
function eligible(mesh){
 const g=mesh.geometry,m=mesh.material;
 return mesh.isSkinnedMesh&&mesh.visible&&mesh.children.length===0&&
  !Array.isArray(m)&&m&&!m.transparent&&m.alphaTest>0&&m.depthWrite&&
  g?.index?.array&&g.groups.length===0&&g.drawRange.start===0&&
  g.drawRange.count>=g.index.count&&!mesh.morphTargetInfluences?.length&&
  Object.values(g.morphAttributes||{}).every(a=>a.length===0)&&
  mesh.skeleton&&mesh.name.startsWith('Hair001baked');
}
function compatible(a,b){
 if(a.material!==b.material||a.bindMode!==b.bindMode||
    a.castShadow!==b.castShadow||a.receiveShadow!==b.receiveShadow||
    a.frustumCulled!==b.frustumCulled||a.renderOrder!==b.renderOrder||
    a.layers.mask!==b.layers.mask||a.geometry.index.array.constructor!==b.geometry.index.array.constructor||
    !a.matrix.equals(b.matrix)||!a.bindMatrix.equals(b.bindMatrix)||
    !a.bindMatrixInverse.equals(b.bindMatrixInverse))return false;
 const ga=a.geometry,gb=b.geometry;
 const keys=Object.keys(ga.attributes);
 if(keys.length!==Object.keys(gb.attributes).length||keys.some(k=>ga.attributes[k]!==gb.attributes[k]))return false;
 const sa=a.skeleton,sb=b.skeleton;
 return sa.bones.length===sb.bones.length&&sa.boneInverses.length===sb.boneInverses.length&&
  sa.bones.every((bone,i)=>bone===sb.bones[i])&&
  sa.boneInverses.every((matrix,i)=>matrix.equals(sb.boneInverses[i]));
}
export function batchHostHairIndices(THREE,pivot){
 const stats={before:0,after:0,batches:0,removedDraws:0,indexCount:0,sharedVertexBuffers:true};
 const groups=[];
 pivot.traverse(o=>{if(o.name==='Hair001'&&o.isGroup)groups.push(o);});
 for(const parent of groups){
  const meshes=parent.children.filter(m=>m.isSkinnedMesh);
  stats.before+=meshes.length;
  const buckets=[];
  for(const mesh of meshes){
   if(!eligible(mesh))continue;
   mesh.updateMatrix();
   const bucket=buckets.find(b=>compatible(b[0],mesh));
   if(bucket)bucket.push(mesh);else buckets.push([mesh]);
  }
  for(const bucket of buckets){
   if(bucket.length<2)continue;
   const first=bucket[0],source=first.geometry;
   const count=bucket.reduce((sum,m)=>sum+m.geometry.index.count,0);
   const indices=new source.index.array.constructor(count);
   let at=0;
   for(const mesh of bucket){indices.set(mesh.geometry.index.array,at);at+=mesh.geometry.index.count;}
   // Share the original BufferAttributes, not a copy per strand.
   const geometry=new THREE.BufferGeometry();
   geometry.name=source.name+'_R207_IndexBatch';
   for(const [key,attribute] of Object.entries(source.attributes))geometry.setAttribute(key,attribute);
   geometry.setIndex(new THREE.BufferAttribute(indices,1));
   if(geometry.index.count!==count||at!==count)throw Error('R207 hair index count mismatch');
   first.geometry=geometry;
   // Do not dispose old geometry: the source rig and other clones own it.
   for(const mesh of bucket.slice(1))parent.remove(mesh);
   stats.batches++;stats.removedDraws+=bucket.length-1;stats.indexCount+=count;
  }
  stats.after+=parent.children.filter(m=>m.isSkinnedMesh).length;
 }
 return stats;
}
