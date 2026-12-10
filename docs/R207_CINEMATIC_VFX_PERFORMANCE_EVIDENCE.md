# R207 — Cinematic VFX and frame-budget optimization (candidate, 2026-12-11)

## Scope and provenance
Reference: [iamtechartist/moth-lantern-game-vfx](https://github.com/iamtechartist/moth-lantern-game-vfx), MIT. We studied its shared-draw swarm, shader-driven spark lifetime, batched halos, effect timelines and lightmap strategy. The game keeps its existing Three.js WebGL renderer; R207 implements independent WebGL2/GLSL shaders, not a WebGPU/TSL dependency.

This branch is a **candidate**, NOT the published main branch. It must pass visual gameplay and hardware FPS QA before merge. Core combat damage, HP, cards, actors, skeletons, camera and sound are untouched.

## Concrete changes
- A four-slot, fixed-budget procedural swarm pool (144 particles/effect, 72 with reduced motion) with one draw call per active effect. Five motifs: dream/moth cloak, papers/ribbon, lamp/fire, lightning/chain, cosmic/eclipsing.
- Instanced existing spell fragments instead of independent meshes. Individual per-fragment choreography remains driven by absolute cast time.
- Four scene VFX subsystems allocate one persistent light each, instead of one light every time a spell hits or casts. A shared pulse tracks the strongest active effect.
- Fourteen blackboard-eraser fragments replaced with one instanced mesh preserving random fragment colors/scale.
- Stadium: 25 ceiling lamps in a single instanced mesh; 24 metal inlay ticks in one instanced mesh. Positions and light emissive appearance retained, decorative count retained.
- Expose `window.__ASDC_PERF_METRICS` with rolling 180-frame p50/p95, approximate FPS, draw calls, triangles, textures, geometries, programs and VFX counters once per second.

## Actual Z890 Chrome smoke QA
Environment: Z890 browser in an **isolated headless Chrome context running SwiftShader (software GPU)**. This is NOT an NVIDIA / hardware FPS measurement. We loaded the existing public scene but used Playwright route overrides to inject only branch-candidate JS modules (main site remains unchanged).

| Check | Baseline (public main) | R207 candidate | Result |
|---|---:|---:|---|
| Idle draw calls | 945 | 923 | -22 (-2.3%) |
| Idle geometry memory count | 916 | 894 | -22 |
| Draw calls after a Q05 spell event | 1012 | 939 | -73 (-7.2%) |
| Q05 magic active mesh/line counts in arsenal peak | 17 | 3 | -14 |
| All 16 actors verified | Yes | Yes | Pass |
| Browser JavaScript errors / HTTP failures | 0 / 0 | 0 / 0 | Pass |
| Candidate Q05 event dispatch accepted | Yes | Yes | Pass |
| Candidate swarm pool active on Q05 | n/a | 1 | Pass |
| Node JS syntax across modified scene modules | n/a | Pass | Pass |
| R207 dedicated pool unit tests | n/a | 2/2 | Pass |

Baseline event and candidate event measurements are single snapshots, not statistically matched performance profiles; numbers vary slightly by animation phase. The static scene still uses ~923 draws and expensive high-poly/skinned source models. Software renderer reports only ~2–3 FPS, **not representative** of device GPUs and not evidence of achieving target frame rates.

## Outstanding release gates
1. Browser screenshots or video of each new spell signature, inspect actual silhouettes (not merely test event counters). Confirm all effects are anchored to their correct actor/target, no over-bright flashes or occluded reactions.
2. Benchmark desktop hardware GPU and mobile hardware under equal combat event sequences: FPS p50/p95, frame-time spikes, GPU time, draw calls, memory, first load and WebGL shader compilation stalls. No claims of speedup until equivalent real-GPU measurements.
3. Optimize static scene (still nearly half the baseline draw calls), animation/VRM mesh material split (another ~436 visible draws across four roots), transparent overdraw, and first-load model decoding with objective measurements.
4. Verify accessibility and camera, card rules and original asset appearance; maintain main branch fallback. Do not deploy this PR automatically.

## Repro approach
Run public `/r45-duel/scene/?qa=1&preview=1` in an isolated browser context and intercept candidate versions of `scene.mjs`, `stadium.mjs`, `stadium-polish.mjs`, `magic-arsenal.mjs`, `spell-impact.mjs`, `elemental-vfx.mjs`, `spell-contact-fx.mjs` and `r207-cinematic-swarm-vfx.mjs`. After `window.__r45SceneQA.ready`, record draws, `window.__ASDC_PERF_METRICS`; trigger actual Q05 visual event using `window.postMessage({type:'ASDC_R81_SPELL_RESULT',card:'Q05',side:'player',serial:101,damage:2,directDamage:2},location.origin)`, then read `window.__r45SceneQA.magicArsenal` and draw calls while active.
