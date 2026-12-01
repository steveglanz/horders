# Art credits

Third-party art in the game. Every entry must be free for commercial use; check the licence on the pack's page and in its
zip before adding it, and list it here in the same PR.

## Character sprites (CC0 and free-for-commercial-use)

Pixel-art heroes and foes, recoloured to our class colours and the Kiln's clay by `tools/kit/kitsprites.py` (output:
`client/hd2d/kitsprites.ts`). None of these licences requires credit; we credit anyway because the artists ask kindly.
The two non-CC0 packs allow commercial use and edits but forbid reselling or redistributing the art files themselves,
which shipping them inside the game does not do.

| Artist | Pack | Page | Licence (checked 01 Dec 2026) | Used for |
|---|---|---|---|---|
| LuizMelo | Martial Hero 2 | https://luizmelo.itch.io/martial-hero-2 | CC0, License.txt in zip | Cutwick |
| LuizMelo | Evil Wizard | https://luizmelo.itch.io/evil-wizard | CC0, License.txt in zip | Emberwright |
| LuizMelo | Wizard Pack | https://luizmelo.itch.io/wizard-pack | CC0, stated on the page | Lumen |
| LuizMelo | Monsters Creatures Fantasy | https://luizmelo.itch.io/monsters-creatures-fantasy | CC0, stated on the page | Urn Warden (Skeleton), Crock (Mushroom), Censer (Flying Eye) |
| LuizMelo | Monsters Creatures Fantasy 2 | https://luizmelo.itch.io/monsters-creatures-fantasy-2 | CC0, stated on the page | Sherds (Bat) |
| LuizMelo | Fire Worm | https://luizmelo.itch.io/fire-worm | CC0, License.txt in zip | Spout |
| Free Game Assets (CraftPix) | Free Fantasy Knight (Knight_1, 128 px sheets) | https://free-game-assets.itch.io/free-fantasy-knight | CraftPix freebie licence, https://craftpix.net/file-licenses/ section 2 (link in the zip's License.txt): personal and commercial projects, may modify, sell games with it; no resale or redistribution of the art files; credit not required | Bulwark (shield, sword) |
| Peter Zhang | Pixel Musketeer | https://peterzhang.itch.io/pixel-musketeer | Page text: "This is free to use ... whether personal or commercial" | Slagbinder (long gun with a fire blast) |
| Atari Boy | Skull Wolf | https://atari-boy.itch.io/skull-wolf-pixel-art | CC0 1.0 (page licence field; commercial use and edits allowed) | Hound |

## Rebuilding the sprites

1. Download each pack: `node tools/kit/itch.cjs <luizmelo slug or itch.io url> <packs>/<slug>` (it clicks the free
   download the way a browser does), then unzip each into `<packs>/<slug>/x`. The non-LuizMelo folders are
   `skull-wolf`, `free-fantasy-knight` and `pixel-musketeer` (pass the full itch.io url for those).
2. `python3 -I tools/kit/kitsprites.py <packs> client/hd2d/kitsprites.ts sheet.png`.

## Known gaps

- The Bulwark should carry a hammer; no free, commercially usable knight with a hammer and shield at this size was found
  (searched itch.io and OpenGameArt, 01 Dec 2026), so it keeps the pack's sword.
- The Pixel Musketeer pack has no hit or death frames: the first shot frame stands in for hit, and `lying()` in the
  generator turns the idle frame onto its back for the down frame.
