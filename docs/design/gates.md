# Checkpoint gates, one page

Every "Done when" line of Checkpoints 3-7 (docs/design/vision/vision.md section 9) with its status, the evidence and the date it was last checked. Written 17 Dec 2026 (batch 9 step 9, done with batch 10's results as batch 10 step 9). Refreshed 17 Dec 2026 ~23:30Z by batch 12 step 9 (also batch 11 step 8) on main 3ba1ef5: G1, G2, G3 and G6 pass; G4 (art checks in CI) waits on a workflow-permission prompt; G5 (old sprite code) waits on Steve's answer to sprites-2d.md. No gate fail is without a step, so batch 13 has no gate step to take. The batch 12 panel (project files playtesters/reports/2026-12-17-batch12/SUMMARY.md) found no blockers; its fixes 9a-9c are Key end-screen polish, not gate rows.

**23 Dec 2026 (batch 17 step 12):** only the Checkpoint 6 rows the 20-hour runs answer were checked again. Every other row keeps its own date, and most are older than the foe and card changes of 21-23 Dec.

**The polish bar (18 Dec 2026):** Steve moved cold testers and the closed test to after the game is polished in our own eyes. What that means, line by line, and its scorecard: [polish.md](polish.md) (roadmap batch 14). **Scored again 19 Dec 2026 (batch 15 step 14, main dbe4efb -> c35590b as batch 15 landed): not met.** 28 of 33 lines pass, 4 fail (W1, T2, N1, N2), T4 needs a real phone; W1, N1 and N2 wait on a panel run after batch 15's fixes, T2 is the 30-minute soak (3D geometries grow in the Kiln and Foundry). Every fail is a step of roadmap batch 16 ("What the second scoring found"). (First scoring 18 Dec, batch 14 step 8, main 631fc45: 16 pass, 16 fail.) The "needs cold testers" rows below keep waiting until the scorecard passes (design call, Steve may veto).

Status words: **pass**, **fail**, **needs Steve**, **needs cold testers** (people who have never seen the game, kit in project files playtesters/cold/), **needs real players** (closed test or soft launch). "AI panel" means the Sonnet playtester panel, which stands in for people but doesn't count as a cold tester.

Re-run rule: a tool whose last result is older than its last relevant change is re-run when it takes under 15 minutes. Re-run today: the Kiln fight-budget matrix (seeds 1-6, `PLACES=kiln npx tsx tools/matrix.ts`, 3 minutes). Everything else is quoted from its last run, with its date.

## Checkpoint 3: the Kiln and the first 15 minutes

| Done when | Status | Evidence (last checked) |
|---|---|---|
| 4 of 5 cold testers finish the opening without help, 3 of 5 ask for another run | needs cold testers | Kit ready (playtesters/cold/); the messages are Steve's to send. AI panels finish the opening every time (2026-11-27-cp3-opening, 2026-12-16-batch8) |
| Each tester can say who they are and why they went down | needs cold testers | AI panels: yes (batch 8 panel, 16 Dec) |
| None call it AI-made or cheap, most name $4.99 or more | needs cold testers | AI panel 17 Dec (this batch): nobody called the Seal cheap or a scam; the kid named about $5 as fair |
| The Kiln Mother falls in 60-90 s for both classes at average skill | pass | Batch 12 step 1 (17 Dec): `KILN_SOLO` per class (Lumen per tier) + new `KILN_SOLO_HIT`. km.ts (= matrix.ts playRun), seeds 1-6, boss medians t1/t2/t3: Emberwright 81/78/72, Duskblade 62/71/64 (wins 6/6/6, 6/6/6 and 4/6 or 5/6 at t3); seeds 1-24 Emberwright 66/68/65, wins 22/20/19. Gate `CHECK=1 PLACES=kiln` passes on the refreshed Kiln baseline; openingcheck ALL PASS |
| Cold start: title to play quickly, and a player who taps straight through waits 3.5 s or less after the title shows (roadmap batch 8 step 2, batch 9 step 3) | **pass** (instant taps, 6 runs), pass (reading pace) | 19 Dec (batch 15 step 14, main c35590b, `WAYS=app RUNS=3` twice with nothing else running): PHONE WAIT 3.4 s and 3.1 s median of 3, under the 3.5 s gate; phone part 5.5 s (8.0 s gate). Step 10 saw runs swing 3.5-4.6 s on a busy machine, so run it alone. 19 Dec (batch 15 step 10): floors share their noise (~0.2 s of JS at 4x CPU off the go tap, same pixels); 6 interleaved runs, main ~3.9 s vs ~3.85 s, still fail. Re-run 18 Dec (batch 14 step 8, main 631fc45, `WAYS=app RUNS=3`): phone wait from the title 4.2 s median of 3, phone part 7.0 s (its 8.0 s gate passes); polish.md T1, batch 15 step 10. Before: `tools/coldstart.cjs` (batch 13 step 1, 17 Dec, 390x844, 4x CPU, app way): PHONE WAIT now counts from the title's first frame (design call, Steve may veto). Tapping at once 4.2-5.1 s (3 runs), reading pace 2.3-2.5 s (2 runs). Whole time here 13-24 s is mostly this container's software GPU, so it reads the phone part only. Batch 13 fix 1a (18 Dec, interleaved with the step 1 build, same hour, 4 runs each): tapping at once 4.3-4.6 -> 3.5-4.2 s (go tap's build 2.7-3.0 -> 1.8-2.3 s), reading pace 3.7-4.2 -> 2.0-3.2 s (2 runs; this hour slower). Still over 3.5 s: left are Phaser's create (text fitting, texture uploads), the 3D first frame's shader programs and shadow pass, and the first moving frames |
| A new player's hub shows Play plus no more than 2 buildings | pass | `tools/firsthour.cjs SEAL=1` 60 min seed 7, ALL PASS, never more than 2 new on a screen (batch 10 step 2, 17 Dec) |
| Steve says "I'd pay for this"; the music blind test is decided | needs Steve | Steve's own playthrough |

## Checkpoint 4: five classes worth mastering

| Done when | Status | Evidence (last checked) |
|---|---|---|
| Every class kills the Kiln Mother in 60-90 s at average skill | pass | Same run, seeds 1-6, t1/t2/t3: Emberwright 81/78/72, Duskblade 62/71/64, Bulwark 71/71/65, Lumen 63/60/66, Slagbinder 66/68/77; every cell 4-6 of 6 wins. Seeds 1-24: every class 62-71 s, wins 15-24 of 24 (Bulwark t3 15/24 = room losses, 12/24 on main) |
| The 60% floor holds in the Kiln and the Foundry | pass | CI `fight-budget (kiln)` and `(foundry)` green on every PR (last: #1334, 17 Dec); Kiln t1 all 6/6, Foundry t4 5-6 of 6 (baseline 16 Dec + Kiln re-run 17 Dec) |
| No single Spark in more than 40% of winning builds | pass | `tools/sparkshare.ts`, nothing over 40% after the Conflagration and Thornwall fix (batch 10 step 6, #1333, 17 Dec); balance.md "Spark share in winning builds" |
| 3 of 5 cold testers name their class's verb unprompted | needs cold testers | |

## Checkpoint 5: every launch place feels like a place

| Done when | Status | Evidence (last checked) |
|---|---|---|
| No two places share a trash list | pass | tests/variety.test.ts reads `DUNGEONS` and fails on a shared pack; vitest 1878/1878 on 17 Dec |
| The 60% floor and the fight budgets hold in every place and every tier band | **pass** (budgets in the baseline, one gap in step 3a), pass (floor) | Floor: CI `fight-budget` green in all 12 places (#1334, 17 Dec); lowest share 3/6 vs 5/6 in the Wrackline t13 (60%, on the line, 6 seeds). Budgets: tools/matrix-baseline.json (16 Dec, seeds 1-6) has 8 cells over a ceiling (Hammerdeep t4 Emberwright boss 95 s; Wrackline t13 Emberwright trash 36 s; Lumen's bot party: Pressworks t10 trash 34 / named 57, Strongroom t12 named 60, Smeltery t12 trash 33 / named 61, Flue t12 named 62) and bosses well under 60 s in the Glarewell t7 (23-47), Coldmarrow t10 (13-40), Wrackline t13 (16-43) and Pressworks t10 (48). The gate stops cells getting worse; it doesn't fail cells already outside. **Roadmap G2 and G3** (batch 12 candidate). *17 Dec, batch 12 step 2:* every boss cell 60-90 s except the Hammerdeep t4 Slagbinder party (55 s, step 3); matrix.ts now fails a boss under 60 s. *17 Dec, batch 12 step 3:* **budgets pass in the baseline** (no cell over a ceiling; foe health cut in the Pressworks, Strongroom, Smeltery, Flue and for the Emberwright in the Wrackline). One known gap: the Hammerdeep t4 Slagbinder boss reads 55 s with the tool's party, and 153 s with the Fill party the game really gives a Slagbinder: roadmap batch 12 step 3a. *17 Dec, step 3a (#1358):* gap closed, matrix group cells use the game's `fillClasses`; Hammerdeep t4 boss 61-85 s for every lead, Slagbinder 153 -> 80 s (t5-6 not measured) |
| Every automated art check is green | pass | Batch 12 step 4 (G4): the cheap art checks run on every PR in ci.yml's `art` jobs (every 3D hero and foe pixel frame, the flat and 2D delve, the 600-foe stress), the draw-call sweep (96 at 320x568, all 12 places) runs nightly in art-nightly.yml; all green locally (main d9f78dd, 17 Dec). Where each tool runs and its time: [docs/store/README.md](../store/README.md) "Art checks: where each runs". a11yshots (~6 min) stays thread-only |
| The old sprite code is gone | **fail, needs Steve** | client/textures.ts (6,079 lines) is still the 2D look, and the 3D look borrowed about 21 of its pictures (every place's vents, rafts, pillars, The Taster, Slaglings, the world boss portrait) until batch 13 step 6 (18 Dec) gave the 3D look its own; the 2D look still uses textures.ts. One page and the question for Steve: [sprites-2d.md](sprites-2d.md) (batch 12 step 8, 17 Dec). Nothing is removed until he answers |
| A cold tester names each place from one screenshot | needs cold testers | AI panel: place-naming rerun 8 (17 Dec), 137 of 144 right; the Crucible trash room fixed by 1e (11 of 12) |

## Checkpoint 6: the whole game loop

| Done when | Status | Evidence (last checked) |
|---|---|---|
| A fresh save reaches hour 5 and the hub never shows more than Play plus 2 new items | pass | 5-hour re-run step 6d (15 Dec, project files horders/design/hours-1-5/6d-rerun/): script PASS; 20-hour run (batch 9 fix 2a, 17 Dec). **Again 23 Dec (batch 17 step 12, main 072a5d9): three 20-hour runs, seeds 7, 8 and 10, never more than 2 new things on a screen** |
| Twenty hours hold up: a first every hour to hour 10, no three delves in a row with nothing visibly better, Key wins 55-75% in hours 14-20 (roadmap bar, not a vision line) | **fail** | 23 Dec (batch 17 step 12, main 072a5d9, [loot-chase.md](loot-chase.md) section 35), seeds 7 / 8 / 10: a first in every hour to 20 (pass); 4 / 1 / 1 such stretches (fail); Key wins 66% / 54% / 75%, 65% together (seed 8 one win short). Rows 12a-12c. **Again the same day with Mirror Ward capped (step 12a, section 37), seeds 7 / 8 / 1007: still fail.** 2 / 2 / 0 stretches; Key wins 84% / 71% / 76%, 77% together, now over the band. Row 12e. **Again on main f59facc (step 12c, section 42), same seeds: still fail, on the early hours.** Key wins 69% / 74% / 70% (pass); after hour 13 0 / 0 / 1 stretches, allowed there; before it 0 / 3 / 1 (row 12g); no first in hour 9 on seed 8 and hour 10 on 1007 (row 12h). **Again with Refire open from tier 15 (step 12g, section 43), same seeds:** a first in every hour to 10 (pass), Key wins 76% / 74% / 74%, 75% together (pass), no stretch before hour 13; **still fail** by the letter on seed 8's two after it (three before a counting fix), which step 12i's call allows (section 44) |
| Every old save loads with nothing lost | pass | tests/real-saves.test.ts, all 86 real hero files (batch 8 step 6, 16 Dec); in vitest 17 Dec |
| The loss screen is never empty | pass | `tools/firsthour.cjs` fails a loss screen showing only embers (no Grit, best try or other line); ALL PASS with `SEAL=1` (batch 10 step 2, 17 Dec); tests/hurtrecap.test.ts and tests/best-try.test.ts in vitest (17 Dec). 23 Dec: 244 losses in three 20-hour runs, none empty |
| A Quick Delve takes 3 to 5 minutes | **pass** | `tools/quickreal.cjs` (batch 12 step 5, 17 Dec): 30 runs in the built game at normal speed, from the tap on the Notice Board to the end screen, with reading paces for the sheet (10 s), each Spark pick (4 s) and the end screen (15 s): **real median 3:29**, 25/30 inside 3-5 min, 29/30 won. Game time alone (`tools/quicklength.ts`, 90 runs) is 2:41; menus, picks, hit-stop and the end screen add about 48 s. Was roadmap G6 |

## Checkpoint 7: closed test with the real purchase

| Done when | Status | Evidence (last checked) |
|---|---|---|
| At least 90% finish the tutorial, at least 40% reach the First Seal | needs real players | Event log ready (migration 0010 applied 29 Nov); weekly report section 7 buy rate (batch 10 step 5). Bot: Seal at 47.6 min from a fresh save (batch 10 step 2) |
| At least 40% day-1 and 15% day-7 return | needs real players | weekly report |
| At least 99.5% crash-free sessions | needs real players | `tools/soakcheck.cjs` 30-minute soak flat (batch 8, #1298 merged 17 Dec) is the only proxy |
| Purchase and restore pass on both stores | needs Steve | Built and passing on the fake store: client/seal.ts (step 4), seal-verify written (step 5, migration 0013 not applied), screens wired (step 9, #1338), `STORE=fake tools/firstsealshots.cjs` ALL PASS 17 Dec, AI panel bought and restored. Needs Steve's store accounts and the `horders.seal` product, then 0013, 4 secrets and the seal-verify deploy in that order (closed-test.md C10) |
| No class wins less than 60% as often as the best class, using human data | needs real players | Bot floor passes (above) |

## Needs Steve
1. Send the cold-tester messages (playtesters/cold/): Checkpoints 3, 4 and 5 wait on 5 cold testers.
2. Store accounts and the `horders.seal` product on each store; then apply migration 0013, add the 4 secrets and deploy seal-verify (closed-test.md C10).
3. His own playthrough ("I'd pay for this") and the music blind test.
4. Approve or refuse removing the 2D sprite set (vision section 10): the one-page question and a decision card went to him 17 Dec ([sprites-2d.md](sprites-2d.md), recommended: decide after the closed test, port the borrowed pictures now).
This matches the roadmap's "Still only Steve" lists (store accounts, cold testers, songs, Quick Delve check), plus item 4, which no list had yet.
