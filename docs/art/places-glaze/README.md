# Glaze pass for the other places' foes (art direction "fired clay, one hand", 11 Dec 2026)

Item 9 (b) in the visuals brief: the Foundry, Glarewell, Coldmarrow, Wrackline and Hammerdeep foes get what the Kiln's
foes got in PR #1031.

What changed
- `tools/kit/glaze.py`: the places' accents (client/style.ts ACCENTS) as ramps: verdigris, rust, lens, frost, slate,
  amber, steel, iron. Brass uses the gold ramp, whetstone the ash ramp.
- `tools/kit/glazefx.py` (new, shared): 1 px ink outline, cracks, lit-edge sheen, `part_glaze()` (each pack pixel goes
  to a named ramp at its own lightness) and `foe_full()` (full frame sets). kitkiln.py keeps its own copies for now
  (PR #1035 changes that file); it can switch to glazefx.py later.
- `tools/kit/kitsprites.py`: all 25 sets go through `part_glaze` with the same part choices as the 01 Dec recolours, and
  carry the packs' full frames (up to 8 walk, 4 idle, every wind-up and strike frame, up to 4 hit frames). Hurt frames
  the pack tinted red all over are dropped (they would glaze to ember, the danger colour; the renderer flashes hits).
- Court clay bodies keep ember cracks; the Coldmarrow's (the fire died there) and the iron parts have none.
- One pixel grid: sets that were stretched up by 1.05-1.6 now draw at the pack's own size (Platter, Sluice Crawler,
  Twin Jugs, Inkpot, Snuffer, Dimhorn, Shoal Lurker, Barge Hauler, Bilge Pot, Bollard, Conchblower, Andiron, Banded
  Jar are smaller). Shrunk sets keep their size (area-averaged, so the grid stays even).
- Readability lessons kept: Coldmarrow foes pale on top (darkest floor), Wrackline foes clay bodies (teal water floor),
  Inkpot dark (pale Glarewell floor), Filings dark iron.
- No renderer change: renderer.ts already plays full sets for any kit set (posesOf).

Checks
- Draws at 320x568, 4 heroes plus each place's whole trash list in room 1 (before -> after): Foundry 90 -> 90,
  Glarewell 84 -> 84, Coldmarrow 82 -> 83, Wrackline 72 -> 72, Hammerdeep 79 -> 80. All under 96.
- hd2d.js 2.42 MB -> 3.22 MB raw, 514 KB -> 599 KB gzip.
- tsc and vitest (1,336 tests) pass.

Pictures: before-after.jpg (left main, right this branch; Foundry, Glarewell, Coldmarrow, Wrackline, Hammerdeep from
the top; the Coldmarrow shot sits in the coal light), contact-sheet.png (every frame of every set, 2x).
Re-make: `python3 -I tools/kit/kitsprites.py <packs> client/hd2d/kitsprites.ts sheet.png` (packs as in
docs/art/credits.md, download with tools/kit/itch.cjs), then
`DUNGEON=foundry PARTY=1 FRAMES=3 node docs/art/places-glaze/shots.cjs dist <out> after` (VW=320 VH=568 DSF=1 for draws).
