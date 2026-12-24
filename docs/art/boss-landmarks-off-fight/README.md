# The raid landmarks stand off the fight (batch 17 step 11k, 23 Dec 2026)

A tester's 3D shots showed Grandmother Slag and her red marks inside the Crucible's great pot (28% of the fight on 16 casual
runs at tier 15). The Smeltery's iron legs did the same to the Colossus, less often.

- **Crucible**: the pot (`CRUCIBLE_POT`, client/hd2d/renderer.ts) moved from the ring to the back wall, under the ladle that
  pours into it, a fifth smaller so it fits between the floor's edge and the wall. Its spill of cooled slag stays on the
  ring's floor, without the molten pool (alone on the floor it would read as a danger). The room's back light moved up and
  forward: beside the pot it glared white.
- **Smeltery**: the legs (`BOSS_LEGS_BACK`, landmarks.ts) moved back to stand astride the furnace's mouth. The sand mould and
  the molten river stay where they were.
- **Every boss room**: the see-through window that scenery opens over your hero (seethrough.ts) now also opens over the boss,
  for when it stands right at the wall.

Moved, not folded away like the Flue's chimney (step 5g): the pot hid the floor too, so it would have had to be down for
every red mark near it, most of the fight. The cost: with the fight in the middle of the room the pot is out of the picture,
and the floor and the slag spill carry the place. Not re-run with the place-naming testers.

`<place>-<width>.jpg`: before on top, now below; the boss at the wall, behind the old spot, on its middle, in front.
Check: `npm run build && node tools/bosshidden17s11k.cjs <out>` (about a minute): 121 boss spots in each room at 430 and 320.
Before / now, spots where scenery covers the boss: Crucible 19 / 0, Smeltery 8 / 0; the floor round its feet: 11 / 0 and 3 / 0.
Most draws, four heroes: 80 and 76, unchanged. 

## The Flue (step 11q, 23 Dec 2026)

The chimney (`FLUE_CHIMNEY`, renderer.ts) moved the same way: from the ring to the middle of the back wall, a fifth smaller,
its stack upright (leaning, it would run through the wall). The wall's own middle chimney, which it stands in front of, is
gone, and the Regent's throne moved from behind it to its right. The flat soot and fallen bricks lie on the floor before it.
The stack now has the see-through window (in the map rooms too, where it still folds away), and the room's back light moved
up and forward, off the brick. With the fight in the middle of the room the chimney is mostly out of the picture.

`flue-<width>.jpg`: before on the left, now on the right; the boss at the wall, on the old spot, in front of it.
Before / now, of 121 spots: over the boss 4 / 0, over the floor round its feet 10 / 0. Most draws 85 / 80 (84 / 80 at 320).
