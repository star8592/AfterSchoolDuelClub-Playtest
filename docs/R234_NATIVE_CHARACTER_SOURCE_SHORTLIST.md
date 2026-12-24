# R234 — Native character and performance source shortlist

Date: 2026-12-25
Status: research shortlist only; no third-party character is approved or integrated by this document.

## Non-negotiable acceptance rule

A character is a candidate only when the downloaded asset itself contains:

1. The complete rendered character (head, body, hair, clothing, shoes and props) with intact PBR/material/texture references.
2. A real skin bound to the rendered meshes, including fingers and usable hand/wrist chains.
3. Native authored full-body animation clips in the delivered GLB/FBX, not runtime-generated substitute tracks.
4. Useful acting coverage: idle/personality, walk/turn, cast/throw/attack, hit/recoil, celebrate/lose, and return-to-idle.
5. A clean 360-degree visual inspection: no grey/unlit materials, missing body surfaces, holes, mesh intersections, T-pose default, wrist inversion or hand penetration.
6. Commercial-use terms verified for the exact model and motion files, with required attribution recorded.

No production promotion based on bone count alone, a rig-only GLB, a generated JavaScript track, a static turntable or one good screenshot. M02 Cafeteria Aunt and the Techartist mage are current positive controls because their source GLBs contain native clips.

## Shortlist

### A. Marrow — strongest ready-made character + motion-library candidate

- Source: https://marrowrig.com/characters/
- Character library states 41 rigged characters and 1,249 animations; each download can contain mesh, textures, skeleton, weights and selected animation takes at 30 fps.
- Useful subsets: fully clothed fantasy characters (ranger, hooded ranger, villager, farmer, scout, miller, elf, female elf, elf ranger) and stylized mage/knight/rogue archetypes.
- Site states game/commercial use is permitted; models may not be redistributed or sold as standalone assets. Re-check current terms for the exact downloaded model and motion set.
- Risk: its stylized subgroup is explicitly toy-like and short/big-headed; do not assume it matches the film-quality look of the current cast. The people group is base bodies in underwear, not finished clothed characters. Only the fully clothed fantasy subset is worth an initial visual audition.
- Decision: shortlist for actual GLB download and visual/runtime test; not yet accepted.

### B. Ara 3D Gen — promising complete human characters and motion capture

- Source: https://ara3dgen.com/characters/ and https://ara3dgen.com/
- Public site describes 78 ready-made rigged/animated characters, 261 animations, face expressions/blink/lip-sync blend shapes, clothing, hair, accessories, and GLB/FBX export.
- Character data is described as CC0/MakeHuman-derived; motion-capture source is attributed to CMU Graphics Lab. Verify exact data/motion terms before packaging any asset.
- Strength: full character customization and many native motion choices; potentially useful for school staff, students and fantasy casters.
- Risk: character page is client-rendered and static page extraction does not expose the actual 78-character catalogue or asset metadata. No specific character has yet been downloaded or visually approved.
- Decision: shortlist for direct browser inspection/export; do not treat marketing counts as proof of quality.

### C. Vinish.dev — animation reference source, not a final character source

- Source: https://vinish.dev/free-3d-models/character-animations
- Two 65-bone Mixamo-compatible mannequin GLBs, each with 36 embedded clips; CC BY 4.0, attribution required.
- Useful clip coverage includes idle, walk/run, look around, wave, clap, cheer, thinking, shrug, fight idle, punch, kick, block, hit reaction, death, pick-up, throw and dance.
- Limitation: the delivered characters are segmented mannequins, not finished clothed, expressive school/fantasy characters.
- Decision: use only as a possible animation/retargeting reference or test rig, never as the final art replacement.

### D. Blender Studio Sprite Fright — retain as source character art, but do not confuse rig with performance

- Character library: https://studio.blender.org/characters/
- Phil rig page: https://studio.blender.org/characters/phil/v1/
- The source character assets are attractive and well-developed, but the Phil rig listing describes a full character rig plus a small facial pose library, not a ready-made full-body action pack.
- Our current exported R131/R132 GLBs for Ellie, Phil, Snow, Jay, Victoria, Rain and Rex contain weighted skins but zero native animation clips. Their `R119_Skeletal_*` actions in the isolated Art Lab are JavaScript-generated track sequences, not original Blender-authored clips.
- Decision: keep as rig-only studies until original action sources can be located and exported intact. No production promotion.

### E. Rejected for final cast quality

- Blocky CC0 8-character pack: https://www.fab.com/listings/1c26d58b-38e5-495b-a3cb-103e1339e840 — native clips and clean license, but deliberately low-poly/blocky; fails current visual direction.
- Plain mannequin GLBs: useful for validating motion, not acceptable final cast art.
- Static CC0 model libraries without native clips: not relevant to this requirement unless the exact asset already ships complete authored animation.

## Next execution slice

1. Download one fully clothed Marrow candidate (female elf or ranger) and one Ara candidate with a school-appropriate silhouette; do not download whole libraries yet.
2. Inspect their GLB internals before opening Blender: skins, joint hierarchy, vertex weights, native clip names, rotation/translation tracks, texture/image references, material factors, file size and source orientation.
3. Open each in the local Three.js/Blender inspection scene and play the native clips at full body scale, front/side/back. Check hands, wrists, feet, clothing and face under the same lighting as the duel arena.
4. Reject quickly if either is toy-like, grey, under-textured, stiff, poorly proportioned or missing the necessary native acting clips.
5. Only after a candidate passes, adapt the card-to-action mapping. Do not rewrite the model or synthesize replacement movement as a shortcut.

Production remains on the current safe R97 selection until an actual replacement passes this gate and receives visual sign-off.
