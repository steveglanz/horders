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

## Before each publish: Safari's engine, and a save from the live site

Batch 20 step 8 (25 Dec 2026). Chromium misses Safari-only slips, so run these in WebKit, two at a time (about 2 to 4 minutes each):

```
export PLAYWRIGHT_BROWSERS_PATH=/tmp/pwb; npx playwright install --with-deps webkit; npm run build
W="node -r ./tools/webkit.cjs"
WARP=1 $W tools/openingcheck.cjs /tmp/wk/opening
LOOK=3d END=0 $W tools/resumecheck.cjs /tmp/wk/resume
LARGE=0 REDUCED=0 VPS=393x659 $W tools/winflowcheck.cjs /tmp/wk/win
JOBS=1 VPS=393x659,390x844 $W tools/bagshand.cjs /tmp/wk/bags
$W tools/keypickcheck.cjs /tmp/wk/key
$W tools/chestwords20s3.cjs /tmp/wk/chest
$W tools/livesave.cjs /tmp/wk/save /mnt/project-files/horders/engineering/batch20-step8/live-1704435-*.json
```

The two storage files were played on main 1704435, the live site of 20 Dec. After a publish, play new ones on that commit's
build with `live-player.cjs` from the same folder. This is WebKit on Linux: sound, the Safari toolbar and speed still need a real iPhone.

## Before each store build: the 30-minute check

`npm run build && OUT=<dir> node tools/soakcheck.cjs` plays the 3D build at 390x844 in one page for 30 game-minutes
(15 delves over the Kiln, Foundry, Glarewell and Coldmarrow, average bot, seed 7) and fails if the JS heap, DOM nodes,
listeners, the renderer's GPU geometries, textures or shader programs, or the median frame grow delve over delve
(more than 10%). The heap is split by a snapshot: the game's data is judged from delve 4, the whole heap from delve 12,
because until then the browser is still compiling the game's functions (its compiled code grows, fills once, and is printed). About 17 minutes wall on 4 cores (25 Dec), too long for CI: it runs nightly, and before every store build; keep the log
with the build. First run 16 Dec 2026 (roadmap batch 8 step 3): GPU textures grew about 70 a delve (360 -> 920), fixed in
client/hd2d/renderer.ts destroy(); logs in project files horders/engineering/soak-30min/. 25 Dec 2026 (batch 19 step 1b): one
floor cut-out a delve was left, fixed there too (2 textures in town after all 28 delves); logs in horders/engineering/batch19-step1b/.

