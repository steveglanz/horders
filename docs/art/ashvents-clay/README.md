# The Ashvents' foes in their own clay shapes, part 1 (15 Dec 2026)

teams/visuals.md item 25. The Ashvents' six foes (batch 5 step 1) wore the body of the Kiln or Foundry foe they fight as,
re-glazed sulphur (client/reglaze.ts). This PR gives two of them a shape of their own, from free sprites that already
read as fired clay, in the same clay glaze, ink outline and full frame sets as the Kiln's (tools/kit/kitshapes.py).
The 3D view still glazes them sulphur like the rest of the place (REGLAZE `pix`), so the Ashvents stay one set.

- **Clinker** (`clinker`, was the Kiln Hound): aimmaga's **Lava Golem** (https://aimmaga.itch.io/lava-golem; free for
  commercial use, may be modified, no resale). A small slag figure whose molten veins stay ember: a clinker got up and
  running. 23 frames: walk 8, idle 4, wind 2 + strike 6 (a long punch, lands on frame 3 of 8), hit 2. ~40x40 px with the outline.
- **Smoker** (`smoker`, was the Sluice Crawler slime): Segnah's free **Bomb** from the Kamikaze Bomber pack
  (https://segnah.itch.io/kamikaze-bomber-asset-pack; commercial use and edits allowed, no sharing the files; tagged no
  generative AI). A round clay smoke pot on two legs with a burning wick; its eyes ember, its painted grin dropped
  (unfire() in tools/kit/kitashvents.py). 21 frames: walk 8, idle 4, wind 3 + burst 5 (the free version has no attack,
  so they are the idle's wick-spitting frames), no hit frames (the renderer flashes hits).

Draws unchanged (Ashvents map room 1, tier 9, the whole roster spawned round the party):
- solo, 430x932: 73 / 73
- 4 heroes, 320x568: 80 / 80

Not done (next threads): Chimney Pot (still the Fire Worm), Fire Screen (still the Wanderer Magician), Firebox and Split
Pot (still the Crock and Twin Jug jars: pottery already, but the Kiln's and Foundry's shapes). The 2D flat view still
re-glazes the old sheets. Searched 15 Dec and rejected: Pixel Bestiary golems (AI-assisted), Abyss Golem (a club-swinging
brute, no clay read), Lootable Mimic pack (CC0, but cartoon googly eyes and 3 frames; its Safe/Strongbox may suit the
Strongroom), OGA Fire Golem (single frame), Bevouliin rock monsters (vector style), kingkelp cannon and vine turret
(no-derivatives licence), pinogames fire monster (edits not stated). itch.io's browse pages sit behind a Cloudflare check,
so finding packs went through web search and OpenGameArt's search; `tools/kit/itch.cjs` still downloads a known page.

Shots: `before-after.jpg` (solo, left main, right this branch), `before-after-party.jpg` (4 heroes), `contact-sheet.png`
(every frame, 4x: Clinker row, then Smoker). Re-make: `npm run build && DUNGEON=ashvents node docs/art/ashvents-clay/shots.cjs dist <out> <tag>`
(env PARTY=1, VW/VH, TIER, default 9). Rebuild the kit: see the top of tools/kit/kitashvents.py.
