# The Frost Jar and the Inkpot get their own bodies (CP5, 30 Nov 2026)

Pillar 5 (one world, one voice, honestly made). Since #944 and #941 renamed them, the Coldmarrow's Frost Jar still wore the Frost Warden's ice-plated guard body and the Glarewell's Inkpot still wore the Shade's wisp of shadow. Each now has a body that matches its name, drawn by hand in client/textures.ts (no AI image tools), on world.md's lines for them.

- **Frost Jar** (brute; sim kind `frostWarden`): "clay gone cold: brittle, slow to crack unless warmed by your coal". A big storage jar of cold clay walking on two stumpy feet with thick clay arms. Its domed lid has slid forward over its brow like a helm, and cold slit eyes glare out of the dark gap under it. Rime glaze crusts its shoulders and runs down in frozen drips, icicles hang off the shoulder and the lid, and a jagged crack splits its belly into a mouth of icicle fangs. The front fist is cased in a spiked block of ice for the slam. Blue hairline cracks web the clay, where GameScene's orange "warmed by a coal" cracks and tint still draw on top (that code is unchanged).
- **Inkpot** (swarm; sim kind `shade`): "a black-glazed pot that is hard to hit in shadow". A small near-black pot with a violet glaze sheen that runs on four splayed legs of its own ink. Ink brims over its lip and drips down its sides, streamers of ink trail behind it, and ink claws reach forward for the lunge. It keeps the Shade's cold slanted eyes, torn maw of needle teeth and faint dark halo (the shadow it hides in).

Both keep their sheet size (56 and 36), 4 frames and face right, so hit sizes, bars and the death size don't change. Colours: style.ts MASTER clay greyed toward the Coldmarrow's frost accent (#a9c8d8) with the existing RIME colours; the Glarewell's violet accent (#8c7bff) for the Inkpot's sheen. The contrast rule (red edge, red feet ring) is drawn by the renderer and is unchanged.

Draw cost: only canvas textures changed, no meshes. Solo fights at 320x568 count **Coldmarrow 62 and Glarewell 61 draw calls, before and after** (bar 96).

- `sheet-before-after.jpg`: before on top (Frost Warden guard, Shade wisp), after below, at 2x. Re-make one half with `ZOOM=2 KEYS=frostWarden,shade node tools/artsheet.cjs <out.png>` after `npm run build`.
- `fight-coldmarrow-before-after.jpg`: three Frost Jars, a Rimehound and a Snuffer round the hero in a Coldmarrow room in 3D, before left, after right. The pale rimed jar reads on the blue-grey flagstones.
- `fight-glarewell-before-after.jpg`: four Inkpots, a Lensbearer and a Brandkeeper round the hero in a Glarewell room, before left, after right.
- Re-make the fights with `node docs/art/frost-jar-inkpot/shots.cjs dist <outDir> <coldmarrow|glarewell> <tag>` after `npm run build`; it prints the draw calls. `KINDS=a,b,c` changes the foes.
