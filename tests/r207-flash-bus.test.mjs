import test from 'node:test';
import assert from 'node:assert/strict';
import {createFlashBus} from '../r45-duel/scene/r207-flash-bus.mjs';
class Color{constructor(value){this.value=value}copy(o){this.value=o.value;return this}}
class Vector3{constructor(){this.x=this.y=this.z=0}copy(o){Object.assign(this,o);return this}}
class PointLight{constructor(c,i,d){this.color=new Color(c);this.position=new Vector3();this.intensity=i;this.distance=d}removeFromParent(){this.removed=true}}
test('four channels share one physical light, strongest wins, idle resets',()=>{
 const nodes=[];const bus=createFlashBus({PointLight,Color,Vector3},{add:x=>nodes.push(x)});
 const a=bus.channel('a',3),b=bus.channel('b',4),c=bus.channel('c',2),d=bus.channel('d',1);
 a.intensity=1;b.intensity=4;c.intensity=2;d.intensity=3;b.position.x=7;
 bus.update();assert.equal(nodes.length,1);assert.equal(nodes[0].intensity,4);
 assert.equal(nodes[0].color.value,'b');assert.equal(nodes[0].position.x,7);assert.equal(nodes[0].distance,4);
 for(const req of [a,b,c,d])req.intensity=0;
 bus.update();assert.equal(nodes[0].intensity,0);assert.equal(bus.stats.channels,4);
 bus.dispose();assert.equal(nodes[0].removed,true);
});
