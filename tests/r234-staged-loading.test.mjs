import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../r45-duel/scene/scene.mjs',import.meta.url),'utf8');
const html=readFileSync(new URL('../r45-duel/scene/index.html',import.meta.url),'utf8');
const at=(needle)=>{
 const index=source.indexOf(needle);
 assert.notEqual(index,-1,`missing staged-loading contract: ${needle}`);
 return index;
};

test('real arena and two original duelists paint before summon GLB decoding starts',()=>{
 const priorityActors=at('const [loadedActors,loadedHosts]=await Promise.all([');
 const duelistsReady=at('makeDuelistHosts();');
 const priorityPaint=at('window.__ASDC_LOAD_METRICS.priorityStageReadyMs=');
 const revealPriorityScene=at("$('loading').classList.add('priority-ready');");
 const startRenderLoop=source.indexOf('requestAnimationFrame(loop);',revealPriorityScene);
 const activateRenderLoop=at('renderLoopActive=true;');
 assert.notEqual(startRenderLoop,-1,'priority scene must start its render loop before secondary loading');
 const startSummonStage=at('summonModels=await preloadSummonModels(');
 assert.ok(priorityActors<duelistsReady);
 assert.ok(duelistsReady<priorityPaint);
 assert.ok(priorityPaint<revealPriorityScene);
 assert.ok(revealPriorityScene<startRenderLoop);
 assert.ok(revealPriorityScene<activateRenderLoop);
 assert.ok(activateRenderLoop<startSummonStage);
 assert.ok(startRenderLoop<startSummonStage,
  'secondary summon decoding must not block the first real arena frame');
});

test('gameplay readiness remains fail-closed until all twelve real summon models validate',()=>{
 const loadSummons=at('summonModels=await preloadSummonModels(');
 const twelveGate=at('if(loadedRealResources!==TOTAL_REAL_ASSETS||summonModels.size!==12)');
 const presence=at('summonPresence=createSummonPresence(THREE,scene,{');
 const gameplayReady=at('ready=true;');
 const expose=at('exposeQA();');
 const readyReply=at("reply('ASDC_R45_SCENE_READY'");
 assert.ok(loadSummons<twelveGate);
 assert.ok(twelveGate<presence);
 assert.ok(presence<gameplayReady);
 assert.ok(gameplayReady<expose);
 assert.ok(expose<readyReply);
});

test('a secondary-stage asset failure restores the recovery overlay',()=>{
 const catchStart=at("}catch(e){\n console.error('R45_SCENE_MODEL_LOAD_FAILED',e);");
 const reveal=source.indexOf("loading.classList.remove('priority-ready');\n loading.hidden=false;",catchStart);
 assert.notEqual(reveal,-1,'loading/recovery overlay must be visible after a late GLB failure');
});

test('compact stage chip preserves real byte progress and the slow-load recovery hint',()=>{
 assert.match(html,/#loading\.priority-ready/);
 assert.match(html,/#loading\.priority-ready #load-progress/);
 assert.match(source,/if\(loadedRealResources===TOTAL_REAL_ASSETS\)return;/);
 assert.match(source,/if\(loadedRealResources===TOTAL_REAL_ASSETS\|\|\$\('loading'\)\?\.dataset\.error==='true'\)return;/);
});
