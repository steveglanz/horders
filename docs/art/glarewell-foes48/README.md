# Glarewell foes as pixel art (HD-2D step 4d, 30 Nov 2026)

Inkpot (`shade`), Lensbearer, Brandkeeper and Twin Lamp redrawn on the 48 px grid in `client/hd2d/foes48.ts`
(walk 0-3, `wind`, `atk`), same pipeline as the Kiln and Foundry foes. The Lampeye is a 3D eye in the renderer
(its sprite is hidden), so it has no pixel set.

- `frames-all.jpg`, `frames-inkpot-brandkeeper-lamp.jpg`: contact sheets (`FLOOR=#5c5874 node tools/foeframes.cjs out.png shade,lensbearer,brandkeeper,twinLamp`).
- `before-after.jpg`: rows are lampsInk before, after, lensbearer before, after; columns are 3 moments 18 ticks apart.
- `phone-brandkeeper-after.jpg`: full phone frame, 430x932.
- `shots.cjs <dist> <out> <tag> [route]`: copy of foundry-foes48's, Glarewell t7 (routes lensbearer, lampsInk, brandkeeper).
