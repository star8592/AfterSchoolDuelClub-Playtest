import test from 'node:test';
import assert from 'node:assert/strict';
import {createRenderBudget} from '../r45-duel/scene/r207-render-budget.mjs';
const sample=(budget,now,p50=31,p95=50,busy=false,count=60)=>budget.sample({p50,p95,count,now,busy});
test('only sustained slow frames reduce resolution, and scale is bounded',()=>{
 const b=createRenderBudget();
 assert.equal(sample(b,1000),false);assert.equal(sample(b,2000),false);
 assert.equal(sample(b,3000),true);assert.equal(b.scale,.9);
 for(let t=4000;t<=7000;t+=1000)assert.equal(sample(b,t),false);
 assert.equal(sample(b,8000),true);assert.equal(b.scale,.8);
 for(let t=9000;t<=20000;t+=1000)sample(b,t);
 assert.equal(b.scale,.8);assert.equal(b.shadowHz(false),12);
 assert.equal(b.shadowHz(true),20);
});
test('busy and short windows cannot reduce quality; disabled profile remains unchanged',()=>{
 for(const b of [createRenderBudget(),createRenderBudget({enabled:false})]){
  for(let t=1000;t<=20000;t+=1000)sample(b,t,50,100,true);
  for(let t=21000;t<=40000;t+=1000)sample(b,t,50,100,false,12);
  assert.equal(b.scale,1);
 }
 const legacy=createRenderBudget({enabled:false});
 for(let t=1000;t<=20000;t+=1000)sample(legacy,t);
 assert.equal(legacy.scale,1);
});
test('quality returns gradually with sustained fast frames',()=>{
 const b=createRenderBudget();[1000,2000,3000,4000,5000,6000,7000,8000].forEach(t=>sample(b,t));
 assert.equal(b.scale,.8);
 for(let t=9000;t<=17000;t+=1000)assert.equal(sample(b,t,15,19),false);
 assert.equal(sample(b,18000,15,19),true);assert.equal(b.scale,.9);
 for(let t=19000;t<=28000;t+=1000)sample(b,t,15,19);
 assert.equal(b.scale,1);assert.equal(b.stats.changes,4);
});
