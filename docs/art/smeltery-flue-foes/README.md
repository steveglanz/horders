# The Smeltery's and the Flue's foes, drawn in code (15 Dec 2026)

teams/visuals.md item 25 (dress the tinted foes, one place per PR): the Smeltery and the Flue. Until now each wore the
Kiln/Foundry foe it fights as, re-glazed blue grey or soot violet (client/reglaze.ts). In 3D they now have their own
shapes, drawn by `tools/kit/raidsdrawn.py` -> `client/hd2d/raidsdrawn.ts` on the kit's terms (tools/kit/ashventsdrawn.py's
helpers: glaze palette, top-left light with a little dither, glaze sheen, 1 px ink outline, facing right, full frame
sets). Their place's colours are drawn in, so REGLAZE gives them `mix: 0` (no second tint in 3D). The 2D flat view
still re-glazes the old sheets.

**Smeltery** (fired clay and cooled blue-grey iron, ember only for hot metal and eyes):
- **Billet** (`billet`, fights as the Kettle): an iron billet still half in its clay mould, strapped, on four clay legs;
  its square-cut head has the hot core for a mouth. Charge: rears back steaming, then runs head down.
- **Tap Pot** (`tapPot`, as the Spout): a clay crucible on three feet, melt in its mouth, a long pouring lip, an iron
  band with a tap plug. Lob: leans back, then tips forward and throws a gob of melt.
- **Platehand** (`platehand`, as the Crock): a squat clay smith-golem with an iron collar and two great iron plates
  for hands. Ground Pound: plates up over its head, then flat on the floor in sparks.
- **Flywheel** (`flywheel`, as the Wall Crack): a spoked iron flywheel on a clay housing, one eye in its hub; its idle
  and walk frames turn it, the wind-up spins it to a blur with the rim glowing, the strike flings swarf.
- **Swarf** (`swarf`, as the Sherds): a curl of blued iron shaving with two eyes, springing along.

**Flue** (soot-black clay, the Court's officials in soot violet with brass):
- **Soot Brush** (`sootBrush`, as the Hound): a chimney sweep's brush run wild, a bristling soot body, a clay ferrule
  head, its handle for a tail. Lunge: bristles up, then throws itself forward in a soot cloud.
- **Crier** (`crier`, as the Glass Warden): the Regent's town crier, a bell-shaped violet robe with a brass hem, a
  three-cornered hat, a scroll and a brass handbell. Mirror Ward: lifts the bell and rings, rings of sound round it.
- **Beadle** (`beadle`, as the Crock): the Regent's enforcer in a violet greatcoat, a smoking chimney hat and an
  iron-headed staff. Ground Pound: staff overhead in both hands, then down in sparks.
- **Damper** (`damper` / `damperB`, as the Twin Jug): the flue's damper plate split down its spindle, each soot-iron
  half on two clay legs with the held-back fire glowing along the split; A keeps the crank, B the spindle.

Why drawn and not free sprites (searched 15 Dec 2026): btwicode's Animated Stone Golem (free, edits OK) is a 360 px
vector cartoon, off the pixel grid; LuizMelo's Medieval King Pack 2 (CC0) is a sword-swinging human, the generic
fantasy the art direction moved away from; pixeline-k's porcupine is 32 px, walk only, "All rights reserved" on the
page; solaarnoble's Free Mimic Monsters are one frame each; xzany's Stone Golem is paid. Earlier rejects for the
Ashvents and the Pressworks (docs/art/ashvents-clay/README.md) apply too. No third-party art, so credits are unchanged.

Draws (map room 1, tier 15, the whole roster spawned round the party; main vs this branch):
- Smeltery solo 430x932: 56 / 55; 4 heroes 320x568: 65 / 64
- Flue solo: 57 / 57; 4 heroes: 65 / 65

Shots: `smeltery-before-after.jpg`, `flue-before-after.jpg` (left main, right this branch), `key-frames.png` (walk,
idle, wind, strike, hit, 4x), `contact-sheet.png` (every frame, 3x). Re-make: `npm run build && DUNGEON=smeltery TIER=15
node docs/art/smeltery-flue-foes/shots.cjs dist <out> <tag>` (env PARTY=1, VW/VH). Rebuild the art:
`python3 -I tools/kit/raidsdrawn.py client/hd2d/raidsdrawn.ts <sheet.png> [<key-frames.png>]` (no packs needed).

Note: Steve turned down code-drawn sprites on 01 Dec and 11 Dec. If he dislikes these, the undo is in client/reglaze.ts:
drop `pix` and `mix` from the ten entries, back to the re-glazed Kiln/Foundry bodies.
