# Solo bosses glazed (11 Dec 2026)

Art direction "fired clay, one hand" (teams/visuals.md item 9, step d), after the raid bosses (#1042). The five solo
dungeon bosses and the Iron Uncle go through the same tools as the places' foes and the raid bosses:
`tools/kit/kitbosses.py` `bset()` -> `glazefx.part_glaze` (shared ramps in `tools/kit/glaze.py`, lit-edge sheen,
ember cracks on Court clay, 1 px ink outline) and `foe_full` (the pack's full frame set). Output `client/hd2d/kitbosses.ts`;
no renderer or boss-file change (each boss file still lays its kit set over the drawn frames with `kitAll`).

| Boss | Ramps (body first) | Frames | Size |
|---|---|---|---|
| The Kiln Mother | clay k0.8 + 2 ember cracks; horn flames, eyes, lava spots ember; cleaver ash | walk 8, idle 4, wind 6, blow 5, hit 4 | native (unchanged) |
| Dowager Bellows | verdigris robe; limbs clay; eye ember; sickle and steam wake ash | walk 8, idle 4, wind 4, blow 5, hit 3 | was x1.55, now native x2 (`up`) |
| The Glass Heir | lens violet k1.6; trim gold; eyes white-hot ember | walk 8, idle 4, wind 3, blow 4, hit 3 | native (unchanged) |
| The Banked Queen | frost ice, steel shade, ash leathers, coal clay (no cracks) | walk 8, idle 4, wind 6, blow 6, hit 4 | was x0.98 box-scaled, now native |
| Aunt Ebb | clay k1.4 + 1 ember crack; wings slate with amber glow | walk 8, idle 4, wind 3, blow 5, hit 4 | was x1.5, now native x2 (`up`) |
| The Iron Uncle | clay + 2 ember cracks; axe, bands, wraps iron k1.5; breeches steel; hair ash | walk 8, idle 4, wind 6 (of 12), blow 3, no hit in pack | native (unchanged) |

Decisions: one pixel grid means no fractional scale, so Bellows and Ebb are doubled (as the Colossus, Glut and Fork) and
the Queen goes to the pack's size; Ebb is now ~25% taller than before. Wind-ups longer than 6 frames are thinned to 6
(the renderer plays them by wind-up progress; halves the Uncle's data). The Queen's reds went to clay, not ember (ember
read as foe-signal red). The Uncle's axe went from iron k1.05 to k1.5 so it still reads on the dark Hammerdeep floor.
Raid boss sets are byte-identical.

Draws, 4 heroes at 320x568, walk/wind/blow, before -> after: Kiln Mother 72/72/70 -> 72/72/70, Bellows 73/70/73 ->
73/70/71, Glass Heir 68/67/69 same, Banked Queen 67/65/71 same, Aunt Ebb 63/65/70 -> 63/64/69, Iron Uncle 69/72/68 same.
Max 72 of 96. hd2d.js gzip 640 -> 738 KB.

Pictures: `before-after.jpg` (per boss: before walk, after walk, before wind, after wind; zoomed crops of the shots),
`contact-sheet.png` (every frame). Shots: `npm run build && BOSS=<id> PARTY=1 VW=320 VH=568 DSF=1 node docs/art/kit-bosses/shots.cjs dist <out> after`
(ids kilnMother, maelra, lensmother, nhevra, hessa, ondrel). The Banked Queen reads orange in game before and after: that
is the heroes' Hearthcoal light on her (Coldmarrow light), not the sprite.
