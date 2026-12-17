# Store page assets (roadmap L5)

Everything a store or launcher page needs, made from the game itself so it can be
regenerated after any art change.

## App icon

The listing icons are rendered from `assets/icon-only.png` (made by `tools/kit/appicon.py`), the same pixel-art icon the
Capacitor app uses (see `docs/art/app-icon/`), so the store page matches the app; the site favicon
is the same picture. The icon is a full-bleed square scene; Android's circle masks use the
figures-only adaptive layer, shrunk into the safe zone, so nothing is cut off
(see `icon-masks.png` in the screenshots folder).

The rendered sizes are in `icons/` (1024, 512, 192, 180, 48 and 32 px).
The site favicon (inlined in `client/index.html`, because the build is a single file) and the
iOS Home Screen icon (`client/public/apple-touch-icon.png`) come from the same script.

## Before each store build: the 30-minute check

`npm run build && OUT=<dir> node tools/soakcheck.cjs` plays the 3D build at 390x844 in one page for 30 game-minutes
(15 delves over the Kiln, Foundry, Glarewell and Coldmarrow, average bot, seed 7) and fails if the JS heap, DOM nodes,
listeners, the renderer's GPU geometries, textures or shader programs, or the median frame grow delve over delve
(more than 10%). About 11 minutes wall on 4 cores, too long for CI, so run it before every store build and keep the log
with the build. First run 16 Dec 2026 (roadmap batch 8 step 3): GPU textures grew about 70 a delve (360 -> 920), fixed in
client/hd2d/renderer.ts destroy(); logs in project files horders/engineering/soak-30min/.

Also before each store build: the latest **Phone checks nightly** run (`.github/workflows/phone-checks-nightly.yml`,
every night at 04:41 UTC on main, or run it by hand) is green. It builds dist/ once and runs the phone screen checks
side by side: `kidwordsshots` (plain and `SEAL=1`), `a11yshots` (+ `tools/cbsim.py`), `firstsealshots` (`SEAL=1`) and
`keeperfit`; each job's shots and log are the `phone-<check>` artifact, and any FAIL turns the run red.

## Screenshots

The screenshots are too large to keep in the repo (about 2 MB each), so they are
regenerated on demand. Previews of the current set are in `docs/art/store/`; the
full-size set was last made on 15 Dec 2026 from main (3D look on by default), and
is in the project files under `horders/visuals/store/v5/`. Sizes and what each store requires:
[screenshots.md](screenshots.md).

The closed test (Checkpoint 7), every step from Steve's go to testers playing, is in `closed-test.md`. The listing text and name check are in `listing.md`; age rating in `age-rating.md`; App Privacy, Data safety and the iOS privacy manifest in `privacy-answers.md`.

`node tools/storeshots.cjs <outDir>` (after `npm run build`) writes:

| File | Size | For |
| --- | --- | --- |
| `icon-1024.png`, `icon-512.png` | 1024², 512² | App Store / Google Play store listing |
| `icon-192.png`, `icon-180.png` | 192², 180² | web app manifest, Apple touch icon |
| `icon-48.png`, `icon-32.png` | 48², 32² | favicons, small launchers |
| `phone-*.png` | 1290 × 2796 | phone portrait (Apple 6.7"/6.9", Google Play) |
| `landscape-*.png` | 2796 × 1290 | phone landscape |
| `desktop-*.png` | 1920 × 1080 | web / desktop listing |

The shots, in store order (the full list, with the Kiln Mother second, is in `screenshots.md`):

1. **Hub**: the delve cards, difficulty tiers and this week's Omens.
2. **The Banked Queen**: the Coldmarrow boss winding up the Long Night, the floor going dark around the hero's Hearthcoal.
3. **The Iron Uncle**: the Hammerdeep group boss with a full party of four,
   mid-Anvilfall, with the party frames and the tank call-out.
4. **The Glass Heir**: the Glarewell boss sweeping her lens.
5. **Dowager Bellows**: the Drowned Foundry boss over her steam vents.
6. **Grandmother Slag**: the raid, a party of four, a Ladle Pour tipping over the tank.
7. **Cousin Fork**: the Ashvents group boss opening her Twin Vents, with a Slagbinder (the fifth class) leading a party of four, a Cinder Sump under the boss and Bellow Slam winding up.

Name a target to make only that set (and `ONLY=2-nhevra,6-raid` to remake only those fights): `icons`, `phone`, `phonemid`, `ipad`, `landscape`, `desktop`, `feature`.
The game loads with `?hires=1` so the canvas renders at the full 3× of the phone sizes.

## Trailer capture

`node tools/storeshots.cjs <outDir> trailer` records 30 seconds of the Hammerdeep
boss with a party of four at 1280 × 720 (`trailer-hammerdeep.webm`). The bots play;
nothing is staged. It records in real time, so on a machine without a GPU the frame
rate is low; run it on a machine with one for the final cut, and edit or speed-ramp
it there.
