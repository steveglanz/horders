# A floor of its own for each place (batch 18 step 4, the looks half)

The 23 Dec audit found every place paved with the Kiln's flagstones in other colours. Each place now lays its floor its own way, in its map rooms, corridors and boss room. The Kiln keeps the flagstones.

| Place | Floor | | Place | Floor |
|---|---|---|---|---|
| Foundry | long poured slabs, grated drains | | Pressworks | square tiles, some stamped with a cog or bars |
| Glarewell | eight-sided tiles, dark corner squares | | Crucible | herringbone brick under skins of slag |
| Coldmarrow | broken frozen slabs, rime in the joints | | Strongroom | framed squares, a stud at each crossing |
| Wrackline | weathered jetty planks | | Smeltery | cast-iron tread plate, bolted rims |
| Hammerdeep | iron plates laid cornerwise, bolted | | Flue | small worn setts |
| Ashvents | six-sided basalt columns | | | |

- Code: `client/hd2d/floors.ts` (which piece each texel belongs to, plus stamps and bolts; one shared shading), picked by `PLACE_LOOK[place].pattern` in `kilnroom.ts`. Colours are the places' own ramps, as before.
- Cost: the same one texture on the same floor, so no draw is added (39 to 74 with four heroes, bar 96).
- Unchanged: the Crucible's and Smeltery's boss rooms (they had their own floors), the Wrackline's water, room shapes (a second PR).
- Calls: Wrackline planks are a step darker than the old flags so the rafts stand out; the Coldmarrow's rime is held back so Thin Ice still reads (`tools/openwater5zzzzn.cjs` passes); no crosses or arrows are stamped, they'd read as signs.
- Check: `npm run build && node tools/floors18s4.cjs <out>`; `tests/floors.test.ts` keeps the patterns apart with no colour.

Pictures: `before-after-1.jpg` to `-3.jpg`, and `no-colour.jpg`.
