# The Hammerdeep's own foe bodies (CP5, 30 Nov 2026)

Pillar 5 (one world, one voice, honestly made). Until now the Hammerdeep's six foes from #950 wore the Kiln bodies they fight as, re-glazed iron grey. Each one now has its own body, drawn by hand in client/textures.ts (no AI image tools), on world.md's line for the place: Court clay fitted with stolen Wick iron, the Iron Uncle's pride.

- **Andiron** (charger): a fireplace dog come alive. A lean clay hound with ember seams, wrought-iron legs on curled feet, an iron log bar riveted down its spine, and the andiron's tall post with a brass knob rising from its shoulders. Its snout is an iron jaw plate with fire in the throat.
- **Anvil Guard** (caster): a big clay brute in Wick armour a size too big. A dented bucket helm sits low over its face with fire behind the slit, a fanged clay jaw juts out under the rim, a spiked pauldron hangs on one shoulder, and its front fist is a whole anvil.
- **Solder Pot** (mender): a squat clay crucible on stubby legs with an iron band and a fanged face, brim-full of bright solder that bubbles over the lip. An iron arm holds up a dripping ladle; the green of its heal beam lights the melt.
- **Banded Jar** (brute): a great storage jar hunched into a beast, bound in three riveted iron hoops with fire in the cracks between. The jar's mouth is its maw, rimmed in iron and full of fangs; thick clay arms in iron cuffs end in clawed fists for the Jar Slam.
- **Scrap Bin** (twist): a riveted iron tub of stolen scrap. A saw blade, nails and a bent horseshoe jut over the rim like teeth, two coals of eyes watch from the dark inside (they blink, so it now has 4 frames), and filings spill from a glowing split. It no longer spins in 2D the way the Wall Crack does (GameScene), since it is a tub. 3D never spun it.
- **Filings** (swarm): a scuttling knot of iron shavings on needle legs, bright slivers bristling up, a hot core showing through, and snapping pincers.

Each keeps the sheet size of the Kiln foe it fights as (36, 64, 34, 56, 56, 24) and faces right, so hit sizes, bars and the death size don't change. The colours come from style.ts: MASTER clay, iron and fire, the Hammerdeep's steel accent (#3e5168) for the helm and bin, and hearth brass and bone. The warm clay reads against the Hammerdeep's cold slate floor; the old grey re-glazes sank into it, and their eyes had gone grey too. The contrast rule (red edge, red feet ring) is drawn by the renderer and is unchanged.

Draw cost: only canvas textures changed, no meshes. The 4-hero Hammerdeep fight at 320x568 counts **79 draw calls before and after** (bar 96).

- `sheet-before-after.jpg`: before (iron-grey re-glazes) on top, after below, at 2x. Re-make one half with `ZOOM=2 KEYS=andiron,anvilGuard,solderPot,bandedJar,scrapBin,filings node tools/artsheet.cjs <out.png>` after `npm run build`. (tools/artsheet.cjs now loads tools/heroes/hero-t8.json first, as the "Tap to wake" opening screen covered the Delve button.)
- `fight-before-after.jpg`: all six spawned round the hero in a Hammerdeep room in 3D at 320x568 with 4 heroes, before left, after right. Re-make with `node docs/art/hammerdeep-foes/shots.cjs dist <outDir> hammerdeep <tag>` after `npm run build`; it prints the draw calls. `KINDS=a,b,c` changes the foes.
