# Ember cracks in the Kiln floor (batch 6 fix step 7c, 15 Dec 2026)

The place panel (playtesters/reports/2026-12-15-places/SUMMARY.md) named the Kiln only 3 of 4 on both shots: it read
as "brown brick with orange glow", like the Crucible, the Ashvents, the Flue and the Smeltery. The world bible's line for
the Kiln is "orange through cracks", but its floor had only two small glow sprites per room, too small to see in a fight.

Now the floor itself has ember light coming through cracks in the flagstones (`client/hd2d/kilncracks.ts`):

- one tiling crack texture (560 texels on the sprite grid, 13.4 units, a period that doesn't line up with the
  flagstones), sampled by world position in the floor shader of the map rooms, corridors and the boss room's disc;
- a darker stone lip beside each crack, an amber core (#ffc860) and orange edge (#ff8a2c), a faint dithered halo;
- near-straight runs with sharp jags and a few forks (a first try wandered and read as lightning);
- amber and orange only, never the danger red; thin lines, not pools, so they don't read as the rolled lava that hurts;
- static: the room's one quiet motion stays the light shaft.

The two old glow-crack sprites per map room (and their light pools) are gone: the floor carries the cracks now.
The 2D fallback is unchanged.

## Draws

No new draw call (it's in the floor's shader). Measured with `run.sh` (place-names framing):

| Scene | Before | After |
|---|---|---|
| Map room 1, 1 hero, 390x844 | 71 | 71 |
| Boss room, 1 hero, 390x844 | 70 | 70 |
| Map room 1, 4 heroes, 320x568 | 76 | 76 |
| Boss room, 4 heroes, 320x568 | 66 | 66 |

## Shots

`trash-before-after.jpg` and `boss-before-after.jpg`: before left, after right (390x844, HUD hidden, as the panel saw them).
Remake: `docs/art/kiln-cracks/run.sh <before-dist> <after-dist> <outDir>`.

Tuning lives in `EMBER_CRACKS` (crack count, length, colours, strengths, lip darkness).

Done when (roadmap 7c): the Kiln is named 4 of 4 on both shots when the panel re-runs.
