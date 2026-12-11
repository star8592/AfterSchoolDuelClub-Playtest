import assert from 'node:assert/strict';
import http from 'node:http';
import {createModelTransport} from '../r45-duel/scene/r223-model-transport.mjs';
const calls=new Map();
const server=http.createServer((req,res)=>{
 const p=req.url;calls.set(p,(calls.get(p)||0)+1);
 if(p==='/404'){res.writeHead(404);res.end();return}
 if(p==='/stall'||p==='/recover'&&calls.get(p)===1){res.writeHead(200);res.write('123456789012');return}
 if(p==='/503'&&calls.get(p)===1){res.writeHead(503);res.end();return}
 setTimeout(()=>{res.writeHead(200);res.end('glTF0123456789abcdef')},20);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const t=createModelTransport({idleMs:110,deadlineMs:400,capacity:3});
try{
 assert.equal((await t.download(base+'/recover')).length,20);
 assert.equal(calls.get('/recover'),2);
 await t.download(base+'/503');assert.equal(calls.get('/503'),2);
 await assert.rejects(t.download(base+'/404'));assert.equal(calls.get('/404'),1);
 await assert.rejects(t.download(base+'/stall'));assert.equal(calls.get('/stall'),2);
 await Promise.all(Array.from({length:12},(_,i)=>t.download(base+'/ok'+i)));
 assert.equal(t.stats.active,0);assert.equal(t.stats.queued,0);assert.equal(t.stats.peak,3);
 assert.equal(t.stats.retries,3);assert.equal(t.stats.failed,2);assert.equal(t.stats.completed,14);
 console.log('PASS stall recovery, permanent 404, 503 retry, terminal timeout, concurrency',JSON.stringify(t.stats));
}finally{server.closeAllConnections();server.close()}
