# Foundry foes as pixel art (HD-2D step 4c, part 1)

30 Nov 2026. `client/hd2d/foes48.ts` now also draws the Drowned Foundry's three most common foes on the 48 px heroes'
texel (FOE_PX), the same pipeline as the Kiln's (docs/art/kiln-foes48): ball/post/pipe volumes from art.ts, a new
`poly()` (filled polygon on the pixel grid, no smoothing) for the glass facets, and finalize()'s outline. The file stays
`// style: palette-only`: Court clay from MASTER.clay, the Foundry's rust glaze and verdigris fittings from
ACCENTS.foundry, the glass from slate/blued steel/verdigris/frost accents plus bone, and steam from soot and ash grey.

| Foe (texture key) | Packs it is in | Size | Frames |
|---|---|---|---|
| Kettle (`ashbuck`) | 4 of 5 openers + Platter and its Kettles | 44x34 | walk 0-3 (gallop, lid rattling on a slit of fire), wind (Charge: crouched, spout lowered level like a horn, steam jetting), atk (the run: stretched out, jaw open, steam trailing) |
| Twin Jug (`emberTwin`) | twinsKettle, twinsGlass | 32x31 | hop 0-3 (fire mane flickers), wind (mane flares), atk (lunge, jaw open) |
| Twin Jug B (`emberTwinB`) | the second jug of each pair | 32x31 | as above, verdigris glaze and a cold verdigris-to-bone flame (its Rekindle is blue; it never uses the Interrupt blue) |
| Glass Warden (`glassWarden`) | glassKettle, glassBallast, twinsGlass (and group dungeons) | 48x42 | stomp 0-3, wind (Mirror Ward cast: mirror shield raised before its face, core flares), atk (shield driven forward, glass chips) |

World sizes match the old sheets (see the before/after crops). Draw calls are unchanged: 79 (twinsKettle) and 76
(glassKettle) at 430x932, before = after; 86 with 4 heroes at 320x568 (twinsKettle), before = after.

## Part 2 (30 Nov): Sluice Crawler, Ballast, Platter

| Foe (texture key) | Packs it is in | Size | Frames |
|---|---|---|---|
| Sluice Crawler (`sluiceCrawler`) | crawlerCharge, ashwall, tidepair (and group dungeons) | 42x30 | scuttle 0-3 (claw bobs, tank water sloshes), wind (claw raised wide open, tank glowing cold, valve venting: the ring is coming), atk (claw slammed down shut in a spray) |
| Ballast (`ballast`) | ballast, glassBallast | 44x44 | stomp 0-3 (visor flickers), wind (both fists heaved overhead), atk (fists slammed into the floor, silt thrown up) |
| Platter (`ashwall`) | ashwall, platterKettles | 44x38 | waddle 0-3, wind (Shield Bash: hunched back behind the platter, fist drawn in, eyes flare), atk (lunge, jaw open) |

Materials: the Crawler is brass plate (hearth brass, soot creases, biscuit catch-light) with a cold foundry-water tank
(the cold ramp, never the Interrupt blue); the Ballast is a waterlogged clay jar bound in stolen iron (MASTER.iron), rust
glaze, verdigris at the foot, a diving helm with a burning visor; the Platter keeps its rust-glazed clay hump, spare
plates and verdigris wrist band. The 3D view still draws the Ballast's anchor and the Platter's platter, so the sheets
are bodies only. New helper `disc()` (a tilted shaded ellipse, the plates).

Draw calls before = after: ashwall 78 (430x932) and 86 (4 heroes, 320x568); ballast 90 (430x932) and 98 (4 heroes,
320x568). The ballast pack with 4 heroes is over the 96 bar on main already (the 3D anchor and the Kettle); this change
adds nothing.

- `frames-part2.jpg`: `FLOOR=#4a5550 ZOOM=6 node tools/foeframes.cjs out.png sluiceCrawler,ballast,ashwall`
- `ashwall-before-after.jpg`, `ballast-before-after.jpg`: top row before, bottom after, same moments
  (`node docs/art/foundry-foes48/shots.cjs <dist> <out> <tag> ashwall|ballast`).
- `phone-after-part2.jpg`: full 430x932 frame, Platter + Crawler pack.

Every Foundry foe is pixel art now (Maelra, the boss, is still the 2D sheet).

- `frames.jpg`: contact sheet (`FLOOR=#4a5550 ZOOM=6 node tools/foeframes.cjs out.png ashbuck,emberTwin,emberTwinB,glassWarden`;
  FLOOR is new and swaps the warm Kiln floor for the Foundry's green-grey).
- `twins-kettle-before-after.jpg`, `warden-kettle-before-after.jpg`: crops of a real fight, top row before, bottom after,
  the same moments (`node docs/art/foundry-foes48/shots.cjs <dist> <out> <tag> [route]`, Bulwark at Foundry tier 4).
- `phone-after.jpg`: the full 430x932 frame.
