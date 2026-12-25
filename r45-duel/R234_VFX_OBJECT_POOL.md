# R234 — Target-contact VFX allocation control

## Scope

This slice changes only the visual target-contact layer in `scene/spell-contact-fx.mjs`.
It does not change card rules, damage, target selection, hit timing, camera behavior,
spell silhouettes, sound, or the released R233 baseline.

## Change

- Recycle complete target-contact effect groups after their lifetime instead of
  disposing every mesh geometry and material at the end of each cast.
- Reuse is keyed by elemental signature, card identity/variant, target kind, and
  compact/full presentation so a cached effect cannot silently substitute another
  card's visual identity.
- Restore every pooled object's initial position, rotation, scale, visibility and
  material opacity before reuse; apply the new world-space anchor after restoration.
- Bound the inactive pool to 8 effects. Overflow is explicitly disposed, so memory
  use is capped and no unbounded effect cache accumulates during long matches.
- `reset()` returns active effects to the bounded pool; `dispose()` destroys both
  active and pooled resources.
- Expose pool hits, misses, size and evictions in the existing VFX QA metrics.
- Extend the same bounded reuse policy to the R79 elemental cast layer: preserve each card’s own motif and shader/material identity, reset transforms and opacity on reuse, and cap its inactive pool at 7 groups.
- Pool the primary R111 46-card magic arsenal by exact card/motif identity, including its group geometry/materials while releasing and reacquiring the subordinate swarm, arc and surface tokens. The inactive arsenal pool is capped at 4 groups.

## Verification

`tests/r234-spell-contact-pool.test.mjs` verifies that a repeated identical spell
signature creates no additional geometry or material after its first cast, that
world-space anchoring is restored, that the pool remains bounded, and that all
resources are disposed at final teardown.

`tests/r234-elemental-vfx-pool.test.mjs` uses the project’s real Three.js module to verify same-card resource reuse, player-to-AI anchor restoration, bounded eviction and final disposal.

`tests/r234-magic-arsenal-pool.test.mjs` verifies that the primary 46-card arsenal reuses the exact same card scene after expiry, restores the opposite-side anchor, caps the pool at four card identities and disposes evicted resources.

The existing R207 cinematic swarm VFX tests remain part of the regression set.

## Not claimed yet

These source-level tests prove allocation reuse for repeated identical signatures;
it does not yet prove a specific FPS gain on real browsers or devices. The headless browser probe currently cannot create a WebGL2 context in the Zoria-managed headless Chrome environment, so it did not reach scene readiness. This is an environment limitation, not a passing visual test. R234 still
requires browser traces and desktop / mid-range Android / iPhone validation before
any production promotion.

## Desktop GPU acceptance (2026-12-24)

The browser acceptance run was repeated in a separate off-screen Xwayland Chrome
window with the actual renderer verified as `ANGLE (NVIDIA Corporation, NVIDIA
GeForce RTX 5070 Ti/PCIe/SSE2, OpenGL 4.5.0)`; SwiftShader runs were explicitly
excluded from hardware claims. The final QA script asserts this exact hardware renderer
before accepting either viewport.

- 22/22 checks passed across 1440px desktop and 430px portrait viewports.
- Both views loaded and verified all 16/16 real 3D assets; 0 transport failures,
  0 retries, 0 browser errors.
- First complete frame: 2.41 s desktop / 2.45 s portrait in this warm local run.
- Frame interval: desktop idle/fight p50/p95 6.1 ms; portrait idle p50 6.1 ms /
  p95 6.2 ms and fight p50/p95 6.1 ms.
- At most 553 draw calls desktop / 533 portrait; no extra camera render pass.
- Real K01 spell: exactly one authoritative damage event, one 3D target contact,
  correct element, and actor hurt voice; the contact expired into the pool (pool size 1),
  with no gameplay-rule mutation. Both the R111 46-card arsenal effect and target-contact
  effect expired into their bounded pools (one retained exact-card group each); repeated-signature reuse is separately
  verified by the Three.js-backed unit tests.
- The no-inset wide composition remained intact in both viewports.

Evidence: `qa/evidence/r234-real-gpu/` (`r234-real-gpu-report.json` and
desktop/portrait screenshots). This is a local RTX 5070 Ti desktop result, not a
low-end mobile performance claim. A Samsung SM-S908U1 / Android 16 was detected
on USB, but its ADB transport disconnected while opening Chrome for device QA; no
phone performance result is claimed. Android/iPhone physical-device profiling
remains outstanding.

