# The Crucible's and the Strongroom's foes in their own clay shapes (15 Dec 2026)

teams/visuals.md item 25. The two raids' ten foes (batch 5 step 2) wore the body of the Kiln or Foundry foe they fight
as, re-glazed rose copper (Crucible) or ember gold (Strongroom) in client/reglaze.ts. This PR gives five of them a shape
of their own, from free sprites with edit-allowed licences and no generative AI, in the same clay glaze, ink outline and
full frame sets as the Kiln's (tools/kit/kitraids.py -> client/hd2d/kitraids.ts). The 3D view still glazes them in their
raid's colour (REGLAZE `pix`), so each raid stays one set.

- **Dross** (`dross`, was the Kiln Hound): PhantomCooper's large slime (https://phantomcooper.itch.io/free-slime;
  "can be modified freely and used commercially"). The scum off molten copper, crawling; its spike burst is the lunge.
  14 frames: walk 4, idle 2, wind 1 + burst 3, hit 1. About 22x18 px of body: smaller than the Hound it replaces.
- **Drips** (`drip`, was the Kiln Sherds crab): the same pack's tiny slime, the hot drips a Spill Pan sheds. 14 frames,
  about 14x12 px of body.
- **Coal Scuttle** (`coalScuttle`, was the Urn Warden golem): IvoryRed's treasure-coffer mimic
  (https://ivoryred.itch.io/rpg-miniatures-the-mimic, CC BY 4.0: credit added to the in-game Credits). An iron-banded
  coal box with a black coal tentacle and a blade; the tentacle lash (lands on frame 6 of 10) is the Scuttle Slam.
  20 frames. Smaller than the golem.
- **Tithe Pot A and B** (`tithePot`/`tithePotB`, were the Foundry's Twin Jugs): IvoryRed's barrel mimic, a squat hooped
  pot on two legs with arms and a toothed lip; both arms come down on the blow. A and B are the same body with their own
  cracks. 20 frames each.

The red slime colourway turned ember (the danger colour) under the clay glaze, so the blue one is used.

Draws (map room 1, tier 15, the roster spawned round the hero, 320x568), main / this branch:
- Crucible solo 58 / 58, 4 heroes 66 / 66
- Strongroom solo 58 / 58, 4 heroes 65 / 64

Not done: Skim Pot, Stirrer, Spill Pan (Crucible) and Tally Jar, Strong Jar (Strongroom) keep their tinted Kiln/Foundry
bodies: no free sprite with an edit-allowed licence read as those vessels. Drawing them in code is the fallback (as the
Ashvents' part 2, PR #1233) if Steve accepts code-drawn sprites there. The 2D flat view still re-glazes the old sheets.
Looked at and not used: Toy Master's chest mimic (edits allowed, but a second chest next to the coffer), elesrech's CC0
monsters (rats, goblins: no vessel shapes), isengreem / harusha vases (static props, paid or edits unstated), makinggamesinc
cauldron (paid).

Shots: `before-after-crucible.jpg`, `before-after-hoard.jpg` (left main, right this branch; top solo, bottom 4 heroes),
`contact-sheet.png` (every frame, 4x: Dross, Drips, Coal Scuttle, Tithe Pot A, B). Re-make:
`npm run build && DUNGEON=crucible TIER=15 VW=320 VH=568 node docs/art/raids-clay/shots.cjs dist <out> <tag>` (DUNGEON=hoard
for the Strongroom, PARTY=1 for 4 heroes). Rebuild the kit: see the top of tools/kit/kitraids.py.
