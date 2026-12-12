# Censer and Sherds in clay (12 Dec 2026)

The last two Kiln foes that still wore generic-fantasy shapes (art direction "fired clay, one hand", teams/visuals.md
items 13/15/21): the Censer was LuizMelo's Flying Eye and the Sherds were the MCF 2 Bat. Both are now free CC0 sprites
in the Kiln clay glaze, with the 1 px ink outline and the packs' own frames at their own pixel size (no scaling).

- **Censer** (`acolyte`, `CENSER_POT_KIT`): graphscriptdev's **Halloween Pumpkin**
  (https://graphscriptdev.itch.io/halloween-pumpkin-free, CC0 1.0 per the page's licence link, checked 12 Dec 2026).
  A ribbed round clay pot whose carved eyes and mouth glow ember from the fire inside (the censer's holes); the stem's
  curl is cut, only a dark knob stays on the lid. 16 frames: idle/walk = Idle 01 + Idle 02 (5, it stands and sways),
  wind 1 + strike 2 (the Attack gape lands on frame 3 of 4) + the two one-frame wind/atk poses, hit 2 (the white flash frame dropped; the renderer flashes hits). ~30x36 px.
- **Sherds** (`ashling`, `SHERD_CRAB_KIT`): Camacebra Games' **Crab Enemy** (https://camacebra.itch.io/crab-pixel-art,
  CC0 1.0 on the page; the zip's readme says "Public license", credit not required). A small clay shard on legs with
  one ember crack and ember eyes. 13 frames: walk 4, idle 4 (of 5), wind 1 + strike 2 + the wind/atk poses, no hit frames in the pack. ~20x18 px: a swarm, so small.
- Both packs are fire-coloured (orange pumpkin, red crab), which the plain clay glaze would turn all ember, the danger
  colour. `unfire()` in tools/kit/kitshapes.py first greys the body by lightness, then paints only the chosen pixels
  ember (the carvings; the crab's eye whites).
- Built by `tools/kit/kitshapes.py` into `client/hd2d/kitshapes.ts`; `client/hd2d/foes48.ts` now loads them. The Crock
  and Urn Warden sets in that file rebuilt byte-for-byte identical. The unused URN_KIT, CROCK_KIT, CENSER_KIT and
  SHERD_KIT are gone from `client/hd2d/kitkiln.ts` and `tools/kit/kitkiln.py`; hd2d.js 5.50 -> 5.46 MB.

Draws unchanged (iPhone 15 Pro Max 430x932 unless noted):
- boss room, 2 Censers + 4 Sherds round the hero: 66 / 66
- Kiln map room 1, 8 Kiln foes: 70 / 70
- 4 heroes + 8 foes at 320x568: 78 / 78

Honest read: the Censer still looks like a carved pumpkin turned to clay (a jack-o'-lantern pot); the Sherds read as
little clay crabs and are smaller on screen than the bats were. Steve can judge on the live build.

Shots (left before, right after, 2x): `before-after.jpg` and `before-after-zoom.jpg` (boss room, `shots.cjs FOES=1`),
`before-after-map.jpg` (map room 1 with the kiln-glaze foe pack), `contact-sheet.png` (every frame, 3x, Censer row then
Sherds row). Re-make: `npm run build && FOES=1 node docs/art/kiln-censer-sherds/shots.cjs dist <out> <tag>`.
Rebuild the kit: packs as listed at the top of tools/kit/kitshapes.py (download with `node tools/kit/itch.cjs <url> <packs>/<slug>`,
unzip into `<packs>/<slug>/x`), then `python3 -I tools/kit/kitshapes.py <packs> client/hd2d/kitshapes.ts sheet.png`.
