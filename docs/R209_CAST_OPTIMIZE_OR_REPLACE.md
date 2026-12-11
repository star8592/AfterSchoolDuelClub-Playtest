# R209 — Character asset optimize-or-replace policy
User decision 2026-12-11: all characters/models with stiff acting and large files must be considered for thorough optimization or replacement. This supersedes any assumption that a historically selected model must remain the final asset.

## Scope and evaluation
All 14 playable summon identities, both permanent hosts, all unique spectator models and their clones. Preserve card IDs, rules, voice role and personality; original mesh identity is not a permanent artistic requirement. A replacement receives an independently documented source/license and approved new identity contract; old model is kept only as rollback, not used to block a better substitute.

- Measure actual selected production asset, wire bytes, decoded geometry/texture bytes, primitives, material and skin cost, and active instances. Do not equate file size with GPU frame cost. Use matched desktop/mobile scenes, actual legal card/attack/hit sequences, and actual hardware measurements where available.
- Visually review idle, entrance, attack, hit, retreat, victory, and defeat. Compare feet, shoulders, forward hand motion, silhouettes, expressions/voice and timing; reject T-pose, reversed limbs, broken textures, sliding or whole-body rigid sway posing as acting. Numeric joint movement alone cannot prove expressive acting.
- High priority triage (engineering target, not user-set threshold): >5 MiB wire size, >60 primitives, obvious bad acting, or unusually heavy repeated clones. Large plus stiff: replace-first evaluation, not endless repair. Large plus good acting: optimize texture, geometry and render cost. Small plus stiff: fix using native clips or replace if cheap. Small plus expressive: preserve.
- Pilot two candidates per unsuitable role where practical; prefer proven animation-ready stylized characters with compatible commercial-use terms over high-detail static meshes. Use native bone clips and source-quality textures, not generic block figures. Retarget only when anatomy and rig match. Do not sacrifice comic character or visual quality merely to hit size targets.
- Provisional targets: typical visible model 1–3 MiB, larger exceptions justified by acting quality and measured cost; aim for <30–50 draws per actor, with 30+ FPS on representative mobile hardware and 60 FPS desktop as goals, not current measured results. Measure texture resolution by screen coverage and preserve faces. Include CPU/GPU, initial download and action latency.
- No new low-quality replacement to production until matched visual/action tests and gameplay checks pass. Keep automatic rollback, stable card semantics, source attribution, no automatic closeup obstruction, and audio/response coverage.

## Initial triage from actual R208 resource audit
T01 Owl: 11.21 MiB/129 primitives. R209 reduced normal-map variant 6.93 MiB; native wing angle and tip displacement match, 129 source meshes retained. Further evaluate batched static subparts by actual moving pivot and material; do not combine independently animated wings/tail/eyes. Optimize-first while acting is proven.
G02 Snow: 7.08 MiB/22 primitives; T03 Rain: 5.12 MiB/23. Texture and acting assessment before selecting keep/replace.
E03 Ellie: 3.75 MiB/64 primitives; G03 Jay: 2.84 MiB/40; G04 Victoria: 4.05 MiB/34; T04 Rex: 3.38 MiB/38; E04 Phil: 1.55 MiB/29. These use complex source variants; do not infer motion quality from rig counts. Jay specifically needs forward hand direction verified before retaining.
M02 cafeteria cook: 1.76 MiB/13 primitives; M01 teacher: 0.15 MiB/10 primitives. Cook is user-approved reference for expressive acting, not blanket proof of every pose; teacher needs T-pose check.
E02 paper: 0.81 MiB/17; T02 menu: 1.13 MiB/43. Evaluate actual paper/prop-specific motion, not human skeleton criteria.
E01/G01 VRM and hosts: R207 index batching and R208 metadata optimization already deployed; assess natural acting independently. The eight spectators reuse existing summon asset sources; include repeated-instance cost and reaction quality.

No character is declared replaced by this policy alone. The R209 production release remains separate from future cast replacement pilots.
