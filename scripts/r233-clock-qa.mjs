import assert from 'node:assert/strict';
import {createPresentationClock} from '../r45-duel/scene/r233-presentation-clock.mjs';
for(const fps of [60,30,15,10,5,4,2]){
 const clock=createPresentationClock();clock.step(0);
 let t=0,elapsed=0,old=0,contact=0,oldContact=0;
 while(!contact||!oldContact){t+=1000/fps;elapsed+=clock.step(t);old+=Math.min(.065,1/fps);if(!contact&&elapsed>=1.15-1e-9)contact=t;if(!oldContact&&old>=1.15-1e-9)oldContact=t;}
 assert(contact<=oldContact+1e-5);console.log(JSON.stringify({fps,contactMs:Math.round(contact),oldContactMs:Math.round(oldContact)}));
}
const c=createPresentationClock();assert.equal(c.step(0),0);assert.equal(c.step(100),.1);
c.suspend();assert.equal(c.step(60000,true),0);c.resume();assert.equal(c.step(61000),0);assert.equal(c.step(61100),.1);assert.equal(c.step(65000),.25);
console.log('HIDDEN_AND_LONG_STALL_PASS',JSON.stringify(c.stats));
