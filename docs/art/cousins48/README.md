# Cousin Fork and Cousin Stamp as pixel art (HD-2D, 30 Nov)

The two group bosses were the last foes still drawn from the old 2D canvas sheets in the 3D view (`textures.ts`
`drawYsmeret` / `drawOskel`). Each now has its own palette-only file, merged into the renderer's `PIX` after
`regentSets()` and into `tools/foeframes.cjs`. Sprites only: sim, 2D fallback art and `oskel3d.ts` (his die and
Rivets) are untouched.

- `client/hd2d/fork48.ts`, Cousin Fork (`ysmeret`, the Ashvents), 116x126: a slim Court cousin of charred clay whose
  neck forks in two, each branch a flame with its own clay face (far one white-gold, near one deep red, turned to snap
  at the other); a glowing seam down her whole body where she splits in stage 2; a fumarole skirt with ash at the hem
  and fire in its vents; an iron toasting fork (Bellow Slam) and a palm of embers (Scatter Embers). Dark body on
  purpose: the Ashvents floor is pale ash. Both flames after the split use the same set.
- `client/hd2d/stamp48.ts`, Cousin Stamp (`oskel`, the Pressworks), 120x116: a squat, square clay clerk, brass
  eyeshade, iron spectacles, pen behind his ear, soot leather apron with a pocket of pens and the Court mark inked on
  it, sleeve garter, ledger under his far arm, two steam stacks on his back, and a great iron hand-stamp whose face
  carries the Court's mark. Pale biscuit clay on purpose: the Pressworks floor is dark olive (the old sheet was olive
  steel on it).

Frames: walk 0-3, `wind` (Fork: fork up, both flames tall and shouting; Stamp: stamp hauled up, mark white-hot, "next"),
`atk` (cast end: Fork slams the fork down, embers off the tines and flung; Stamp slams it down, a burning ring on the
floor).

Draws before = after, 4 heroes, 430x932: Fork 76 / 76 (wind) / 81 (atk); Stamp 79 / 107 (wind, Rivets on the floor) / 79.

- `frames-ysmeret.jpg`, `frames-oskel.jpg`: contact sheets (`ZOOM=4 FLOOR=#a89a92 node tools/foeframes.cjs out.png ysmeret`,
  `FLOOR=#6a6e4c ... oskel`).
- `before-after-ysmeret.jpg`, `before-after-oskel.jpg`: top row main, bottom row this branch: walk, wind, atk.

`shots.cjs <dist> <outDir> <tag>` (env BOSS=ysmeret|oskel, PARTY=1, VW/VH, DSF): made from iron-uncle48's.
