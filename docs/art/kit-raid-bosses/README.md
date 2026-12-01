# Raid and group bosses on free sprites (01 Dec 2026)

Same pipeline as `docs/art/kit-bosses` (solo bosses): `tools/kit/kitbosses.py` -> `client/hd2d/kitbosses.ts`, laid over
each boss's drawn set by key with `kitAll`, no glow rim (`KIT_NO_RIM`). Credits and licences: `docs/art/credits.md`.

| Boss | Key(s) | Sprite | Recolour / edit | Wind / blow |
|---|---|---|---|---|
| The Colossus (Smeltery) | `colossusRaid`, `colossusMelt` | Admurin, Bosses - Gollux, x2 | maroon rock -> clay, joints scorched; Meltdown: seams molten; furnace hatch painted on his back so "hit its back" still reads | both fists overhead / the slam with its dust arc |
| The Furnace Regent (Flue) | `regentRaid`, `regentAbdicate` | Gadgames, Skeleton King, native | crimson -> oxblood, bones -> ash; Abdication: crown goes out | arm coming up / The King's Decree (arm out, spark) |
| Uncle Glut (Strongroom) | `vorhulm` | Admurin, Bosses - Frogger, x2 | hide -> dark clay, belly -> vault iron, tongue -> ember, no gold | reared back / tongue at full reach (Chomp) |
| Cousin Fork (Ashvents) | `ysmeret` | CraftPix Free RPG Monsters, Medusa, x2 | hair -> flame, body -> charred clay | coiled back / the lunge |

Doubled sets are stored at the pack's own size and doubled when decoded (`KitSet.up` in `client/hd2d/kit.ts`), so the
file holds a quarter of the pixels.

Kept drawn: Grandmother Slag, Cousin Stamp and the Craw (nothing free at boss size fits; see credits.md, Known gaps).

Draws (430x932, `shots.cjs`, 4 heroes; walk / wind / blow), before -> after: Colossus 73/73/72 -> 72/72/71, Regent
80/82/80 -> 79/81/79, Uncle Glut 69/69/69 -> 68/68/68, Cousin Fork 68/68/71 -> 67/67/70 (solo 61/61/64 -> 60/60/63).
Every boss is one draw lower (no outline mesh). Budget 96.

Shots: `npm run build && BOSS=colossus node docs/art/kit-raid-bosses/shots.cjs dist out after` (BOSS colossus, regent,
vorhulm, ysmeret). `*-before-after.jpg`: top row before, bottom row after, walk / wind / blow. `frames.jpg`: every boss
set's frames 0-3, wind, atk.
