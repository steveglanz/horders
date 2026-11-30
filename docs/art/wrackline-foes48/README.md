# Wrackline foes as pixel art (HD-2D step 4f, 30 Nov 2026)

Shoal Lurker, Barge Hauler, Conchblower, Bilge Pot and Bollard redrawn on the 48 px grid in `client/hd2d/foes48.ts`
(walk 0-3, `wind`, `atk`), same pipeline as the Kiln, Foundry and Glarewell foes. Court clay with the top dipped in
sea-slate glaze, barge rope, barnacles and lantern-amber eyes (ACCENTS.wrackline). The Conchblower is a body only:
the 3D view still carries its conch and lifts it through the call. Aunt Ebb (the boss) is not in this pass.

- `frames-all.jpg`: contact sheet (`FLOOR=#5a6e66 ZOOM=6 node tools/foeframes.cjs out.png shoalLurker,bargeHauler,conchblower,bilgePot,bollard`).
- `before-after.jpg`: rows are bollardPots before, after, haulers before, after; columns are 3 moments 18 ticks apart.
- `conch-before-after.jpg`: conch pack, before (top) and after (bottom).
- `phone-bollardPots-after.jpg`: full phone frame, 430x932.
- `shots.cjs <dist> <out> <tag> [route]`: copy of glarewell-foes48's, Wrackline t13 (routes bollardPots, haulers, conch, quaySpitters, wardenShoal).

Draws before = after: 74 bollardPots, 74 haulers, 88 conch (430x932); 85 with 4 heroes at 320x568 (bollardPots).
