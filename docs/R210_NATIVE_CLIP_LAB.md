# R210 lightweight native animation benchmark

Source: KayKit official CC0 Adventurers 1.0 repository:
https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0
Original license fetched with three assets. Local benchmark files, not production replacements.
76 native clips -> 15 selected clips; binary buffer views copied, skin inverse binds, geometry, materials, textures and selected keyframes preserved; reject extension/sparse cases rather than guessing. Original/candidate bytes: Mage 3,589,240 -> 952,816; Rogue 3,616,284 -> 979,412; Knight 3,659,532 -> 1,022,356.
Standalone browser uses the existing game's Three.js loader, software renderer; 18/18 pose samples passed (idle, cast, punch, hit, cheer, death). 41 bones; 12/12/15 character primitives; 13/13/16 scene draws including floor. This is not game integration or hardware FPS. Visual review rejects these low-poly chibi assets as final campus replacements; technique and clip economy are useful, not their art style.
Additional research: Quaternius Universal Base Characters (teen proportions, average 13k tris, CC0 pack; wardrobe and animation retarget required); Universal Animation Library native clip sources; Poly Pizza casual male/female pages CC0 but binary download blocked by HTTP 403. No automatic license assumption for third-party mirrors.
Priority: find better stylized campus-ready anatomy, native actions and source license; compare Snow/Rain/Jay/Ellie to art benchmark M02. Keep R208 production and R209 owl candidate isolated.
