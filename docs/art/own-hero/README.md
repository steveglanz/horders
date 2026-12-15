# Your own mark in a party (batch 6 step 4, 15 Dec 2026)

Batch 5's phone panel: in a four-hero boss fight at 320-430 px the kid could not tell which figure, or which red ring,
was theirs. Every hero stood on the same green ring and only allies had name plates.

Now, only in a party (2+ heroes), your hero alone carries:
- **A green arrowhead bobbing over its head** (3D: one sprite in `client/hd2d/renderer.ts`, `YOU_MARK`; 2D fallback:
  drawn on `overFx` in `client/GameScene.ts`). Green is the ally signal (style.ts `MASTER.signal[3]`, "you and your
  allies"); the arrowhead is a shape nobody else has. Dark edge so it holds on pale floors.
- **A double-width feet ring**: your ring is drawn a second time just outside the first, in the same instanced mesh
  (no extra draw).
- **A green rim on a red mark that targets you**: the TOGETHER spread marks (Hot Mark, Split Flame, Hot Blanks, Spat
  Coals, ...) and the Glarewell Brand. Red stays the danger; the green rim only says "this one is yours". Drawn on
  its own graphics at depth 2.06, over the other heroes' mark rims and under 2.3, so the floor bridge carries it into 3D.

Solo play is unchanged.

Draw calls, four heroes vs Cousin Fork (the Ashvents t7), before -> after:

| | walk | Split Flame marks |
|---|---|---|
| 320x568 | 67 -> 68 | 63 -> 64 |
| 390x844 | 68 -> 69 | 64 -> 65 |

Shots: `before-after-<size>-walk.jpg` and `before-after-<size>-mark.jpg` (before left, after right). Your hero is the
Slagbinder. Remake: `npm run build && VW=320 VH=568 node docs/art/own-hero/shots.cjs dist <outDir> after`.
