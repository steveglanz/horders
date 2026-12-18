# Batch 14 fixes 5a and 5b (18 Dec 2026)

Found by the step 5 phone sweep (`tools/uxaudit.cjs`, project files horders/design/batch14-step5/README.md).

## 5a: the town on a phone on its side
Before (`before-l568-town.png`, `before-l932-town.png`): under the top bar and the foot the scene got only x1, and the
building plates sat on each other (Trade Hall under Long Hall, Long Hall under Journal, Notice Board under Hearth). At
568x320 the hero chip was cut behind the scene and Delve wrapped to two lines.

Now (client/clay.css, `@media (orientation: landscape) and (max-height: 520px)`): the scene is fixed on the left at full
height, x2 (x3 from 480 px tall), in a box 40 px wider than the scene so the edge plates stay on screen. The top bar,
the Hearthkeeper's bubble, the place pill and Delve stack on the right. Below 700 px wide the hero chip shows its glyph
and level on a second row, so sound and Settings stay on the first. Her bubble is narrower here, so it clamps at three
rows (portrait keeps two). The Delve sheet still rises over everything.

Checks (main 96b9a2d + this change, 3D, deviceScaleFactor 2):
- `RUN=0 node tools/uxaudit.cjs <out> l568`, `l932`, `p320`: ALL PASS at each (town included; was FAIL at l568/l932).
- `node tools/uxaudit.cjs <out> p390` (with run screens): ALL PASS.
- `VIEW=568x320 node tools/keeperfit.cjs` and `node tools/keeperfit.cjs`: ALL PASS (44 lines + scene x2).
- Also looked at 667x375, 844x390 and 1000x500 (x3), and the home hub (`after-l568-home-town.png`).

Shots: `after-l568-town.png`, `after-l932-town.png`, `after-p320-town.png` (portrait unchanged).

## 5b: white "THH" marks on the Kiln floor
They are the Quick Study Heat's chalk tallies (client/heatlook.ts, Variety V4, 12 Dec). The sweep's hour-10 save has
150 delves, and `heatForRun(150, 'kiln')` is `quickStudy`, so every run shot had them. In near-white (ASH[5] at 0.7)
they read as stray letters. Redrawn in worn chalk (ASH[3] at 0.45) in 3D and 2D; no draw call added (they are painted
into the floor texture). Crops: `before-p390-kiln-floor.png`, `after-p390-kiln-floor.png`.
