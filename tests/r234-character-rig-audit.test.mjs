import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
const root='r45-duel/assets/summons';
function readGlb(name){
 const b=readFileSync(join(root,name));
 assert.equal(b.toString('ascii',0,4),'glTF',name+' GLB magic');
 assert.equal(b.readUInt32LE(4),2,name+' GLB version');
 const n=b.readUInt32LE(12);return JSON.parse(b.toString('utf8',20,20+n).trim());
}
const defaults={
 E03:'E03-Ellie-Landing-R97.glb',E04:'E04-Phil-Landing-R97.glb',
 G02:'G02-Snow-Landing-R97.glb',G03:'G03-Jay-Landing-R97.glb',
 G04:'G04-Victoria-Landing-R97.glb',T03:'T03-Rain-Landing-R97.glb',
 T04:'T04-Rex-Landing-R97.glb'
};
const pilots={
 E03:'E03-Ellie-Skinned-R132-BakedRest-PILOT.glb',
 E04:'E04-Phil-Skinned-R131-BakedRest-PILOT.glb',
 G02:'G02-Snow-Skinned-R132-BakedRest-PILOT.glb',
 G03:'G03-Jay-Skinned-R132-BakedRest-PILOT.glb',
 G04:'G04-Victoria-Skinned-R132-BakedRest-PILOT.glb',
 T03:'T03-Rain-Skinned-R132-BakedRest-PILOT.glb',
 T04:'T04-Rex-Skinned-R132-BakedRest-PILOT.glb'
};
test('production R97 human cast is morph-only, not weighted skeletal animation',()=>{
 for(const [id,file] of Object.entries(defaults)){
  const g=readGlb(file),skinnedNodes=g.nodes.filter(n=>Number.isInteger(n.skin));
  assert.equal(skinnedNodes.length,0,id+' default mesh nodes must not be mistaken for skin-bound meshes');
  assert.ok(g.animations.length>=3,id+' authored animation clips');
  const paths=new Set(g.animations.flatMap(a=>a.channels.map(c=>c.target.path)));
  assert.deepEqual([...paths],['weights'],id+' only morph-weight channels, no bone translation/rotation');
 }
});
test('seven isolated R132/R131 candidates contain real weighted skinned meshes',()=>{
 for(const [id,file] of Object.entries(pilots)){
  const g=readGlb(file),meshes=g.nodes.filter(n=>Number.isInteger(n.skin)&&Number.isInteger(n.mesh));
  assert.ok(g.skins.length>=1,id+' has a real skin');
  assert.ok(meshes.length>0,id+' has render-bound skinned meshes');
  const weighted=meshes.flatMap(n=>g.meshes[n.mesh].primitives).filter(p=>
   Number.isInteger(p.attributes?.JOINTS_0)&&Number.isInteger(p.attributes?.WEIGHTS_0));
  assert.ok(weighted.length>0,id+' has actual joint and weight buffers');
 }
});
test('seven skinned study pilots are rig-only, not native-performance-ready assets',()=>{
 for(const [id,file] of Object.entries(pilots)){
  const g=readGlb(file);
  assert.equal((g.animations||[]).length,0,id+' pilot must not be represented as having native authored clips');
  const skinBound=g.nodes.filter(n=>Number.isInteger(n.skin)&&Number.isInteger(n.mesh));
  assert.ok(skinBound.length>0,id+' remains a rig-only source study');
 }
 // The current runtime R119_Skeletal_* studies are authored in JavaScript,
 // not exported native Blender clips. They must never silently become the
 // definition of a production-ready actor.
 const registry=readFileSync('r45-duel/scene/summon-models.mjs','utf8');
 assert.match(registry,/R146_SEVEN_SOURCE_CAST/);
 assert.match(registry,/read\('r147ArtLab'\)==='on'/);
 assert.match(registry,/read\('r146Cast'\)==='on'/);
 assert.match(registry,/R97 author-approved films/);
});

test('canteen aunt remains a positive control for full skeletal acting',()=>{
 const g=readGlb('M02-CafeteriaAunt-ChefHat-Ladle-R114.glb');
 assert.ok(g.nodes.filter(n=>Number.isInteger(n.skin)&&Number.isInteger(n.mesh)).length>=10);
 assert.equal(g.animations.length,10);
 const paths=new Set(g.animations.flatMap(a=>a.channels.map(c=>c.target.path)));
 assert.ok(paths.has('rotation')&&paths.has('translation'));
});
test('R234.12 gives Snow/Rain measurable idle lower-body and arm acting',()=>{
 const legs=readFileSync('r45-duel/scene/r130-special-source-legs.mjs','utf8');
 assert.match(legs,/Idle:\[0,\.085,-\.062,\.078,0\]/);
 const ensemble=readFileSync('r45-duel/scene/r136-source-ensemble.mjs','utf8');
 assert.match(ensemble,/idleGain:1\.28/);assert.match(ensemble,/idleGain:1\.32/);
 assert.match(ensemble,/\*\(p\.idleGain\|\|1\)/);
 const pair=readFileSync('r45-duel/scene/r135-source-pair-acting.mjs','utf8');
 assert.match(pair,/id==='E03'\?1\.12:1\.16/);
});
test('R234 Snow material-safe pilot restores the full weighted head shell behind QA-only opt-in',()=>{
 const g=readGlb('G02-Snow-Skinned-R234-MaterialSafe-PILOT.glb');
 const head=g.meshes.find(m=>m.name==='GEO-snow-head');
 assert.ok(head,'Snow head mesh exists');
 const vertices=head.primitives.reduce((n,p)=>n+g.accessors[p.attributes.POSITION].count,0);
 assert.ok(vertices>=3000,`full source head shell retained, got ${vertices}`);
 assert.ok(head.primitives.every(p=>Number.isInteger(p.attributes.JOINTS_0)&&
  Number.isInteger(p.attributes.WEIGHTS_0)),'head primitives retain real source skin weights');
 assert.ok(g.materials.some(m=>m.name?.startsWith('R234_GLTF_')),'temporary glTF-safe material path is identifiable');
 const source=readFileSync('r45-duel/scene/summon-models.mjs','utf8');
 assert.match(source,/return qa&&R146_SEVEN_SOURCE_CAST&&read\('r234MaterialSafe'\)==='on'/);
 assert.match(source,/G02-Snow-Skinned-R234-MaterialSafe-PILOT\.glb/);
 assert.match(source,/G02:\{file:'G02-Snow-Landing-R97\.glb'/,'public default remains the R97 model');
});
