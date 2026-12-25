import test from 'node:test';
import assert from 'node:assert/strict';
import {createGpuTimer} from '../r45-duel/scene/r234-gpu-timer.mjs';
function fakeGL(){
 let id=0,disjoint=false;const results=new Map();
 const gl={QUERY_RESULT_AVAILABLE:1,QUERY_RESULT:2,createQuery(){const q={id:++id};results.set(q,{ready:false,ns:0});return q;},beginQuery(_target,q){gl.active=q;},endQuery(){if(gl.active){const x=results.get(gl.active);x.ready=true;x.ns=4_200_000;gl.active=null;}},getQueryParameter(q,p){const x=results.get(q);return p===1?x.ready:x.ns;},deleteQuery(q){results.delete(q);},getParameter(){return disjoint;},getExtension(){return {TIME_ELAPSED_EXT:3,GPU_DISJOINT_EXT:4};},setDisjoint(v){disjoint=v;},get remaining(){return results.size;}};return gl;
}
test('GPU timer is asynchronous and reports completed query percentiles',()=>{
 const gl=fakeGL(),t=createGpuTimer(gl);assert.equal(t.stats.supported,true);
 assert.equal(t.begin(),true);assert.equal(t.end(),true);assert.equal(t.stats.samples,0);
 t.poll();assert.equal(t.stats.samples,1);assert.equal(t.stats.p50Ms,4.2);assert.equal(t.stats.p95Ms,4.2);
 t.dispose();assert.equal(gl.remaining,0);
});
test('GPU timer refuses overlapping queries and clears disjoint results',()=>{
 const gl=fakeGL(),t=createGpuTimer(gl,{maxPending:1});
 assert.equal(t.begin(),true);assert.equal(t.begin(),false);t.end();
 gl.setDisjoint(true);t.poll();assert.equal(t.stats.disjoint,1);assert.equal(t.stats.pending,0);assert.equal(t.stats.samples,0);
 t.dispose();assert.equal(gl.remaining,0);
});
test('unsupported WebGL contexts fail closed without throwing',()=>{
 const t=createGpuTimer({getExtension(){return null;}});assert.equal(t.stats.supported,false);
 assert.equal(t.begin(),false);assert.equal(t.end(),false);t.poll();t.dispose();
});
