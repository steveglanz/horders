# Art for the together-or-apart moves (batch step 9, 11 Dec 2026)

Roadmap "Next batch" step 9. The stack ring and the spread mark of `TOGETHER` (sim/world.ts, all 12 bosses: the six
launch bosses, both Cousins and the four raid bosses) get pixel art in the clay glaze rules, on the floor layer like the
Fury art (#1078), so the 3D view carries it with no new draw call and renderer.ts is untouched.

**Stack ring (gold, "stand here")**
- A gold band stamped round the ring (ink on both edges, eight bright notches), lit from the upper left.
- Eight gold chevrons walk in from outside to the rim, pointing at the middle; faster and white-tipped in the last second.
  They run outside the ring because the 3D view's own gold fill washes out art inside it.
- One gem per living hero in a row just past the far rim: an empty ash socket, a gold gem for each hero standing in the
  ring, and all of them lit with a white glint once enough stand in it (`TOGETHER.stack.need`, the sim's own rule). The
  disc fills gold one slice per hero inside.

**Spread mark (red, "get away")**
- An ember band the size of the burst (`TOGETHER.spread.r`) round every marked hero, with twelve clock ticks that go
  out one by one, clockwise from twelve o'clock, as the burst nears; white-hot in the last second. Ticks stay
  ember red-orange, never gold (gold means stand here). The old pink arc round the feet is gone; the red fill stays.

Pieces: `client/propart.ts` (`paTgRim`, `paTgChev`, `paTgPip`, `paTgClock`, `paTgTick`), drawn by
`GameScene.togetherArt()`. `PLAYER_RADIUS` is now exported from sim/world.ts so the gems count heroes the way the sim does.

**Draws** (3D, 430x932, `hd2d.stats().calls` on the same frame, before = main 178bfbf):

| Fight | Before | After |
|---|---|---|
| Dowager Bellows ring, solo | 69 | 69 |
| Banked Queen marks, solo | 64 | 64 |
| Dowager Bellows ring, 4 heroes | 71 | 71 |
| Banked Queen marks, 4 heroes | 68 | 68 |
| Aunt Ebb ring, 4 heroes | 68 | 68 |

**Shots** at iPhone 15 Pro Max size (430x932, DSF 2): `ring-hessa-party-before-after.jpg`,
`mark-nhevra-party-before-after.jpg`, `mark-nhevra-before-after.jpg`, and the after frames alone.

Remake them: `npm run build && node docs/art/together-moves/shots.cjs <outDir> [tag]`. Env: `VW`/`VH` (default
430x932), `PARTY=1` (4 heroes), `BOSSES=wrackline:hessa:13:ring,coldmarrow:nhevra:10:mark`. Swiftshader is slow at
this size: each fight takes about a minute.

**Seen, not fixed here:** in the solo Bellows shot (at 98% health) one of her red cones lies over her Heavy Draught ring, so red and
gold are up on the same spot. #1086 keeps rings off live red marks when the ring is placed, not marks that come after.
