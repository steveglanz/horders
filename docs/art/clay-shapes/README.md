# Better clay shapes: the Crock is a clay jar (11 Dec 2026)

Step 5 of the art direction "fired clay, one hand" (teams/visuals.md item 9; doc https://claude.ai/artifact/6kZ7w9bZuDHMPU7m651miZ):
swap in free sprites whose shape is already pottery.

- **Crock** (`cinderBrute`): was LuizMelo's Mushroom (a mushroom man), now LuizMelo's MCF 2 Mimic, a toothed jar, in plain
  Kiln clay glaze with 3 ember cracks, 1 px ink outline and all 27 frames (walk 6, idle 4, wind 7, strike 5, hit 3;
  attack_2: it rears back, then lunges, the bite lands on frame 9). The Twin Jugs use the same figure with attack_1 in
  rust and verdigris glazes, in the Foundry. Native pixel size, no scaling (42x30 px body, so the Crock is smaller than the
  mushroom was). Licence: CC0, re-checked on https://luizmelo.itch.io/monsters-creatures-fantasy-2 on 11 Dec 2026.
- Built by the new `tools/kit/kitshapes.py` into `client/hd2d/kitshapes.ts` (same clay glaze as kitkiln.py), so the files
  PR #1035 changes (kitkiln.py, kitkiln.ts, renderer.ts) are untouched. The old `CROCK_KIT` in kitkiln.ts is now unused
  (+12 KB in hd2d.js until kitkiln.py drops it after #1035).

**Urn Warden: not swapped.** The free golem the doc named (https://rahmat-bimlek.itch.io/golem; page licence: free and
commercial use, edits allowed, no redistribution or resale, credit optional) is drawn on a 64 px canvas, but the figure
itself is only about 13x12 px. The Urn Warden is an elite (rule 1: elites 48-64 px), so it would need a 4x blow-up, which
breaks the one-pixel-grid rule (mixels). It stays the glazed Skeleton for now.

Draws: 70 / 70 (map room 1, 8 Kiln foes, 430x932), 78 / 77 (4 heroes + 8 foes, 320x568). Shots with
`MAP=1 FOES=1 node docs/art/kiln-glaze/shots.cjs <dist> <out> <tag>`; the Crock is the foe right of the hero.
