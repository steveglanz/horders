# The Kiln room, round 4 (01 Dec 2026)

Steve on the round 4 mockup: "Better!" (a WoW and Octopath mix, built on round 2). This puts that look into the real Kiln
map. Mockups, research and Steve's notes: `/mnt/project-files/horders/visuals/octopath-compare/README.md` (rounds 2 and 4).

What changed, in the Kiln only (other places keep today's look until their rooms get the same pass):
- **Pixel world**: flagstone floors and brick walls drawn on the heroes' texel (0.024 units a pixel), crisp (nearest),
  walls sampled in world space so every instanced box keeps one texel size (`client/hd2d/kilnroom.ts`).
- **A working pottery**: drying racks of pots and one firing mouth (live fire, smoke curling out) on each room's back
  ledge; iron sconces with flickering flames and dim light pools; clay bins and kiln wood at the side walls; two glowing
  floor cracks per room; a breathing light shaft with dust; slow smoke shadows drifting over the floor. The old theme
  props are gone from the Kiln.
- **Chunky WoW timber**: thick posts with iron bands at every third wall joint, thick stone caps with overhang.
- **Cover as part of the room**: the brick cubes are squat 3D beehive kilns built from the wall bricks on a dark
  footing, sooted at the floor. Real geometry, no outline, no glow (round 3's flat kilns read as "interactive").
  Same footprint and collision.
- **Lower camera**: 40 degrees down in the Kiln (was 55), map and boss room.
- **Light**: on the map, a strong warm key and a cool shade with a darker fill, and a soft vignette. The boss room keeps
  today's light: there the map's light read darker and cooler (round 3's look, which Steve turned down).
- **WoW grade**: saturation x1.22 and lifted mids in the last post pass (Kiln only).
- Round 4's thinner green and red marks are not in this PR: rings and outlines are the same in every place, so that
  change is its own PR for all places.

## Draws (bar 96 at 320x568)

Every new piece is batched for the whole map (one lit sprite batch plus its shadow, one glow batch, smoke, dust, smoke
shadow, posts plus shadow, bands), so the cost is fixed however many rooms are on screen. The mockup drew them per room
and hit 111 in portrait.

4 heroes and 8 Kiln foes, 320x568 (`PARTY=1 FOES=1`):

| Spot | Before | After |
|---|---|---|
| Map room 0, near north wall / mid room | 68 / 68 | 75 / 75 |
| Map room 1 | 72 / 73 | 79 / 78 |
| Map room 2 | 78 / 74 | 82 / 79 |
| Map room 3 | 73 / 73 | 78 / 78 |
| Boss room | 83 | 83 |

430x932 (iPhone 15 Pro Max): map room 2 with party and foes 74 to 79; boss room 83 to 83; room 1 solo with foes 64 to 71.

## Shots
- `map-room1-before-after.jpg`: map room 1, solo Slagbinder, 8 Kiln foes (430x932).
- `map-room1-closeup.jpg`: the same, after, cropped at full size: the free CC0 sprites (PR #1015) on the new floor.
- `map-room2-party-before-after.jpg`: room 2 with 4 heroes and foes.
- `boss-room-party-before-after.jpg`: the Kiln Mother's room (lower camera and grade; its own light kept).

Re-make: `npm run build`, copy `dist` aside for each build, then
`MAP=1 DY=200 FOES=1 node docs/art/kiln-round4/shots.cjs <dist> <out> <tag>` (env in the script's header).
