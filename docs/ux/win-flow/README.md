# Win screen: Victory, then the chest (hand-crafted UI step 1, 20 Dec 2026)

Steve picked idea 3, "the loot is the prize" (prototype https://claude.ai/artifact/VLM2ArLPZkeosA3urzgbW5). A won
delve now plays two short screens over the end screen (`client/winflow.ts`, `client/winflow.css`):

1. **Victory**: the run's boss cooled dark with its cracks still glowing, the hero in front, hand-lettered VICTORY and
   one line ("The Kiln Mother is broken."). Moves on after 2.6 s or on a tap.
2. **The chest**: shakes until tapped; the lid flies, light and sparks, the run's best piece rises with its own pixel
   icon. Its kind, name, line and what it does for you ("Better than your worn weapon: +9 health, +4.2% damage", with a Wear it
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

## Round 2 (Steve's 20 Dec iPhone playtest)

Steve: "Loot screen was cool, but kind of expected a little more of a fun animation", "I had to scroll on loot screen to
get to Back to town", and he saw loot from foes during the run.

- **The chest is a moment now.** Closed: it drops in and lands in a puff of dust (`DROP_MS`), the heading names the chest
  (WOODEN / IRON / GILDED / HOARD CHEST, never the piece inside), then it shakes and hops with light motes leaking out.
  Tapped: an Epic or better jolts three times first (`TEASE_MS`); then a flash over the screen (brighter for Epic+) and
  the art jolts, the lid flies off turning over, a ring of light runs along the floor, coins and embers fountain out and
  bounce (more for Epic+, more again for Legendary/Mythic), a beam in the piece's rarity colour stands up, the piece rises
  turning with a small overshoot and settles bobbing with glints, the rarity's word drops in letter by letter in its own
  colour, and the name lands like a stamp. A tap while it plays skips to the end. Reduced motion and screen shake Off:
  none of it, the chest opens on a tap as before. Frames: `chest-epic-frames.jpg`, `chest-legendary-frames.jpg`.
- **No scroll.** The old art took a fixed share of the screen (half from 700 px tall), so in a phone browser with its
  bars showing (393x720, 396x740) the words ran 28-70 px past the bottom. Now the piece, the numbers and the ways on are
  laid out (hidden) from the moment the chest shows, and `fit()` gives the art only the height left over. The check runs
  396x740, 393x690 and 375x553 too and fails on any scroll at all.
- **The chest shows the chest's piece.** At tiers 1-5 foes still drop gear in bags, and the old pick could show one of
  those as if it came out of the chest. Now it picks from `rewards.chest.items`, and the line under it says
  "Also in your Bags: 1 more from the chest, 6 found on foes". Wear it still puts on every upgrade the run found.
