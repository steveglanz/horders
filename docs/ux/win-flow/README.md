# Win screen: Victory, then the chest (hand-crafted UI step 1, 20 Dec 2026)

Steve picked idea 3, "the loot is the prize" (prototype https://claude.ai/artifact/VLM2ArLPZkeosA3urzgbW5). A won
delve now plays two short screens over the end screen (`client/winflow.ts`, `client/winflow.css`):

1. **Victory**: the run's boss cooled dark with its cracks still glowing, the hero in front, hand-lettered VICTORY and
   one line ("The Kiln Mother is broken."). Moves on after 2.6 s or on a tap.
2. **The chest**: shakes until tapped; the lid flies, light and sparks, the run's best piece rises with its own pixel
   icon. Its kind, name, line and what it does for you ("Better than your worn weapon: iLvl 2 to 5", with a Wear it
   button that presses the end screen's own Equip upgrade), then the run's numbers and Delve again / Back to town /
   More about this delve (lifts the layer; the old end screen is underneath, whole).

The end screen's "Main menu" button is now "Back to town" (Steve's rule: buttons name a clear action).

Shots (3D build, seeded hero-t4, Kiln tier 1): `flow-390.jpg` (390x844), `320-loot.jpg`, `landscape-loot.jpg`.
`3-opening.jpg` was meant mid-burst; 3D screenshots in the container take longer than the burst.

Check: `npm run build && node tools/winflowcheck.cjs <outDir>` (390x844, 320x568, 568x320, Large text, reduced
motion): Victory first with boss + hero drawn, chest waits for a tap, piece named, the three ways on visible without a
scroll and 44 px or taller, no text under 15 px, nothing off screen, the three fonts loaded from the app, More about
this delve shows the end screen, Back to town lands in town, no page errors.

Fonts: Jersey 10, Pixelify Sans, Silkscreen (SIL OFL 1.1), self-hosted in `client/fonts/` (see docs/art/credits.md).
