import test from 'node:test';
import assert from 'node:assert/strict';
import {createCpuProfiler} from '../r45-duel/scene/r234-cpu-profiler.mjs';
test('CPU profiler records section calls even when measured work throws',()=>{
 const p=createCpuProfiler({windowSize:2});assert.equal(p.measure('work',()=>7),7);
 assert.throws(()=>p.measure('work',()=>{throw Error('expected')}),/expected/);
 const s=p.snapshot();assert.equal(s.sections.work.calls,2);assert.equal(s.sections.work.samples,2);
 assert.ok(s.sections.work.maxMs>=0);assert.ok(s.sections.work.p95Ms>=0);
});
test('CPU profiler bounds its rolling sample window and can be disabled',()=>{
 const p=createCpuProfiler({windowSize:2});for(let i=0;i<5;i++)p.measure('x',()=>i);
 assert.equal(p.snapshot().sections.x.samples,2);assert.equal(p.snapshot().sections.x.calls,5);
 const off=createCpuProfiler({enabled:false});assert.equal(off.measure('x',()=>9),9);assert.equal(off.snapshot().totalCalls,0);
});