## Multi-layer burst stress (2026-12-24)

A separate real-WebGL stress harness ran on the RTX 5070 Ti and exercised all
46 spell signatures, all 46 target-contact signatures, and 8 actual unit-summon
portal variants. It ran two opposite-order waves (200 accepted events total),
then a representative one-spell / five-target-contacts / one-summon scenario.

- 15/15 stress checks passed; zero browser/module errors.
- Follow-up adaptive area-contact LOD plus target-shard and 15-element full-form instancing: 17/17 unit tests passed and 22/22 real
  GPU acceptance checks passed on desktop (1440px) and portrait (430px).
  Full duel fight frame interval P95 remained 6.2 ms desktop / 6.2 ms portrait;
  0 transport retries and 0 browser errors.
- All three effect layers returned to zero active effects after expiry; final
  teardown reported zero live Three.js geometries and textures.
- Second-wave cache reuse: R111 magic 4 hits, R121 contact 8 hits, R79 summon
  portal 7 hits. Inactive pool sizes stayed at or below 4 / 8 / 7 respectively;
  overflow was explicitly evicted.
- Synthetic simultaneous 46-spell + 46-contact + 8-summon render after target
  shard and full-detail form instancing: 206 combined draw calls at initial peak;
  after first animation updates, measured peak 73 calls. This is deliberately
  more concurrent than ordinary turn-based play.
- Layer attribution at initial peak: R111 magic 27 calls, R121 contacts 32,
  R79 summon portals 147. Target-contact layer fell from 136 calls to 32.
- Representative gameplay scenario after adaptive area-contact LOD (one spell +
  five compact target contacts + one summon portal): 37 combined draw calls,
  down from 165 with five full-detail contacts (77.6% fewer). Single-target
  contacts retain their full element-specific geometry; spells hitting more than
  two units use the purpose-built compact silhouette per target.
- 210-frame warm run after full-form instancing: frame interval p50 6.1 ms /
  p95 6.1 ms / max 6.2 ms; render CPU p50 0.2 ms / p95 0.8 ms on this RTX
  5070 Ti desktop browser.
- R79 portal/shader pool reuse explicitly resets `uTime`, `uAlpha` and `uOpacity`
  uniforms before reuse, in addition to transforms and visibility.
- All 46/46 spell and contact signatures plus all 8 summon variants were
  accepted; no game-rule mutations occurred.

Evidence: `qa/evidence/r234-burst-stress/r234-burst-stress-report.json` and
`combined-burst.png`. This does not replace physical Android/iPhone testing.


## R234.7 — legacy elemental cast draw batching (2026-12-24)

- Seven per-card crystal meshes now share one `InstancedMesh`, preserving
  per-instance palette colors, individual transforms and rise/fade animation.
- Three independently animated lightning/aurora branches now share one
  `LineSegments` geometry/material and one draw call.
- No spell identity, timing, target, voice, or game-rule behavior changed.
- Regression coverage asserts the seven-shard and three-branch batching shape.
- `node --test tests/*.test.mjs`: 18/18 passed; scene module syntax checks and
  `git diff --check` passed.
- RTX 5070 Ti real-WebGL burst: 15/15 checks passed; 46 spells, 46 contacts,
  and 8 summon variants exercised; no browser errors or rule mutations.
- Stress scene attribution: summon/legacy layer reduced from 147 to 49 draw
  calls; combined extreme-overlap scene reduced from 206 to 108 calls; after
  animation updates the peak remains 73 calls. Representative one-spell,
  five-target, one-summon scenario reduced from 37 to 23 calls.
- Warm 210-frame interval p50/p95: 6.1/6.1 ms; render CPU p50/p95:
  0.2/0.6 ms. Geometry and texture counts returned to zero after teardown.
- Real browser acceptance: 22/22 checks passed on desktop and portrait;
  fight frame interval P95 6.2 ms in both views; 0 asset transport failures,
  0 retries, 0 browser errors.
- Physical Android/iPhone and lower-end device profiling remain outstanding;
  this is not a mobile performance claim and does not authorize release.

## R234.8 — character shadow caster budget (2026-12-24)

- Character meshes no longer all cast shadows unconditionally. Verified
  SkinnedMesh silhouettes always cast; rigid meshes cast only when their
  geometry bounding-sphere radius is at least 0.28 world-model units.