Also before each store build: the latest **Phone checks nightly** run (`.github/workflows/phone-checks-nightly.yml`,
every night at 04:41 UTC on main, or run it by hand) is green. It builds dist/ once and runs the phone screen checks
side by side: `kidwordsshots` (plain and `SEAL=1`), `a11yshots` (+ `tools/cbsim.py`), `firstsealshots` (`SEAL=1`),
`keeperfit`, and since batch 19 step 8 `uxaudit` (320, 390 and landscape; a tap area under 44 px fails), `bannerline`,
`levelbadgecheck`, `wordshots`, `endbriefshots`, `soakcheck` and `coldstart` (in turns with the pinned old build c35590b; main's wait over 10% longer fails). Each job's shots and log
are the `phone-<check>` artifact, and any FAIL turns the run red. The last job, `report`, prints one table of them all.

**Read last night's table** (any thread, one minute; nothing is posted, so nobody hears of a slip unless this is read):

```
RUN=$(gh api 'repos/steveglanz/horders/actions/workflows/phone-checks-nightly.yml/runs?branch=main&status=completed&per_page=1' --jq '.workflow_runs[0].id')
JOB=$(gh api "repos/steveglanz/horders/actions/runs/$RUN/jobs" --jq '.jobs[]|select(.name=="report").id')
gh api "repos/steveglanz/horders/actions/jobs/$JOB/logs" | sed 's/^[^ ]* //' | grep -E '^(## Phone|\| )'
```

The saves these checks play are in tools/heroes/phone/.

## Art checks: where each runs

Batch 12 step 4 (roadmap G4, 17 Dec 2026). Every art and look tool with a pass/fail, its time on main d9f78dd in this
container (4 cores, software WebGL, a build already made; a CI runner adds ~1 min for the Playwright install and ~1 min
for the build), and where it runs. "PR" = a job in .github/workflows/ci.yml, so automerge waits on it; "nightly" =
.github/workflows/art-nightly.yml (03:47 UTC, or run it by hand); "thread" = only the thread that changes that art.

| Tool | What fails it | Time | Where |
|---|---|---|---|
| `CHECK=1 node tools/heroframes.cjs` | a 3D pixel hero frame that throws, is the wrong size (frame or glow mask), is blank or a filled box; a missing animation frame (idle, walk0, wind, atk, hit, guard, roll0-3, down) or class | ~1 s (210 frames) | PR, `art (frames)` |
| `CHECK=1 node tools/foeframes.cjs` | the same for every foe and boss pixel set, as renderer.ts builds them (re-glazed and Pressworks sets and the filled hit/idle frames included); a set with no frame 0 | ~2 s (107 sets, 2,169 frames on main c60eccf) | PR, `art (frames)` |
| `CHECK=1 node tools/flatcheck.cjs` | the bot's Kiln delve does not reach the end screen in `?flat=1` or the 2D look, a page error, no FLAT badge, or the 3D look loading in either | ~53 s | PR, `art (flat)` |
| `CHECK=1 node tools/perf.cjs` | 600-foe stress at 1x CPU (phone, phone @2x, desktop): a page error, under 550 foes, or game code over 16 ms a frame (one 60 fps frame; CI read 5-10.5 ms, this container 4.3-4.5) (fps printed, never judged: no GPU) | ~43 s (~2 min on CI) | PR, `art (perf)` |
| `tools/bosskillcheck.cjs` (frames steady 60 s, every launch boss killed in 3D) | see the tool | ~3-4 min a place | PR, `never-lose` (since #1166) |
| `tools/lightcheck.cjs` (Graphics: Light) | see the tool | ~2 min | PR, `never-lose (kiln)` |
| `tools/openingcheck.cjs`, `tools/shellcheck.cjs` | see the tools | ~2.5 + ~2 min | PR, `never-lose (coop-rejoin)` |
| `CHECK=1 node docs/art/rim-draws/sweep.cjs dist <out> <place>` (draw calls, cost bar 96 at 320x568, 4 heroes in group places) | any point over 96 draws, no Halls map, the boss fight never starting, a page error | 82-103 s a place (group places, 4 heroes; all 12 under 96, worst Flue 87), ~20 min for all 12 one after the other | nightly, one job a place |
| `node tools/a11yshots.cjs <out>` (colour-blind, large text, no shake, 3D) | see the tool | ~6 min | nightly, Phone checks nightly (above; too slow for a PR) |
| `node tools/soakcheck.cjs` (30-minute 3D session) | growth delve over delve | ~11 min | before each store build (above) |
| `node tools/coldstart.cjs` | report only (no GPU on the runner) | ~1 min | PR, `never-lose (kiln)`, never fails |
| `OLD=<an old build's dist> RUNS=9 NUMBER=1 WAYS=app node tools/coldstart.cjs` | today's PHONE WAIT over 10% longer than the old build's, the two loaded in turns | ~5 min, twice that when it is over the bar | nightly, Phone checks nightly (old build: c35590b) |
| `tools/artsheet.cjs`, `tools/fxperf.cjs`, `tools/hubperf.cjs`, `tools/killperf.cjs`, `tools/partyperf.cjs`, every `tools/*shots.cjs` and `docs/art/*/shots.cjs` | nothing: shots and numbers for a person to judge | varies | thread |

To make another art tool a PR job: give it a `CHECK=1` pass/fail (exit 1), time it, and add a line to the `art` matrix in
ci.yml if it runs in about 3 minutes or less; slower ones go in art-nightly.yml.

## Screenshots

The screenshots are too large to keep in the repo (about 2 MB each), so they are
regenerated on demand. Previews of the current set are in `docs/art/store/`; the
full-size set was last made on 25 Dec 2026 (v8), and
is in the project files under `horders/visuals/store/v8/`. Sizes and what each store requires:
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

The shots and their store order are in [screenshots.md](screenshots.md).

Name a target to make only that set (and `ONLY=2-nhevra,6-raid` to remake only those fights): `icons`, `phone`, `phonemid`, `ipad`, `landscape`, `desktop`, `feature`, `seal`.
The game loads with `?hires=1` so the canvas renders at the full 3× of the phone sizes.

## Trailer capture

`node tools/storeshots.cjs <outDir> trailer` records 30 seconds of the Hammerdeep
boss with a party of four at 1280 × 720 (`trailer-hammerdeep.webm`). The bots play;
nothing is staged. It records in real time, so on a machine without a GPU the frame
rate is low; run it on a machine with one for the final cut, and edit or speed-ramp
it there.
