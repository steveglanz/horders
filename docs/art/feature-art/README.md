# Art for the 11 Dec features (Carry the ember, Sealed Jar, Glass Heir and Banked Queen Fury)

Four features merged on the night of 11 Dec 2026 with grey-box art. This gives each one hand-drawn pixel art in the
"fired clay, one hand" rules (art direction doc of 11 Dec; teams/visuals.md item 9): the glaze ramps of
`tools/kit/glaze.py`, light from the upper left, a 1 px ink outline on standing pieces, dithered contact shadows, fire
only where there is fire.

| Feature | PR | Before | Now |
|---|---|---|---|
| Carry the ember | #1046 | grey iron circle, orange dots | iron brazier on three legs with a brass band; fire grows an ember at a time (3 flicker frames); glowing embers with a dark crust |
| Sealed Jar | #1050 | brown oval, red dot | glazed clay jar, wax seal with a brass stamp, cord and tag, stamped gold band, a hot hairline crack; rattles as you break it; broken base and sherds after |
| Glass Heir, Mirror Shards | #1052 | not drawn at all | lens-violet glass spikes on a brass-rimmed stone foot, with a glint frame |
| Banked Queen, Coal Brood | #1053 | red circle only | a frosted coal lands in the red mark; its cracks heat up (3 frames) until it hatches |
| Banked Queen, Cold Floor | #1053 | red circle only | rime with frost ferns spreads in the mark, then thaws away 1.4 s after it lands |
| Banked Queen, Snuffed Out | #1053 | gold stand-here ring | a pool of warm light with rays inside the ring |

Code: `client/propart.ts` (the art and `upright()`), `GameScene.prop()` (a pooled floor image), `sealedJarDraw`,
`emberJobDraw`, `furyArtDraw`. `World.bqPend` is no longer private so the client can see the Queen's marks.

**How it reaches 3D (no renderer change, no extra draws).** Every piece is a Phaser image on the floor layer (depth
1.9-2.2), so the floor bridge carries it into the 3D look with the rest of the floor tells. The 3D camera looks down
at the floor, which squashes a floor picture to sin(pitch) of its height, so standing pieces are drawn 1/sin(pitch)
taller there (Kiln pitch 40, others 55) and read as standing. One art pixel is one bridge pixel (2.5 world units on a
512 px bridge). `renderer.ts` and `kitkiln.ts` are untouched, so this doesn't conflict with PR #1035.

**Draws (320-430 px phones, `hd2d.stats().calls`), identical before and after:** jar room 54-57, ember room 59-67,
Glass Heir 62 (68 with 4 heroes), Banked Queen 62 (68 with 4 heroes). Budget 96.

**Known limits.** Floor pieces don't hide a hero who walks behind them (they are painted on the floor). Frost right
under your own hero is hard to see (the hero's light and ring sit on top); it reads as soon as you step out of it,
which is what the move asks. Fine detail (frost ferns) softens at bridge resolution.

Pictures: `before-after-jar.jpg`, `before-after-ember.jpg`, `before-after-bosses.jpg`, `sheet.png` (every frame at 6x).
Re-make: `npm run build && node docs/art/feature-art/shots.cjs dist <out> after jar ember heir queen sheet`
(`PARTY=1` for 4 heroes; `FX` moves the frost patch).
