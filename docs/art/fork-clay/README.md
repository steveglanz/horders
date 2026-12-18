# Cousin Fork back in her own clay (batch 15 step 6)

**The call (design, Steve may veto): draw her as clay, don't keep the snake-woman.** polish.md P2 says everything the
Court made is fired clay. Cousin Fork is a Court cousin (world.md: "a forked flame who argues with herself"), but from
01 Dec the 3D view showed CraftPix's free Medusa over her (`FORK_KIT`, tools/kit/kitbosses.py): a grey woman with red
snake hair on a serpent's tail. Batch 14 step 6 and the scorecard both flagged her as a stock figure. Nothing about
the Medusa fits her two-voices brief, so there was no reason to write for keeping her.

**The fix needed no new drawing.** client/hd2d/fork48.ts already drew her as world.md describes (30 Nov, HD-2D push):
a slim cousin of charred clay whose neck forks into two flames with two small clay faces that argue (the far one
white-gold, the near one deep red), a glowing seam down her body where she splits, a fumarole skirt with vents, and a
long iron toasting fork stolen from Wick (Bellow Slam). The kit was laid over those frames by key. This step takes the
kit off (the `kitAll` line), so the drawn frames show. She keeps the no-glow-rim rule the kit had (`KIT_NO_RIM`): with
a rim she showed pale pink on the Ashvents' green floor.

- Frames: walk 0-3, `wind` (fork hauled overhead, both flames tall), `atk` (fork slammed down, embers off the tines).
  Hit and idle frames come from client/hd2d/framefill.ts (batch 14 fix 6c), as for every drawn set: `frames.png`.
- Size: 104 px tall standing (the kit was 124), inside docs/art/hd2d-direction.md's "bosses at 96-128 px" and on the
  heroes' texel like the other drawn bosses. Not doubled: 2x would put her at 208 px, past every other drawn boss.
- Draws unchanged: 69 with 4 heroes in her room at 390x844, before and after.
- `FORK_KIT` stays in kitbosses.ts unused (that file is rebuilt only with the packs); esbuild drops it, so no Medusa
  frame string is in dist/hd2d.js. docs/art/credits.md says the pack no longer draws anything.

Shots (390x844, 3D, tier 8, 4 heroes; main left, this change right): `before-after-ashvents-boss.jpg`, and
`before-after-zoom.jpg` cropped round her.

Re-make: `npm run build`, then
`PARTY=1 DUNGEON=ashvents BOSS=ysmeret TIER=8 FOCUS=1 NOHUD=1 VW=390 VH=844 DSF=2 NAME=ashvents-boss node docs/art/place-polish/shots.cjs dist <out> x`;
frame sheet `ZOOM=3 node tools/foeframes.cjs <out>.png ysmeret`.
