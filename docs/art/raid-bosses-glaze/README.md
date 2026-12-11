# Raid bosses glazed (11 Dec 2026, art direction "fired clay, one hand", item 9 (c))

The four free-sprite raid and group bosses go through the same glaze pass as the places' foes (PR #1039):
shared ramps (`tools/kit/glaze.py`), a 1 px ink outline, ember cracks on Court clay bodies, and the packs'
full frame sets (walk, idle, wind-up, blow + follow-through, hit) via `tools/kit/glazefx.py` `foe_full`.

| Boss | Pack | Frames before -> after | Ramps |
| --- | --- | --- | --- |
| The Colossus (+ Meltdown) | Admurin, Bosses - Gollux | 6 -> 28 | clay body + ember cracks, ash joints and slam dust; Meltdown seams ember; furnace hatch (ink frame, ember) painted after the glaze |
| The Furnace Regent (+ Abdicating) | Gadgames, Skeleton King | 6 -> 20 | rust robe (oxblood), ash bones and shoulders, gold crown, ember fire; Abdicating crown goes ash. No standing idle in the pack (its idle sits on a throne), so he stands on walk frame 0; hit = the Headache |
| Uncle Glut | Admurin, Bosses - Frogger | 6 -> 25 | dark clay hide + cracks, iron belly, ember tongue and eye; no gold (the Banked Coals' soak colour) |
| Cousin Fork | CraftPix, Medusa | 6 -> 17 | ember hair, ash face, dark clay coil |

Sizes unchanged: Colossus, Glut and Fork stay doubled at decode (`KitSet.up`), the Regent at the pack's size.
Solo kit bosses in the same file (Kiln Mother, Bellows, Glass Heir, Banked Queen, Ebb, Iron Uncle) are byte-identical.

Draws (`hd2d.stats().calls`, 4 heroes, before = after on every shot): 320x568 Colossus 70/70/69, Regent 77/80/77,
Glut 66/66/67, Fork 66/66/69; 430x932 Regent 79/81/79. Budget 96.

Pictures: `<boss>-before-after.jpg` (top before, bottom after; walk, wind-up, blow) from
`BOSS=<colossus|regent|vorhulm|ysmeret> PARTY=1 node docs/art/kit-raid-bosses/shots.cjs <dist> <out> <tag>`;
`contact-sheet.png` = every frame of every boss set (from the generator's third argument).

Rebuild: download packs with `tools/kit/itch.cjs` (slugs in docs/art/credits.md), unzip each into `<packs>/<slug>/x`, then
`python3 -I tools/kit/kitbosses.py <packs> client/hd2d/kitbosses.ts sheet.png`.