- Small rigid trims/accessories still receive shadows but are excluded from
  the shadow-map caster list. Geometry bounds are computed once during model
  indexing, not in the animation loop. Frustum-culling behavior is unchanged.
- Added fail-closed tests for skinned silhouettes, large rigid body parts,
  small ornaments, non-mesh objects and missing geometry.
- `node --test tests/*.test.mjs`: 21/21 passed; scene syntax and diff checks
  passed.
- RTX 5070 Ti browser acceptance: 22/22 passed on desktop and portrait;
  fight P95 6.2 ms in both layouts; all 16 models loaded with 0 transport
  failures/retries and 0 browser errors.
- Multi-layer burst stress: 15/15 passed; no gameplay rule mutation; memory
  returned to zero geometries/textures after teardown.
- This is a targeted reduction in shadow caster submissions, not a claimed
  measured FPS gain. Physical mobile and visual shadow-quality review remain
  required before release.

## R234.9 — particle fragment workload reduction (2026-12-24)

- Cinematic swarm particles and the 48-particle per-card aura now cap point
  sprites at 24px instead of 32px. At the cap this reduces the square raster
  footprint by 43.75% per particle; it does not reduce particle count or
  remove an elemental motif.
- Radially bounded cinematic motifs discard empty point-sprite corners before
  motif-specific fragment math. Paper-sheet, lamp and lightning motifs retain
  their non-radial silhouettes and are not clipped by that rule.
- Magic aura fragments perform an early radial discard before evaluating the
  soft-glow falloff. All 46 card identities and the 10 cinematic motifs remain.
- `node --test tests/*.test.mjs`: 22/22 passed; scene syntax and diff checks
  passed.
- RTX 5070 Ti burst stress: 15/15 passed; 46 spells, 46 contacts and 8 legacy
  motifs exercised twice; 0 rejected events, 0 rule mutations, and geometry/
  texture counts returned to zero after teardown.
- Real browser acceptance: 22/22 passed desktop and portrait; fight P95
  6.2ms in both views; 16/16 assets loaded, 0 transport failures/retries,
  0 browser errors. Portrait idle sample showed a transient 18.1ms P95 while
  fight remained 6.2ms; this is not evidence of mobile-device performance.
- The 43.75% figure is the mathematical maximum sprite-area reduction at the
  cap, not a measured whole-frame GPU-time improvement. GPU timer-query and
  physical mobile profiling remain outstanding.

## R234.10 — asynchronous GPU timer-query instrumentation (2026-12-24)

- Added WebGL2 `EXT_disjoint_timer_query_webgl2` instrumentation around the
  single full-arena `renderer.render` call. Queries are polled asynchronously;
  the render loop never waits for a result and caps outstanding queries at 6.
- Disjoint samples are discarded; unsupported contexts fail closed. Reports
  p50/p95 GPU render time, completed sample count, pending queries, disjoint,
  dropped and failed counts through `window.__ASDC_PERF_METRICS.gpuTimer`.
- Added fake-WebGL regression tests for asynchronous completion, query bounds,
  disjoint invalidation, cleanup and unsupported contexts.
- `node --test tests/*.test.mjs`: 25/25 passed; scene syntax and diff checks
  passed.
- Real RTX 5070 Ti browser acceptance: 24/24 checks passed. Desktop GPU
  render p50/p95 0.789/0.843 ms (120-sample window, 613 completed queries,
  zero disjoint/dropped/failed); portrait viewport p50/p95 0.545/0.600 ms
  (120-sample window, 633 completed queries, zero disjoint/dropped/failed).
- CPU-visible frame interval fight P95 remained 6.2 ms desktop and 6.2 ms
  portrait. These are RTX desktop observations, not phone performance claims.
- Burst stress: 15/15 passed; all 46 spells, 46 contacts and 8 summon variants
  exercised twice; no rule mutations; teardown returned geometry/texture
  counts to zero.
- GPU timer measures the WebGL renderer command interval, not browser
  compositing, CPU animation, asset decode, or display presentation latency.
  The next slice must profile CPU actor/skeleton updates separately and obtain
  physical Android/iPhone results before any release decision.

## R234.11 — CPU animation section profiler (2026-12-24)

- Added a bounded 240-frame rolling CPU profiler for host/summon reactions,
  duelist host pose/face, board summon presence, mage guest pose and magic
  arsenal animation. It records p50/p95/max/mean wall time and call counts.
