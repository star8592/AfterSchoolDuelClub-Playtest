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

## Verification

`tests/r234-spell-contact-pool.test.mjs` verifies that a repeated identical spell
signature creates no additional geometry or material after its first cast, that
world-space anchoring is restored, that the pool remains bounded, and that all
resources are disposed at final teardown.

The existing R207 cinematic swarm VFX tests remain part of the regression set.

## Not claimed yet

This source-level test proves allocation reuse for repeated identical signatures;
it does not yet prove a specific FPS gain on real browsers or devices. R234 still
requires browser traces and desktop / mid-range Android / iPhone validation before
any production promotion.
