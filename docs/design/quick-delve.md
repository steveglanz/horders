# Quick Delve and the Notice Board (1.0 CP6)

Pillars: 1 (pocket dungeon night) and 3 (short, fair, always pays). Plan of record: docs/design/roadmap.md vision v2 ("Quick Delve: daily seed, about 4 min, Halls map, leaderboard checked by replaying the run on the server") and vision/vision.md section 4 ("one seed for everyone that day, about 4 min, two fights and a boss in a normal Halls map, with a daily leaderboard") and section 9. Unlock: docs/design/unlock-curve.md ("The Notice Board (building 2): Quick Delve, after the third finished delve").

## What a player sees

- After their **third finished delve** (won or lost, any class), a **Notice Board** chip appears in delve prep (★ Notice Board). It says **New** until opened, then **pick N** while a Weekly Cache pick waits, else **+N** (today's embers) until today's Quick Delve is paid.
- The Notice Board sheet: the Hearthkeeper's first line once ("One run is posted for all of Wick today. The fastest names go up here."; Steve may veto), then **Quick Delve**, then the **Weekly Cache** (moved here from its stand-in chip; before the first counted win it shows how it fills).
- **Quick Delve**: today's place and tier, "4 fights and the boss" (2 until batch 8 fix 6a), the day's twist (one Omen), first win today +embers, a **Quick Delve** button (**Run again** once paid), "Same map and seed for everyone today. A win posts your time.", and **Today's fastest, tier N** (top 5 and your rank, or "No times yet today").
- On desktop (no tab mode) the same Notice Board box is drawn inline in delve prep.

## Rules (code)

- The day's run is `bountyFor(day, maxTier)` (sim/content/bounty.ts), unchanged: seed, place (Kiln, Foundry or Glarewell; the Kiln when the day's place is locked), route [opener, opener, named, hard, boss] (batch 8 fix 6a; was [named, hard, boss]), one twist. Tier = best tier minus 1. Pay = 30 + 6 x tier on the first win of the day. A side run: no tier ladder, no Grit, no Blueprints, no forks.
- **New:** it is played on a small fixed Halls map, `genQuick` (sim/halls.ts): R0 entrance, R1 = A and R2 = B (trash rooms of the day's place, r 400 = `QUICK_TRASH_R`), R3 = C (the named fight), R5 = E (the hard fight, door guard), then the boss door: a full delve's main path with no side rooms. The map takes no draws from the run's rng (no fork roll), so everyone gets the same map and packs. `hallsCheck` accepts it like any map (walk inside G.walk 3,600-5,600; C may stand on the walk because there is no side room to walk round it by). Until batch 8 fix 6a it was R0, R1 = A named, R5 = B hard, walk ~3,040 (`QUICK_WALK`, gone).
- Batch 8 fix 6a: no head start (`BOUNTY.headStart` 2 -> 0, it plays the openers now) and the boss is sized to the 60-90 s budget: `QUICK_RUN` in sim/world.ts, health share 3 in all (less what EARLY_BOSS_HP, ENTRY_BOSS or KILN_BOSS_HP already give at that tier) and hits x0.6 where it adds health.
- Unlock: `boardOpen(h)` (sim/noticeboard.ts) = `savedRuns(h) >= CACHE.boardRuns` (3). The old "tier 2 unlocked" rule (`BOUNTY.unlockTier`) is gone.
- Names: code and save keep "bounty" (World.bounty, HeroProfile.bountyDay, RunSummary.bounty, `bounty_bests`), so old saves and the live board carry on. Player text says Quick Delve everywhere (hub, end-screen pay line, the deed text, privacy and delete-account pages).

## Leaderboard

- One board per UTC day per tier, fastest first, 40-1,800 s, one post a minute (migration 0006's `bounty_bests`).
- **Server replay check (11 Dec 2026).** A time only goes on the board after the server has played the run again:
  - The client posts the won run's WorldOptions and its input log (the pause/resume RunLog) plus its sim hash to the Supabase Edge Function `quick-delve` (source `server/quick-delve.ts`, built with the sim by `npx tsx tools/quickfn.ts` into the git-ignored `supabase/functions/quick-delve/index.ts`).
  - The function signs the player in from their own token, runs `checkQuickDelve` (`sim/quickcheck.ts`): today's (or, in the first 30 min, yesterday's) Quick Delve for that tier, solo, no god mode, no boss Omen, a hero that looks real (item levels and stats inside what drops and the Forge make, talent points at most level - 1, level at most 20), then replays it and needs a win at the same clock to the tick. Only then it calls `submit_bounty_checked` (migration 0011, callable with the project's secret key only). It uses the platform's default secrets; nothing to set by hand.
  - Migration 0011 adds `bounty_bests.checked`; boards and ranks show checked times only; the old `submit_bounty` answers `needs_check`. Until the function is live the client falls back to the old call (a 404), so the PR can merge before the server steps.
  - **Same result on every engine.** The spec lets each engine approximate Math.sin/cos/atan2/hypot/exp/pow, and they do differ (checked 11 Dec: Node 22, Deno 2.9 and Bun/JavaScriptCore all give different sin/cos bits; the old sim replayed a Lumen run to 308.7 s on JavaScriptCore and 309.1 s on V8). The sim now uses `sim/dmath.ts` (fdlibm ports using only + - * / and sqrt, and `sq(x)` for `x ** 2`); tests/dmath.test.ts fails on any banned call under sim/. With it, Bun and Node logs of three bot runs are byte-identical and the Deno function passes them.
  - **Sim hash.** The function replays only runs from its own sim (`tools/simhash.ts`, hash of sim/**/*.ts; the client gets it as `__SIM_HASH__`). So every main merge that changes sim/ must also rebuild and redeploy the function, or posts answer `wrong_build`. GET on the function answers its hash. Batch 9 step 4 keeps it in step on its own (below, "Keeping up with updates").
  - What it can't prove: that gear and talents were earned (saves live on the device). Faking a time now means actually playing today's run to a win with those inputs.
  - Checks: tests/quickcheck.test.ts; `npm run build && node tools/quickdelvecheck.cjs <out>` (a real Chromium run, fake backend) then `npx tsx tools/quickdelvecheck-replay.ts <out>/claim.json`. Replay costs about 0.2-0.4 s for a 2-5 min run (the platform allows 2 s CPU).

## Keeping up with updates (batch 9 step 4, 17 Dec 2026)

- **The redeploy job.** `.github/workflows/quick-delve.yml` runs on every main push that touches `sim/**`, `server/quick-delve.ts`, `tools/quickfn.ts` or `tools/simhash.ts` (and by hand, Actions > Quick Delve check > Run workflow). It builds the bundle, asks the live function its hash (GET), and redeploys only when the hash differs or the function's own source changed, then waits until GET answers the new hash. On a pull request it only builds the bundle and never calls Supabase. **With no `SUPABASE_ACCESS_TOKEN` secret it logs one line and passes**, so it does nothing until the check is turned on.
- **Hand redeploy** (one command, from the repo root, with Steve's access token in `SUPABASE_ACCESS_TOKEN`): `npx tsx tools/quickfn.ts && npx -y supabase@3.6.0 functions deploy quick-delve --remote=gadnkjsxpnchmvsjgnum --use-api --no-verify-jwt --yes`. Then `curl https://gadnkjsxpnchmvsjgnum.supabase.co/functions/v1/quick-delve` must answer `npx tsx tools/simhash.ts`. `--no-verify-jwt`: the function reads the player's token itself and its GET must answer without one; `--use-api` bundles on Supabase's side, no Docker.
- **An older app.** A store app one version behind (or a page opened before a deploy) posts with an older sim hash and gets `wrong_build`. Design call (Steve may veto): old-sim runs never go on the board, so the board stays fair. The run is kept, not lost: the end screen's time line reads "Update the game to post today's time" instead of an error (`quickPostNote`, client/quickpost.ts), the time stays as today's best on the Quick Delve card (`applyRun` keeps `bountyBest` before anything is posted), and the claim is dropped, not retried. Test: tests/quickcheck.test.ts "a run from an older build...".
- **The check is on, and out of step (found 25 Dec 2026).** 0011 is live and so is the function, on the sim of 17 Dec, while the site plays 20 Dec's: every time from the live site is refused. **The rule: the function must be built from the commit the site has published, not from main**, because publishing is locked and main runs ahead. So redeploy by hand right after each publish that changes sim/ (closed-test.md F6), and don't add the `SUPABASE_ACCESS_TOKEN` secret while publishing is locked: the job above would put main's sim there and turn every live player away. It has also never run on a main push: automerge's merges don't start push workflows (no push run in the workflow's history, 25 Dec).

## Measured (bots, tools/bounty.ts, which now plays the map; ARENA=1 for the old arena)

8 days each, fresh level-1 hero, no gear, full skill:
- best tier 2 (Kiln t1): Emberwright 8/8 125 s (arena 122 s), Bulwark 8/8 133 s (arena 138 s), Lumen 8/8 165 s.
- best tier 7 (t6): Emberwright 7/8 150 s, Duskblade 8/8 190 s, Lumen 8/8 265 s.
So 2-4.5 min for bots; people are slower than bots, so about 3-5 min, inside fight-budgets.md (3-5 min, not gated). If playtests or the event log (mode 'daily') say it runs short, add one trash room before A.

## Measured again (16 Dec 2026, batch 8 step 6)

`npx tsx tools/quicklength.ts` plays the Quick Delve with the client's options (the hero's own gear, talents and level, tier = bountyTier) and the average-skill bot, on real hero files from tests/fixtures/real-saves/, days 20800-20809:
- Emberwright, Bulwark, Lumen x heroes-r2 t4/t10/t13 (90 runs): median 1:41 game time, 89/90 won, 3/90 inside 3-5 min; entrance to boss door ~0:55, boss fight ~0:37. Perfect bot 1:45.
- The newest saves (`FILES=panel15-kid-ember-l9,panel15-casual-bulwark-l10,panel15-vet-lumen-l18,panel16-hero-h10-emberwright,panel13-duskblade-t6,panel13-slagbinder-t6 CLASSES=x`, 60 runs): median 1:33.
- Game time stops while a draft is open (4-5 a run), so a player's time adds their picks (not measured).

The 29 Nov numbers above were fresh level-1 heroes with no gear; real heroes bring their gear, so the run is about half the 3-5 min aim. Fix: roadmap batch 8 step 6a (a trash room before A, and the boss sized to its 60-90 s budget).

## Fix 6a measured (16 Dec 2026)

Same tool, same 90 runs (`QUICKHP`, `QUICKHIT`, `HEADSTART` override the knobs; logs in project files horders/design/batch8-fix6a/):
- One trash room only: median 1:34 (the extra room's draft shortened the boss as much as the room added).
- One trash room + boss x2.2: 2:12, 78/90 won (a boss already sized at an entry tier went far past 90 s and boiled over; so the share now counts what the tier already gives).
- Two trash rooms, no head start, boss share 3 and hits x0.6 (shipped): **median 2:43, 86/90 won, entrance to boss 1:18, boss fight 1:25**, 28/90 inside 3-5 min of game time. A player's draft picks (5-6 a run) add the rest toward 3-5 min.
- Kept off: share 3.2 x0.55 (2:51, 85/90, boss 1:30 on the budget's edge).

## Real time measured (17 Dec 2026, batch 12 step 5)

`npm run build && node tools/quickreal.cjs <outDir>` plays the Quick Delve in the built game at normal speed (2D, warp 1, 390x844, offline), from the tap on Wick's Notice Board to the end screen, with the average-skill bot and the same 9 real hero files `tools/quicklength.ts` plays (run i = hero i mod 9, day 20800 + i). The bot reads nothing, so the Notice Board sheet waits 10 s and each Spark pick 4 s for real, and 15 s of end screen is added (the paces `tools/firsthour.cjs` uses for its player clock).
- 30 runs: **real median 3:29** (2:46 to 6:33), 25/30 inside 3-5 min (3 under, 2 over), 29/30 won. Game median 2:41.
- The extra time: about 11 s from the Notice Board tap to the first fight step (sheet pace plus loading), 16 s of Spark picks (4 a run), 6 s of hit-stop and other frames where the sim waits, 15 s of end screen.
- So the gate passes on real time and the map stays as built. Logs: project files horders/design/batch12-step5/. Three processes at once on 4 cores held normal frame rates (no fps sample under 30 in any run).

## Checks

- tests/bounty.test.ts: the map (hallsCheck clean, A and B = trash, C = named, E = hard guarding the door, same map for the same day), the board lights after 3 finished delves; tests/halls.test.ts updated (a bounty run now has a map).
- `npm run build && node tools/boardshots.cjs <outDir>`: 320 px, iPhone 15 Pro Max, desktop. PASS 29 Nov. Shot docs/design/shots/notice-board-320.png.

## Open

- Server replay check: built (above); live once migration 0011 is applied and the function deployed. The deed and title "Bountysworn" (banned "-sworn") is renamed **Board Regular** (searched clean on warcraft.wiki.gg + wowpedia; Steve may veto). Saves that earned or wear it are renamed on load (TITLE_RENAMES in sim/hero.ts toTree).
- The Notice Board as a lit building when the hub becomes the town (visuals: lit and cold states).
- Event log `cache_pick` field (Weekly Cache follow-up) still open.