- Instrumentation is synchronous and non-blocking; it does not change animation
  rates, pose ownership, skeleton updates, or visual quality.
- Added unit tests for bounded sample windows, exception-safe measurement and
  disabled mode. `node --test tests/*.test.mjs`: 27/27 passed.
- Real RTX 5070 Ti browser acceptance: 26/26 checks passed. Desktop duel host
  pose/face CPU p50/p95 0.2/0.3ms (max 1.9ms); portrait 0.2/0.3ms (max 1.5ms).
  Host/summon reactions p95 0.1ms; board presence p95 below 0.1ms in this
  single-card scenario. GPU p95 0.820ms desktop / 0.800ms portrait.
- Fight frame interval p95 6.1ms desktop / 6.1ms portrait; no browser errors.
- Interpretation: current measured desktop workload does not justify reducing
  animation fidelity or lowering update frequency. The largest observed CPU
  section is host pose/face, but it is still sub-millisecond at P95. The test
  scenario has limited board-unit population, so crowded-board CPU profiling
  remains necessary before changing animation scheduling.
- Next slice: populate a maximum legal board (both sides, five units each),
  profile individual source mixers / bone controllers / life rigs, then only
  optimize measured hot paths. Preserve idle breathing, gaze, gestures,
  attack/recoil choreography and full-rate active combat animation.

## R234.12 — seven-character acting root-cause and source-rig pilot (2026-12-24)

### Root cause established from the actual production GLBs
- All seven default R97 human summon assets (E03/E04/G02/G03/G04/T03/T04)
  have **zero scene mesh nodes bound to a skin**. Their three animation clips
  target only morph `weights`; none contains skeletal rotation/translation
  tracks. The exported skin/joint metadata is detached from rendered meshes.
- Therefore the default R97 characters cannot perform genuine full-body
  skeletal acting. CPU scheduling or VFX optimization cannot repair this.
- Positive control: M02 cafeteria aunt has 13 render-bound skinned mesh nodes,
  10 authored clips and 72 channels per clip covering rotation/translation/
  scale. This matches the user's observation that her performance is much
  more natural and expressive.
- Seven isolated R131/R132/R144 candidate assets do have render-bound skin
  weights. They remain behind the explicit R147 Art Lab opt-in; production
  defaults and public URLs remain on R97.

### Animation changes in the isolated source-rig candidates
- Increased R128 authored idle weight shifts and lower-body micro-movement
  from near-imperceptible values to bounded, asymmetric thigh/knee/foot/toe
  articulation.
- Snow (G02) and Rain (T03) R130 lower-body idle amplitudes were increased;
  their prior measured leg-frame count was zero in the 15-second idle audit.
- Increased G02/T03 R136 source-rig idle arm/upper-body gain (1.28x/1.32x).
- Increased the R135 T04 idle acting envelope while retaining per-character
  motion identity and original source bones.
- Updated module query versions to r234.12 to prevent stale cached motion code.

### Real-device verification
- RTX 5070 Ti WebGL browser, desktop 1440px and portrait 430px: **76/76**
  seven-character acting checks passed.
- All seven original high-poly source candidates loaded; all seven face the
  opponent; all seven have nonzero measured weighted arm-vertex travel and
  nonzero lower-body articulation; shoe contact remains within 0.004.
- Desktop / portrait draw calls: 418 / 401.
- Snow weighted arm travel: 0.289m; lower-body frames: 665.
- Rain weighted arm travel: 0.094m; lower-body frames: 990.
- The previous R146 pilot showed Snow/Rain leg-frame counts of zero and much
  smaller arm travel. This is a measured improvement in the isolated pilot,
  not a claim that production defaults have changed.
- Added asset-contract tests proving R97 morph-only state, real weighted
  pilot candidates, and M02's skeletal positive-control status.

### Release boundary
- R97 remains the production default. No public deployment or production
  asset swap is authorized by this pilot.
- Remaining approval: human visual review of textures/materials, hand
  orientation, full-body silhouette, expressive timing and whether the
  acting is genuinely natural rather than merely moving. The isolated preview
  is `r45-duel/qa/character-acting-demo.html`.

### R234.13 — seven-actor action-cycle verification (2026-12-24)

- Added `browser-r234-seven-actor-action-sequences.mjs` to drive the actual
  source-rig `studyAction` entry point for all seven opt-in high-poly actors.
