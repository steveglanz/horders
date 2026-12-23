# Four bosses out of their stock sprites (batch 17 row 11a)

Three testers, unprompted, called the Glass Heir, Dowager Bellows and Aunt Ebb stock creatures in 3D (polish.md P4): free
packs recoloured, a winged demon, a tentacled fish-man and a bat-winged gargoyle. The Iron Uncle was a horned bull-man.

**The call (design, Steve may veto): all four come out, the Iron Uncle too.** world.md makes him a boastful collector in
stolen armour a size too big, and nothing in a minotaur says that.

With the kits off, each boss's own drawn figure shows. What held up and what was redrawn:

| Boss | What you see | Changed here | Standing height, before -> after (texels) |
|---|---|---|---|
| The Glass Heir | porcelain doll in a black gown, great lens and hand mirror | nothing, she held up | 63 -> 88 |
| Dowager Bellows | a clay dowager in a lace cap, riding her own bellows | taller by a pleat, lighter leather (it sank into the floor), new head: the old face was fangs in a dark hood | 112 -> 102 |
| Aunt Ebb | a harbour aunt with a boathook, lantern and net sack, standing in her drain | new head: the scarf read as a mop of orange hair and the grin as a skull | 130 -> 99 |
| The Iron Uncle | a pot-bellied uncle in a pot helm and an anvil breastplate, with a sledge | a soot-black moustache (clay on clay, it vanished) | 90 -> 99 |

The old attack frames also reached further (Aunt Ebb's long arm, Bellows' wide steam); the new ones stay close to the body.
Aunt Ebb loses her wings, so she is narrower and shorter than before; the other drawn bosses are 86 to 113 tall.

- Frames: walk 0-3, `wind`, `atk` drawn; hit and idle come from framefill.ts (`frames.png`). `CHECK=1 node
  tools/foeframes.cjs`: 107 sets, all pass.
- Draws with 4 heroes at 390x844, before and after the same: Glarewell 70, Foundry 75, Wrackline 66, Hammerdeep 65.
- hd2d.js is about 0.68 MB smaller unzipped (6.76 -> 6.08 MB): the four kits are no longer bundled.

Shots at 390x844, 3D: `before-after-zoom.jpg`, `before-after-room.jpg` (4 heroes), `before-after-cast.jpg` (first cast).

Re-make: `npm run build`, then
`PARTY=1 DUNGEON=wrackline BOSS=hessa TIER=13 FOCUS=1 VW=390 VH=844 DSF=2 NAME=ebb node docs/art/stock-bosses/shots.cjs dist <out> x`
(`CAST=1` a cast winding up, `CAST=2` just gone off; glarewell/lensmother t5, foundry/maelra t5, hammerdeep/ondrel t7).
Bellows has no cast bar in that window, so her CAST shots only show her fighting.
