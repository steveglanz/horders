# Bosses as free sprites (01 Dec 2026)

The five solo dungeon bosses and the Iron Uncle (Hammerdeep) swap their drawn pixel sets for free sprites, recoloured to
each place. Built by `tools/kit/kitbosses.py` into `client/hd2d/kitbosses.ts`; each boss file lays them over its drawn
frames with `kitAll` (same keys: walk 0-3, `wind`, `atk`). Licences and credits: `docs/art/credits.md`.

| Boss | Sprite | Size (figure, texels) |
|---|---|---|
| The Kiln Mother | chierit, Boss: Demon Slime (cleaver) | native, ~105 tall (drawn set 79; the demon is thin, so it reads about as big) |
| Dowager Bellows | Clembod, Bringer of Death (sickle, grey wake as steam) | x1.55, 83 (was 82) |
| The Glass Heir | LuizMelo, Evil Wizard 2 (shadow spell) | native |
| The Banked Queen | chierit, Boss: Frost Guardian (long punch) | x0.98, 89 (was 90) |
| Aunt Ebb | chierit, FREE Cthulu (tentacle pull) | x1.5, 95 (was 99) |
| The Iron Uncle | chierit, Boss: Minotaur (axe) | native, 88 (was 99) |

Free-sprite bosses draw without the glow edge (as the kit foes since #1015), so each boss room is 1 draw lower:
4 heroes at 430x932, walk/wind/blow: Kiln 75/77/78 -> 74/76/77, Foundry 73 -> 72, Glarewell 68/70/70 -> 67/69/69,
Coldmarrow 67/68/74 -> 66/67/72, Wrackline 65/68/70 -> 64/67/68, Hammerdeep 72/74/72 -> 71/73/71.

Shots: `npm run build && BOSS=nhevra PARTY=1 node docs/art/kit-bosses/shots.cjs dist <out> after` (the party stands on
the boss in these frames; the tool places them 75 units south and the bots walk in).