- Desktop 1440px and portrait 430px each exercised Attack, Hit and Celebrate
  on E03, E04, G02, G03, G04, T03 and T04.
- **254/254 browser assertions passed**, with no JS or HTTP errors.
- Every actor produced its authored source clip (not just a root transform),
  retained opponent-facing orientation and grounded shoe contact, and the
  sequencer returned through Idle after each action. Character-specific idle
  gestures may start again afterwards; those are intentional personality
  events, not a stuck combat clip.
- Captured 42 per-action screenshots (7 actors × 3 actions × 2 viewports) and
  a machine-readable action-cycle report under
  `r45-duel/qa/evidence/r234-character-acting/`.
- The action-cycle test complements the 76/76 seven-actor continuous-idle
  checks. Repository Node tests remain 31/31 passing.
- This remains an engineering/animation-controller acceptance, not a human
  art-direction sign-off. Textures/material fidelity, hand pose aesthetics,
  face readability, and whether the choreography feels convincingly natural
  still require visual review before replacing any R97 production asset.

### R234.14 — Snow's missing head-shell export defect found and repaired (2026-12-24)

#### Exact root cause
- The original Snow source `.blend` contains a 3,719-vertex `GEO-snow-head`
  mesh with four material slots. All four slots were linked at OBJECT level;
  the mesh DATA material array contained only empty entries.
- The R119/R132 GLB export path read the empty DATA slots and silently omitted
  the two main skin material primitives. The exported head shell was only 142
  vertices (106 + 36), instead of the full 3,719-vertex source mesh.
- This was not a skeleton or animation issue. A direct export probe with one
  Principled material restored 4,033 exported head vertices. The root defect
  was the source material-slot linkage and unsupported material graph path.

#### Corrected isolated asset
- Created `G02-Snow-Skinned-R234-MaterialSafe-PILOT.glb` from the original
  Snow `.blend`, without modifying or saving the author file.
- Temporary Principled export materials reuse the original diffuse and
  roughness images; source mesh material slots are copied into DATA linkage.
- Full head shell now exports as 3,997 + 36 = **4,033 weighted vertices**,
  versus 142 in R132 (28.4x as many head vertices). All 13 visible source
  skinned meshes and 293 exported joints remain present.
- Raw GLB 108.2 MB; image-only compaction produced 16.77 MB (84.5% reduction),
  with 855 non-image bufferViews verified byte-identical.
- Added `r234-export-snow-material-safe.py`, restricted to the audited Snow
  source, with an explicit >=3,000 head-vertex export gate.

#### Runtime and visual QA
- The repaired model is selected only by the explicit combination
  `qa=1`, `r147ArtLab=on`, `r146Cast=on`, `r234MaterialSafe=on`.
- Production `UNIT_MODEL_SPECS.G02` remains `G02-Snow-Landing-R97.glb`; no
  public asset switch, deployment or merge has occurred.
- Desktop + portrait QA turntable: **132/132 checks passed** across seven
  actors and two camera angles. Snow's runtime head mesh reports 3,997 and
  36 weighted vertices in both layouts.
- Seven-actor continuous idle retest using the repaired Snow asset: **76/76
  checks passed**; max draw calls remain 418 desktop / 401 portrait.
- The repaired Snow asset also passed the full seven-actor Attack/Hit/Celebrate
  action-cycle retest: **254/254 assertions passed** across desktop and portrait.
  Snow's three actions were observed on the expected source clips and each
  returned to `R119_Skeletal_Idle` (return counters 1, 2, 3 in both layouts).
- The 76/76 continuous idle test and 132/132 camera/anatomy turntable test
  also pass with the repaired asset selected.
- Visual sign-off remains separate: inspect Snow eye/face expression,
  hair/skin transitions, hands and material fidelity in the gallery. The
  restored head shell resolves the obvious floating/incomplete-head defect,
  but does not by itself approve the character for production.
- Local review pages: `r45-duel/qa/character-acting-demo.html` and
  `r45-duel/qa/character-acting-gallery.html`.

### R234.15 — Character art-direction rule and original mage restored

- New hard art-direction gate: **use complete, already-authored characters and
  their native performances first**. Do not turn an obviously stiff or broken
  model into a production character by layering procedural idle sway, hand
  offsets or corrective pose hacks over it. Such work is not an acceptable
  substitute for authored body mechanics.
