# Art credits

Third-party art in the game. Every entry must be free for commercial use; check the licence on the pack's page and in its
zip before adding it, and list it here in the same PR.

## Character sprites (CC0)

Pixel-art heroes and foes, recoloured to our class colours and the Kiln's clay by `tools/kit/kitsprites.py` (output:
`client/hd2d/kitsprites.ts`). CC0 means no credit is required; we credit anyway because both artists ask kindly.

| Artist | Pack | Page | Licence (checked 01 Dec 2026) | Used for |
|---|---|---|---|---|
| LuizMelo | Hero Knight | https://luizmelo.itch.io/hero-knight | CC0, License.txt in zip | Bulwark |
| LuizMelo | Martial Hero 2 | https://luizmelo.itch.io/martial-hero-2 | CC0, License.txt in zip | Cutwick |
| LuizMelo | Evil Wizard | https://luizmelo.itch.io/evil-wizard | CC0, License.txt in zip | Emberwright |
| LuizMelo | Wizard Pack | https://luizmelo.itch.io/wizard-pack | CC0, stated on the page | Lumen |
| LuizMelo | Huntress 2 | https://luizmelo.itch.io/huntress-2 | CC0, License.txt in zip | Slagbinder (stand-in until a gunner) |
| LuizMelo | Monsters Creatures Fantasy | https://luizmelo.itch.io/monsters-creatures-fantasy | CC0, stated on the page | Urn Warden (Skeleton), Crock (Mushroom), Censer (Flying Eye) |
| LuizMelo | Monsters Creatures Fantasy 2 | https://luizmelo.itch.io/monsters-creatures-fantasy-2 | CC0, stated on the page | Sherds (Bat) |
| LuizMelo | Fire Worm | https://luizmelo.itch.io/fire-worm | CC0, License.txt in zip | Spout |
| Atari Boy | Skull Wolf | https://atari-boy.itch.io/skull-wolf-pixel-art | CC0 1.0 (page licence field; commercial use and edits allowed) | Hound |

## Rebuilding the sprites

1. Download each pack: `node tools/kit/itch.cjs <luizmelo slug or itch.io url> <packs>/<slug>` (it clicks the free
   download the way a browser does), then unzip each into `<packs>/<slug>/x`.
2. `python3 -I tools/kit/kitsprites.py <packs> client/hd2d/kitsprites.ts sheet.png`.
