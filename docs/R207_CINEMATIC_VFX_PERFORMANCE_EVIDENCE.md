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
| Idle draw calls (earlier vs later candidate) | 945* | 923 | -22 (-2.3%) |
| Idle geometry count (earlier vs later candidate) | 916* | 894 | -22 |
| Draw calls after a Q05 spell event | 1012 | 939 | -73 (-7.2%) |
| Q05 magic active mesh/line counts in arsenal peak | 17 | 3 | -14 |
| All 16 actors verified | Yes | Yes | Pass |
| Browser JavaScript errors / HTTP failures | 0 / 0 | 0 / 0 | Pass |
| Candidate Q05 event dispatch accepted | Yes | Yes | Pass |
| Candidate swarm pool active on Q05 | n/a | 1 | Pass |
| Node JS syntax across modified scene modules | n/a | Pass | Pass |
| R207 dedicated pool unit tests | n/a | 2/2 | Pass |

*945/916 were from the earlier VFX-only candidate, not public main. These are incremental stadium changes. Baseline event and candidate event measurements are single snapshots, not statistically matched performance profiles; numbers vary slightly by animation phase. The static scene still uses ~923 draws and expensive high-poly/skinned source models. Software renderer reports only ~2–3 FPS, **not representative** of device GPUs and not evidence of achieving target frame rates.

## Outstanding release gates
1. Browser screenshots or video of each new spell signature, inspect actual silhouettes (not merely test event counters). Confirm all effects are anchored to their correct actor/target, no over-bright flashes or occluded reactions.
2. Benchmark desktop hardware GPU and mobile hardware under equal combat event sequences: FPS p50/p95, frame-time spikes, GPU time, draw calls, memory, first load and WebGL shader compilation stalls. No claims of speedup until equivalent real-GPU measurements.
3. Optimize static scene (still nearly half the baseline draw calls), animation/VRM mesh material split (another ~436 visible draws across four roots), transparent overdraw, and first-load model decoding with objective measurements.
4. Verify accessibility and camera, card rules and original asset appearance; maintain main branch fallback. Do not deploy this PR automatically.

## Repro approach
Run public `/r45-duel/scene/?qa=1&preview=1` in an isolated browser context and intercept candidate versions of `scene.mjs`, `stadium.mjs`, `stadium-polish.mjs`, `magic-arsenal.mjs`, `spell-impact.mjs`, `elemental-vfx.mjs`, `spell-contact-fx.mjs` and `r207-cinematic-swarm-vfx.mjs`. After `window.__r45SceneQA.ready`, record draws, `window.__ASDC_PERF_METRICS`; trigger actual Q05 visual event using `window.postMessage({type:'ASDC_R81_SPELL_RESULT',card:'Q05',side:'player',serial:101,damage:2,directDamage:2},location.origin)`, then read `window.__r45SceneQA.magicArsenal` and draw calls while active.

## Subsequent R207 iterations, same-scene comparison and asset candidate
- Equal 1280x720 idle scene (no preview demo), 18 RAF samples: public baseline median 734 draws; candidate 692. Q05 medians 837 vs 731. Software frame medians did not improve reliably; no hardware acceleration claim.
- Four persistent VFX lights now broker through a single real point light. Adaptive render budget uses 100/90/80% scale with action lock and hysteresis; QA disables adaptation by default. Existing 6/6 unit tests passed, plus tenth-motif pool coverage (7/7).
- Added five more signature modes (chili/fire, tidal/breaker, steam/crystals, tornado/debris, volcano/ballistic fragments). Owner selection derives from motif mapping, not hard-coded card list. All ten modes share the same fixed-budget pool. No claim of final artwork quality.
- Actual 16-model resource entries: 73,494,694 encoded bytes on wire. Largest single asset T01 owl 11,755,466 bytes; 10,931,698 bytes of decoded embedded images. Host male contains 131 mesh primitives and 25 images; G02 has 22 primitives and 5 images.
- `scripts/r207_texture_candidate.py` generated a separate owl candidate: 7,263,910 gzip bytes (38.21% reduction), SHA-256 64395cd2a3d167b3b770155bdccf70d0478ab128bb3be9239b32ec5d2dd70f55. Only bird_vane_shared_normal_v3 and 902_owl_normal reduced 2048 to 1024; other physical bufferViews and meshopt compressed spans preserved. Original SHA-256 7d44b6736a81fe30cfc01f663a8aa2d1179248130e9d549ad82f89f78deeea8d. This is a lossy-resolution candidate, not lossless pixel-equivalent. It is local only, not committed or published. Route override loading verified all 16 models; load UI reported 71,078,206 bytes vs prior 75,569,762 (same UI metric). Owl in-motion visual comparison remains required.
- First new elemental browser run loaded 16/16 and K04, then test fixture supplied an incorrect T05 effect (stew rather than canonical heal); corrected fixture rerun required. No gameplay rule changes to accept invalid test events.

## Exact-index hair batching pilot
- Latest elemental browser rerun completed with five accepted signature casts, five releases, zero active slots remaining, zero console errors, zero failed resource requests, QA exit 0. Owl candidate loaded 16/16 through route override.
- Live host hair audit: female 106+2 primitives across two compatible materials; male 114 primitives across one material. All per-bucket vertex BufferAttribute objects, skin weights/indices, bone arrays/inverse matrices and bind transforms matched. Only alpha-tested, depth-writing, nontransparent, morph-free hair sibling meshes participate. No face or body geometry, mesh names outside hair, original source rig, skin weights or vertex attributes modified.
- New opt-in `?r207Hair=on` performs index concatenation only, after clone identity and facial setup. Female 108 -> 2 (37,152 indices retained), male 114 -> 1 (27,588 indices retained), 219 fewer draws. Same browser 1280x720, identical idle/Q05 synthetic event, 18 samples per state: off 692 idle / 731 spell median draws, on 473 / 512. Off idle p50 287.6ms, on 295.4ms; spell p50 289.6ms vs 254.2ms. Software renderer only; idle timing does not establish acceleration. Zero browser errors and resource failures in both runs. Wide-camera screenshot inspection found no obvious missing hair; facial closeups and full animation visual comparison remain required. Candidate stays opt-in.
- R207 test suite 9/9 passing (including exact-index fixture and rejection of incompatible/transparent geometry).
- Male host texture pilot produced a local VRM normal map candidate. Uncompressed file remains 7,918,884 bytes (padding deliberately retained). Local gzip 7,469,030 -> 6,271,254 bytes (-16.0%); not an actual published wire measurement. Source unchanged, no production deployment. Candidate requires visual and live loading test.
