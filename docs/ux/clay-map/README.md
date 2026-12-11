# Halls map in clay glaze (11 Dec 2026)

The last UI piece left in the old soft brown style after the clay menu groups (#1082, #1083, #1088): the Halls map
overlay. Art direction "fired clay, one hand" (teams/visuals.md item 9): one glaze palette, 1 px ink outlines, hard
edges, no blur or glow.

- **Map canvas** (`client/hallsview.ts`, `MAP_GLAZE`): flat ink sheet; seen rooms are glazed clay with an ink outline
  and a lighter lip on the top-left edge; rooms not seen yet are dark ash; corridors are dark clay inside an ink band.
  Packs, the boss door and your party are crisp pixel squares with an ink outline instead of soft dots. Your own mark
  is bigger with a bone-white ring outside the ink. Signal colours are unchanged: red packs and seals, green party,
  gold open door.
- **Arrow and tag** (`client/clay.css`, last section): the arrow's blurred shadow becomes a hard 1 px ink edge plus a
  2 px drop; the Sealed / Walk in tag is a square ink plate with a 2 px signal border and a hard drop.

No draw-call change: the map is a 2D canvas in the HTML HUD, not part of the 3D scene.

## Pictures (iPhone 15 Pro Max, 430x932 CSS px at 2x; left before, right after)

- `before-after-phone-map.jpg`: the phone's opened map mid-delve (two packs cleared, two rooms not seen).
- `before-after-corner-map.jpg`: desktop corner map during a fight with the room sealed (zoomed 2x).
- `after-tags.jpg`: the Sealed and Walk in tags and arrow (forced on for the picture).

Re-make: `npm run build && node docs/ux/clay-map/shots.cjs <outDir>` (VW/VH env for another phone size). About
1 minute. Kiln t3 solo on a Halls map (`halls: true` in the restart opts), autopilot in god mode.