- Food-court aunt M02 remains the movement-quality reference: coherent full-body
  acting, readable weight shifts and natural hands. Every replacement must meet
  that quality through its source rig and authored clips before consideration.
- Reject any candidate with hand/wrist inversion, mesh intersections, clothing
  holes, missing body surfaces, grey/unlit skin, lost texture maps or broken
  material assignments. These are release blockers, not polish tasks.
- The previously integrated iamtechartist Spell VFX Pack woman is the original
  Techartist mage at `assets/research/mage.glb` (66 bones, 11 native clips,
  including Idle, Running, Walking, Float and Charged Spell Cast). She had been
  hidden behind `r226Mage=1`, which explains why she did not appear in normal
  play. R234 enables her by default after the first arena frame; `r226Mage=off`
  remains the explicit rollback switch. She appears during mapped spell casts,
  using her original mesh, clothing, skeleton and animations. No wardrobe or
  body changes are made in this pass.
- Legal UI retest on T06 confirmed 66 bones/11 clips, visible player-side mage,
  source hand anchor, real target UID U3, and cleanup after the cast. The source
  model and MIT notice are retained. This is a caster actor, not a new gameplay
  card or a rule-engine change.

### R234.16 — Native-performance readiness is a separate release gate

A second GLB-level audit found an important distinction: the seven R131/R132
skinned study exports contain weighted rigs but **zero exported animation
clips**. The `R119_Skeletal_*` sequences observed in the Art Lab are generated
at runtime by JavaScript track builders; they are not native Blender-authored
clips embedded in those seven GLBs. Their successful rig/sequence QA therefore
does not establish the user's required finished-character performance quality.

Consequences:
- Keep all seven candidate actors strictly behind `qa=1`, `r147ArtLab=on`,
  and `r146Cast=on`. They are rig-only research assets, not production-ready
  actors and must not be presented as equivalent to the original M02.
- Do not promote them based on skin weights, bone count, generated action tests,
  or screenshots alone.
- A character is native-performance-ready only when its actual source/export
  contains authored full-body clips (including rotation/translation tracks on
  the expected body rig), with verified textures/materials and no hand/mesh/
  clothing defects. The original Techartist mage and M02 are current positive
  examples of assets with native clips.
- The seven pilots require their original Blender action sources to be located
  and exported intact, or replacement by already-animated complete characters.
  Do not fabricate their performance tracks in JavaScript as a substitute.
- Added a regression test that explicitly distinguishes rig-only study pilots
  from native-animation-ready characters and preserves the public R97 default.

### R234.17 — Priority arena first-frame and staged summon loading (2026-12-25)

- Split the startup gate into a priority visual stage and a gameplay-ready stage.
  The real stadium and four original VRM resources (two board actors plus two
  duelists) are validated first; the arena then paints and starts its render
  loop before the twelve summoned GLBs begin decoding.
- Kept the gameplay gate fail-closed: `ready` and `ASDC_R45_SCENE_READY` are
  not exposed until all 16 real character resources validate, all 12 summon
  prototypes are present, and `createSummonPresence` succeeds. The early render
  loop has a separate `renderLoopActive` flag and does not accept parent game
  messages while the summon stage is incomplete.
- Replaced the full-screen cover after the priority frame with a compact
  truthful progress chip. Transfer byte counts continue during background GLB
  loading; the slow-load retry remains clickable. A late asset failure restores
  the full recovery overlay and stops the early render loop.
- Cold browser smoke on desktop 1440×900 DPR 1: priority first frame 1,797 ms;
  all 16 resources / 12 summon GLBs ready 2,509 ms; 62,927,124 bytes received;
  471 scene draw calls. No JS errors or failed HTTP responses.
- Portrait viewport smoke 430×900 DPR 2: priority first frame 1,624 ms; all
  resources ready 2,324 ms; 62,927,124 bytes received; 454 scene draw calls.
  No JS errors or failed HTTP responses.
- These are desktop Chrome viewport tests (including portrait emulation), not
  physical Android/iPhone or RTX 5070 Ti GPU certification. The Chrome WebGL
  context in this smoke used the host's Intel renderer; dedicated NVIDIA GPU
  acceptance and real mobile-device profiling remain separate gates.
- Added four staged-loading contract tests. Full repository Node suite:
  **37/37 passed**; scene module syntax and `git diff --check` passed.
- No production merge or release. The Draft R234 performance PR remains the
  integration target after independent GPU and physical-device acceptance.
