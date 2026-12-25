# The top ten: what we have, what they have, how ours gets better (11 Dec 2026)

Game design team, from the research write-up "what players love in this year's top survivors-likes" (Claude Doc https://claude.ai/artifact/2DCTm4TYPmWCoMiL8Hb5sS, 14 games, 85%+ on Steam or 4.6+ stars on phones). Steve, 11 Dec 2026: "i'd work on all the best parts, and polishing as much as possible ... then a game design team works on the features, working through them, what we have and what they have and how we can make ours better, and then hands it to the engineering team to build."

All ten go in. The ordered engineering steps are in [roadmap.md](roadmap.md), section "1.0: the top ten (11 Dec 2026)". Two items are already being built in their own threads and are **not** repeated here: every room is a fight (room skipping, horders-room-skipping) and Restless bosses (the anti-kite v2 rule in teams/classes.md). The art step is done separately (art direction "fired clay, one hand", PR #1031).

Rules every step keeps: keep it simple (one rule over several), no switches, every new name searched for WoW clashes and approved by Steve, every player-facing line approved by Steve, smallest balance grid that answers the question, gate CHECK=1 passes, deploy only on Steve's command.

---

## 1. Sparks that fuse

**What we have (main 29f29a0):** 8 Sparks per class, 5 plain and 3 play-changing, one play-changer per delve (`sim/content/emberwright.ts`, SPARKS). A plain Spark at its last rank is Maxed and adds +5% damage (`MAXED_SPARK`, line 151). Blueprints add Sparks to the pool. No Fusions: the 27 Nov plan said "Fusions later" and the Blueprints spec held them for event-log data (horders-blueprints).

**What they have:** BALL x PIT fuses two balls into a new one, its most praised system. Vampire Survivors-style evolutions (weapon + passive at max) and Hades II duo boons make two picks into a third. Megabonk's complaint is that combinations need a wiki.

**Ours, better:**
- A **Fusion** is a ninth kind of card. It shows in the draft once you hold both of its parts, and taking it merges them into one stronger Spark that frees nothing and costs nothing else. One rule, no new screen.
- **The recipe is on the card.** Every Spark card that is half of a Fusion says "Fuses with X" (and greys it out until you have X). No wiki needed, which fixes Megabonk's complaint and BALL x PIT's "let it play itself" risk, since a Fusion always changes what a pressed ability does, never adds an auto-fire.
- **Two Fusions per class at launch (10 in all)**, hand-picked by design, each from one plain Spark plus one play-changer, so a Fusion is reachable every delve. Blueprints then add more Fusions (the roadmap already lists Fusion Blueprints).
- Event-log data no longer blocks this. It re-tunes picks after launch; it doesn't choose the first ten.
- **Gate:** no Spark and no Fusion in more than 40% of winning builds (existing CP4 gate); bots reach a Fusion in 20-70% of delves (built 11 Dec for all five classes: 50-70%, see [fusions.md](fusions.md)).

## 2. Bosses that are fair positioning puzzles

**What we have:** every boss threat has a tell in a reserved colour and shape and a melee answer (pillar 2, docs/design/melee-answers.md); no touch damage; the danger ring (#931); boss rush at out-of-reach heroes (#1027); Restless coming in its own thread. But **the first boss players meet has a long invulnerable phase**: the Kiln Mother can't be hit at all through stage 2 (`sim/world.ts` 8043-8045, `kmStage === 2` returns before damage), and stage 2 runs about 17-29 s (horders-cp3-kiln-mother). No rule caps how much of a hero's health one boss move can take.

**What they have:** Rabbit and Steel (97%) builds every boss from stack, spread, soak and interrupt, each in a clear shape. Shape of Dreams and Sephiria's top complaints are "boss invincibility" and "unfair" bosses.

**Ours, better:**
- **A boss is always hittable.** Where a stage hides the boss (the Kiln Mother inside the kiln), hits on what you must break (the bellows) also hurt her, so damage is never wasted. A unit test fails any launch boss that is unhittable for more than 3 s.
- **No move takes more than 40% of a hero's health** at the tier's average gear, except the visible enrage (Boil-over). A test reads every boss move's damage at its unlock tier.
- **One together-or-apart move per launch boss** in our existing shapes: a gold ring with chevrons that splits its damage across everyone standing in it (stack), or a mark on each hero that hurts anyone near them (spread). Solo, the stack ring is one ring you stand in and the spread mark just asks you to step away from the boss's adds. That gives our bosses Rabbit and Steel's raid feel in a 60-90 s fight, which none of the survivors-likes has.

**Built (steps 9-10, 11 Dec 2026): together-or-apart moves.** Numbers in `TOGETHER` (sim/world.ts); one move per launch boss on its own clock (first 8 s after she appears, then every 21 s). The clock keeps running, but the move waits while she Cracks or casts, while any gold circle is up, in the Kiln Mother's kiln stage and (Aunt Ebb) while the Ebb warns or pulls or is under 5 s off, so it comes as soon as she is free. Never in the opening fight or its rematch (tuned to be lost, then won).

| Boss | Move | Kind |
|---|---|---|
| The Kiln Mother (remade fight) | Hot Mark | spread |
| The Dowager Bellows | Heavy Draught | stack |
| The Glass Heir | Lens Focus | stack |
| The Banked Queen | Cinder Mark | spread |
| Aunt Ebb | Spring Tide | stack |
| The Iron Uncle | Red Iron | spread |
| Cousin Stamp (Pressworks) | Hot Blanks | spread |
| Cousin Fork (Ashvents) | Split Flame | spread |
| Grandmother Slag (Crucible raid) | Full Ladle | stack |
| Uncle Glut (Strongroom raid) | Spat Coals | spread |
| The Colossus (Smeltery raid) | Slag Spatter | spread (8% a burst) |
| The Furnace Regent (Flue raid) | Ash Writ | spread |

The last six came the same day (thread "Add party moves to Cousins and raid bosses"), every 30 s (their kits are busier). Raid bosses have no Fury, so `RAID_TOGETHER` lets them in and their spawn starts the clock; Uncle Glut waits while a hero is swallowed or he breathes in. Gold rings cost wins where bots are busy elsewhere: as a stack Cousin Fork won 7/12 at Ashvents 7 (12/12 on main) and the Colossus's rings were made 8 times in 23, so both spread; Grandmother Slag stacks (her Cinder Marks already spread). Checks (4-bot party, average skill, probe /mnt/project-files/horders/design/together/tgr.ts), wins new vs main on seeds 1-12: Ashvents 7 12/12 vs 12/12, Pressworks 10 12/12 vs 12/12, Crucible 8 8/12 vs 9/12, Strongroom 9 6/12 vs 5/12, Flue 11 9/12 vs 5/12; Smeltery 10 seeds 1-24 at 8% a burst 14/24 vs 15/24 (12% gave 12/24). Won boss fight medians 43-78 s (main 39-83 s; Flue 53 vs 39 s, but over 9 wins vs 5). Names searched on warcraft.wiki.gg (exact phrase): 0 hits each ("Ingot Drop" had 2, not used).

Rulings made while building it:
- **Damage is a share of each hero's max health**, so the 40% rule holds at every tier by construction (`TOGETHER.cap`; a test checks every share). Boil-over still applies on top, as for every hit; a raid's own hit share (`RAID_BOSS.hit`, up to 5.5x) is taken back out (`tgScale`), or a 12% burst would be 66% in the Smeltery.
- **Stack:** a gold ring (the "stand here" sign, the soak drawing every gold circle uses) 150 px from a random living hero, square to the boss, so her pulls and pushes don't carry you off it; it lands in 4 s. Its 60% is split among the heroes inside (2 in: 30% each, 4 in: 15%); alone, standing in it costs 10%. Fewer than 2 inside (nobody, alone) and every hero takes 30%.
- **Spread:** a red mark the size of its burst (85 px) round every living hero, a clock closing round the feet; it bursts in 4 s. Each hero takes 12% for every burst it stands in (its own included, capped at 40%); alone the burst is 8%. Every foe but the boss caught in a burst is healed 10% of its health, so alone the answer is to step away from her adds (the Glarewell's Brand rule). The boss herself is never fed, so melee can stay on her.
- **Bots:** the gold ring pulls harder than other soaks (1.0 vs 0.6 of skill); a marked bot steps away from other heroes (2 x 85 + 30 px) and from every foe but the boss.
- **Names** searched on warcraft.wiki.gg (exact phrase): Hot Mark, Heavy Draught, Lens Focus, Cinder Mark, Spring Tide 0 hits; Red Iron 1 prose hit. Steve may veto any name.
- Check (average-skill bots, seeds 1-10, all 5 classes, tools/matrix.ts playRun; probes /mnt/project-files/horders/design/together/tg.ts and tgseen.ts): Kiln t2, Foundry t4 (hero-t4), Glarewell t7 (hero-t6), Coldmarrow t10 (hero-t10), Wrackline t13 (hero-t13), Hammerdeep t4 (hero-t4, a party). Wins 298/300 vs main 299/300 (Hammerdeep Emberwright and Lumen 9/10, main had Bulwark 9/10). Boss medians mostly within 5 s of main (largest: Glarewell Bulwark 29 vs 37, Foundry Duskblade 43 vs 46). **The move came in all 298 boss fights.** Solo bots made the ring 78% of the time (Wrackline Duskblade/Bulwark lowest, 8-9 of 13-14). In the Hammerdeep party 72% of hero-bursts caught no ally, 20% one, 8% two or more (worst 40%, at the cap). Gate `CHECK=1 npx tsx tools/matrix.ts`: pass. Shots (3D, 390x844, tools/togethershots.cjs): /mnt/project-files/horders/design/together/phone-ring-maelra.png, phone-mark-nhevra.png.

## 3. Never play alone

**What we have:** "Fill with bots" in the Hammerdeep and Ashvents (docs/design/botfill.md), with the guardrails Steve asked for (bots at 80% gear, 40% of in-run drops). Solo places are solo on purpose (class mastery, tuned alone). The raid needs four real heroes (`botFillBlocker`). Co-op is by link code.

**What they have:** Absolum "feels a bit lonely in singleplayer", Spell Brigade solo "nowhere near as fun": the most repeated co-op complaints. Shape of Dreams is praised as "amazing on solo, exceptional on coop".

**Ours, better:**
- **Party places always offer the bot party in one tap**, before the link-code option, and the launch raid (the Strongroom) takes bots too, with the same guardrails (bots keep it from becoming a farm). The raid's triple world-boss credit stays for real-hero parties only.
- **Bots call their moves** with short pings on screen (an icon over the bot, no text to approve): taunting, healing, interrupting, low health. It makes the party read as people, cheaply.
- **Solo places stay solo.** Their balance is the class-mastery game and tuning them for a party would double every grid. The store pitch leads with "your party is always there" because every group place and the raid can be played alone with bots.
- **Built (step 12, part 1, 11 Dec 2026):** the Strongroom takes bots (`BOT_FILL.raids`), a bot-filled raid counts once toward the world boss (`raidCountsTriple(..., bots)`), and Fill with bots is on by default for a hero alone, above the invite line (a host still opts in). Rulings: only the Strongroom (the launch raid), not the Crucible, Smeltery or Flue, which were never measured with bots; the Pressworks stays real heroes only (taking turns). Check (botfill.md "The Strongroom takes bots"): tier 9, 20 seeds, reference gear: bot fills 7-15 of 20 against the real party's 11; loot per minute under the best solo place in every cell. Part 2 is the bot pings (taunt, heal, interrupt, low health).
- Quick match (join any open party) needs a server lobby: a Supabase migration and Steve's yes. It is on the list for Checkpoint 7, not before.

## 4. Never lose a run

**What we have:** solo pause and resume replays a closed delve from saved inputs (#910, `client/resume.ts`), but **not** the opening or online co-op (`client/main.ts` ~398). A dropped co-op guest can take their hero back mid-delve (`client/net/coop.ts` 36, 118-120). Cloud saves on Supabase, with a link code to share one hero across browser and Home Screen app (#865).

**What they have:** lost progress, a crash on the boss kill (DRG: Survivor, "almost 50% crash rate as soon as you beat the final boss") and no phone/iPad sync are the top 1-2 star themes on every phone game checked.

**Ours, better:**
- **The opening resumes too**, so a first-time player who switches apps never starts the tutorial over.
- **A boss-kill soak test in CI**: every launch boss killed in the real 3D build at phone size, 3 seeds each, fails on any console error or a frame over 250 ms. The kill moment (loot, Blueprint sting, end screen, save) is where DRG: Survivor broke.
- **A co-op rejoin test in CI**: two headless clients, the guest drops at the boss and comes back.
- Sign in with Apple and Google, so a save moves to a new phone without a code, waits for the store accounts (Checkpoint 7, Steve).

**Built (step 7, part 1, 11 Dec 2026):** the opening resumes. `client/main.ts` startRun now logs every solo delve's inputs, the opening and its rematch included (their options carry `firstDelve` and `rematch`, so a replay rebuilds the same World). Closing the page or switching apps mid-opening comes back paused where it was. Quitting from the pause menu still sends the opening back to the title (opening.md rule 6) and now clears the save, so a reload can't bring a quit opening back. Checks: `tests/runlog.test.ts` replays opening fight 1 and the rematch exactly; `OPENING=1 node tools/resumecheck.cjs` (fresh save, wake screen, reload while running and in a Spark draft, then Quit + reload lands on the wake screen) passes, and times out on main because the reload opens the title. Left for part 2-3: the boss-kill soak test and the co-op rejoin test in CI.

**Built (step 7, parts 2-3, 12 Dec 2026; batch step 2):** both checks run in CI from npm's `postbuild` step (`tools/neverlose.cjs`; only in the GitHub workflow named CI, so no file under .github changed; Playwright 1.63.0 is a devDependency). `tools/bosskillcheck.cjs` kills every launch boss in the 3D build at 390x844, seeds 1-3, three at a time, and fails on a page or console error, a run not won, banked and saved, a leftover resume save, or a frame in the kill window (boss at 8% to 3 s after the end screen) over 250 ms and over 3x the window's median frame (CI has no GPU: software WebGL draws every phone frame in about 150 ms, so a flat 250 ms would fail ordinary frames). `tools/cooprejoincheck.cjs --at-boss` cuts the guest's link during the Kiln Mother fight; the guest rejoins as its own hero and both screens end on the kill. Local run: 18 of 18 kills, median frame 150 ms, worst 250 ms (limit 450), rejoin in 468 ms; both side by side in 5 min 14 s.

## 5. Price

**What we have:** the roadmap recommends free to download plus one **$5.99** unlock ($3.99 launch week), decided at Checkpoint 7. The free part: the opening, Kiln tiers 1-3, two classes, Quick Delve, co-op.

**What they have:** BALL x PIT, DRG: Survivor and 9 Kings all charge about **$9.99** after a free slice and rate 4.8-4.9. A DRG buyer: "the trial really doesn't show how deep the progression system goes".

**Ours, better (design ruling, final call at Checkpoint 7):** the recommendation changes to **$7.99, tested against $9.99**, no ads, never sell power. The free part must show depth: the Kiln Mother (already in it), one guaranteed Treasure drop by the end of Kiln tier 3, and the Foundry's door visible and locked. No engineering until Checkpoint 7, except the guaranteed Treasure, which is a loot rule and goes in step 11.

**Built (step 11, part 4, 11 Dec 2026): the guaranteed Treasure.** The first clear of a tier now floors the boss's item at Epic from tier 3 (was tier 4; `FIRST_CLEAR_LADDER`, sim/world.ts). Only the Kiln opens at tier 3 and every Kiln Epic is a Kiln Treasure, so the tier 3 Kiln Mother always drops one (tests/loot.test.ts checks all 5 classes; the test fails on the old ladder). Rule and reasoning in treasures.md, "Changed 11 Dec 2026".

## 6. Rooms with a job

**What we have:** every room is a fight. The Kiln run has a fork: a hard door (named fight, extra rare roll) or an easy door (a trash pack, extra Spark) (`sim/halls.ts` 50, 152-154). No escort, defend or carry rooms anywhere.

**What they have:** DRG: Survivor's objective missions are its most praised twist ("a fantastic twist", PC Gamer 90). Spell Brigade's mini objectives set it apart.

**Ours, better:**
- **The easy door becomes a job room.** It still pays the extra Spark. Three jobs, one rule each, all from the world (we steal fire and carry it home):
  - **Carry the ember:** an ember lies in the room; whoever holds it moves at 70% and can't auto-attack; set it in the far brazier while the room's pack hunts the carrier.
  - **Hold the hearth:** keep a brazier lit for 25 s; foes that reach it put it out bit by bit.
  - **Break the seals:** three Court seals cast a slow blue ward; break all three before any finishes.
- Each place picks the job that fits it (the Kiln carries, the Wrackline holds a lantern against the tide, the Glarewell breaks seals) and rolls one of its jobs per delve.
- Jobs are fights with a twist, so they keep the "every room is a fight" rule. Bots learn each job before it ships (a job a bot can't do fails the gate).

**Built (step 4, 11 Dec 2026): Carry the ember.** Rulings made while building it (numbers in `EMBER_JOB`, sim/world.ts, and `EMBER_SPOTS`, sim/halls.ts):
- **Four embers, not one.** One ember took 10-15 s, under the 25-45 s budget; four (one by the near door, off the way in since batch 16 step 5zzzi, the rest out to the sides) put the room at 21-31 s on average.
- **The Hounds keep coming** while an ember is out: one from the rim every 8 s, none while 4 of the room's foes stand. Without them a player clears the pack with full damage and then walks the embers unopposed.
- **The room clears on the last ember, not on kills.** The brazier flares and every foe left in the room burns away.
- Walking over an ember picks it up (since batch 16 step 5zzzzo only in a lull: with 2 or more of the room's foes within 320, stay on it for 1 s); there is no drop button. A carrier who falls drops it where they stood. In co-op each hero carries one at a time and the room's foes go for the nearest carrier.
- Bots fight first while 2 or more of the room's foes stand within 320, then carry. Rushing the embers with the pack alive lost 3-4 of 10 Emberwright runs.
- Check (Kiln t2, easy door, average skill, 20 seeds): the room was done in 20 of 20 runs for every class, averaging 21-31 s (Lumen slowest, max 52 s). Wins matched main (Emberwright 18/20 on both). Probe: /mnt/project-files/horders/design/ember-job/emberprobe.ts.

**Built (step 11, part 1, 11 Dec 2026): Hold the hearth.** Numbers in `HEARTH_JOB` (sim/world.ts); the roll is `JOB_ROLL`/`jobRoll` (sim/halls.ts).
- **The Kiln rolls its job per delve** (ember or hearth, from the map seed) until the other places get job rooms. Only the Kiln run has an easy door today, so this is the one place a new job can show.
- **The brazier stands in the room's middle** and starts lit. Hold it lit for 25 s; the room clears when the clock is full (the brazier roars and the room's foes burn away), not on kills.
- **Dousers.** The room's own pack fights as usual. Every 3.5 s a Hound comes in from the rim (none while 5 of the room's foes stand) and runs for the brazier, not for you, until a hero is within 130 of it. At the bowl it smothers the fire (0.25 of it a second each).
- **"Bit by bit":** at 0 the fire is out and the clock stops (kept, not reset). A hero standing within 90 of the bowl with no Douser at it brings it back (0.4 a second). The floor ring round the bowl fills as the clock runs.
- Bots walk back to the bowl when more than 150 from it with at most one foe close, and always when a Douser is at it or the fire is out.
- Check (Kiln t2, easy door forced to the hearth, average skill, seeds 2-11, all 5 classes): room done 10/10 for every class in 25-32 s; the fire went out for Emberwright (4 times) and Lumen (5), never for the others. Wins: same as the ember room except Emberwright seed 9 (19/20 over seeds 2-21 vs 20/20). Probe: /mnt/project-files/horders/design/hearth-job/jobprobe.ts (JOB, HJ=key=value tunes HEARTH_JOB).

**Built (step 11, part 2, 11 Dec 2026): Break the seals.** Numbers in `SEAL_JOB` (sim/world.ts); spots in `SEAL_SPOTS` (sim/halls.ts); the foe is `courtSeal` (sim/content/enemies.ts).
- **The Kiln now rolls one of three jobs** (ember, hearth, seals) for its easy door. Seeds 2/4/6 roll ember/hearth/seals (used by the shot tools).
- **Three Court Seals** stand in a wide triangle round the room's middle (0.58 of its radius, one toward the far door). They never move or hit. Each casts **Court Ward** for 22 s, shown on its cast bar in the can't-stop colour; a stun doesn't hold it. A finished Ward shields every foe left in the room (the seals too) for half its health and the seal starts again. Breaking the last seal strips every ward in the room.
- **The room clears as any room does**: when its pack and its seals are all down. It still pays the easy door's Spark.
- **Seal health:** 1.5 x a Wall Crack's sheet health, at the trash pack's KILNTRASH share. Hits go to a seal in reach first (bladeTarget counts it 120 closer, nearestEnemies 0.3 of its distance).
- **Bots** walk into reach of the seal whose Ward is furthest along while at most 2 other foes are close, and always once a Ward is past 55%.
- **Look:** pixel art seal (client/hd2d/seal48.ts, 2D sheet in client/textures.ts) and a rune circle under each seal that grows as its Ward comes (client/propart.ts paWard). The Ward's blue is muted frost (ACCENTS.coldmarrow), never the Interrupt blue, because nothing stops it.
- Check (Kiln t2, easy door forced to the seals, average skill): seeds 2-11, room done 10/10 every class, avg Bulwark 16 s, Cutwick 15 s, Slagbinder 23 s, Emberwright 25 s, Lumen 35 s; a Ward landed in 0/0/3/2/4 of 10 runs. Seeds 2-21: Emberwright 19/20 wins (seed 9, which the hearth also loses), Lumen 20/20. Probe: /mnt/project-files/horders/design/seal-job/sealprobe.ts (JOB, SJ=key=value tunes SEAL_JOB).

**Built (step 11, part 3, 11 Dec 2026): a job room in every solo place.** The roll is `JOB_ROLL` (sim/halls.ts); the rim runners `JOB_RUNNER` (sim/world.ts).
- **Each place rolls one of two jobs that fit it:** the Foundry carries embers to its forge or holds it lit; the Glarewell breaks seals or carries light; the Coldmarrow keeps a coal fire lit or carries embers; the Wrackline holds its light against the tide or breaks seals. The Kiln keeps all three on its easy door.
- **Where:** these places have no fork, so the job goes on a main-path trash room: B's room, or A's when B is the named gate (tier 4 and up, about half the delves). It pays as the trash room it replaces (no extra Spark: there's no easier door to pay for). The brazier's far doorway is the one on toward the boss, never a side room's. Group places (the Hammerdeep and the others), raids, Quick Delve and the opening have none.
- **Runners are the place's own:** Inkpots in the Glarewell, Rimehounds in the Coldmarrow, Shoal Lurkers in the Wrackline (each place's Brood foe). The Foundry keeps the Hound, as its Brood does: its Kettle (an elite with 520 health) as a Douser cost a t4 Emberwright 8 of 20 hearth rooms.
- **Outside the Kiln** the hearth sends no Douser while 4 of the room's foes stand (5 in the Kiln: Foundry t4 Emberwright fell in 4-8 of 20 rooms at 5, 0-1 at 4), and a seal has 1x a Wall Crack's health, not 1.5x (Wrackline t13 Lumen took 75 s at 1.5, 45 s at 1).
- **Fixed on the way:** a job's last burn went through the damage path, so a Glass Warden's Mirror Ward threw 546 damage back at the hero and killed them (now the burned foes just fall); and a Wrackline raft could start on a seal (the seals now stand before the rafts settle, as rifts do).
- **The fight-budget gate** leaves job rooms out of its trash median (they keep the 25-45 s job budget; a hearth holds 25 s by rule). That left the Glarewell and Wrackline trash medians on fewer, first-room fights (Emberwright 34 s and 31 s on the gate's 6 seeds; on 20 seeds the Glarewell's first room is 28 s, as on main), so their baseline cells were refreshed.
- Check (average bot, each place at its entry tier with the matrix hero files, seeds 1-20, jobs as rolled): job room done 20/20 for every class in every place, averages 20-38 s (slowest single rooms: Glarewell seals Emberwright 94 s, Wrackline seals Lumen 74 s). Wins 20/20 except Emberwright 19/20 in the Coldmarrow (seed 13: the bot stood at a cross room's corner block after the door guard until the time ran out, not a death) and in the Glarewell (seed 9, a named fight). Probe: /mnt/project-files/horders/design/job-places/jobplaces.ts (PLACE, T, HERO, JOB, TUNE, JR). Shots: tools/jobplacesshots.cjs -> design/job-places/.

## 7. A gamble moment each delve

**What we have:** the fork (a choice with known payouts), one Relic pick of 2 after the door guard. No unknown-result moment and no push-your-luck. Run embers are kept on a loss (#909).

**What they have:** Megabonk's shrines and chests ("pulling the lever", "gambling for weird objects that make the numbers go up"). Deadly Days: Roadtrip's stay-longer-for-more is praised.

**Ours, better:**
- **The Sealed Jar:** one per delve, in a cleared room. Break it for one of: a Spark pick, a Relic swap, double run embers, or a Cracked Jar (a small bad Omen for the rest of the run, but the boss chest rolls one rarity higher). Odds shown on a long press, never hidden. Cracked is the chance you take.
- **The Deeper Door:** after the boss falls, a door opens to one more hard room at +1 tier. Win: an extra Rare-or-better roll and double run embers. Lose: you keep the boss's loot but run embers are halved. Leave instead: you keep everything. A real stake, chosen with the loot in view.
- Both are one-tap choices with one rule each. Neither appears in the opening or the ease-in delves 2-3.

**Built (step 6, the Deeper Door, 11 Dec):** sim `DEEPER` / `World.goDeeper` (sim/world.ts), stake `DEEPER_EMBERS` / `applyDeeper` (sim/hero.ts), end-screen card `deeperCard` (client/ui.ts), wiring in client/main.ts. Rulings:
- The run is banked first (applyRun as usual); the door is a card on the won end screen: Go deeper or Leave. Same World goes on, so the hero keeps its level, Sparks, Relic and gear.
- Open only on a won solo delve of a solo place on the map: not the opening, the ease-in, a Quick Delve, a key run, a party or a raid. Bots never take it, so the balance grids can't move (the sim before the door is untouched).
- The room: one of the place's hard fights the run didn't meet, at tier +1, in the boss's open room, at full health, with no floor blocks, events or stirs.
- Its heat (DEEPER.heat): from 45 s a red ring rolls through the room every 2.5 s, 5% of max health +4% each time (a roll gets through one). It's there because the average bot dodged every mark and won 100% even at 1.5x foe damage; only a clock makes it a stake.
- Stake: going in pays half the run's carried embers at once (so closing the page in the room is a fall). Win: the stake back plus the carried embers again (x2 in all) and one Elite-table item at Rare or better. Fall: the half is gone, everything else stays.
- Check (avg bot, Kiln t3, seeds 1-10): door won Ember 9/9, Bulwark 10/10, Cutwick 9/10, Slagbinder 10/10, Lumen 5/10 (slow kills on the Crock and its Censers; 49-109 s). Foundry t5 Lumen 2/6. Open: whether Lumen needs a later heat; probe /mnt/project-files/horders/design/deeper-door/deeperprobe.ts.

**Built (step 5, the Sealed Jar, 11 Dec 2026).** Rulings made while building (sim/content/sealedjar.ts):
- **Where:** at the door guard's spot, shown once the guard falls, so a Relic is already held (the swap is a real swap) and the choice is made with the boss in view. One per delve.
- **How you break it:** stand on it for 1 s; walk on to the boss door to leave it sealed. No new button, and it works the same with touch and keys.
- **Odds:** Spark 30%, Relic swap 20%, Embers x2 30%, Cracked 20% ("Bad Omen + loot" on the sign since batch 19 step 5). They are printed on the jar's sign the whole time it waits, rather than behind a long press (never hidden, and nothing to discover).
- **Relic swap:** the held Relic is dealt first as "Keep your Relic", plus 2 others; swapping off Spare Wick or Kiln Wash takes their health change back off.
- **Cracked:** adds one Omen that bites in a boss fight (Volatile Ground, Quickened, Twice Fired or Warded; the first not already on), without the Omen's usual loot luck; the boss's item rolls one rarity higher (capped at Mythic).
- **Embers x2:** the run's embers carried home double, win or loss (after Deep Pocket).
- **Not in:** the opening, a save's 2nd and 3rd delve, Quick Delve (same run for everyone, server replay), party runs (who would it be for). The roll uses its own stream, so a jar left sealed changes nothing else.
- **Bots** always break it. Check, Kiln t3, average skill, seeds 1-40, main -> new: Bulwark 40/40 -> 40/40, Emberwright 35/40 -> 36/40; results Spark 13-14, Embers 9, Relic 9, Cracked 8 (all four seen); CHECK=1 gate pass.
- Grey box art (a clay jar with a wax seal and a fill ring; shards once broken), new text lines (Steve may veto). Shots: tools/jarshots.cjs.

## 8. After launch

**What we have:** seasons off at launch; Season 1 about 6 weeks after; "new places and raids after launch may be small paid packs".

**What they have:** BALL x PIT's $6.99 pack after three free updates is praised. DRG: Survivor's $9.99 single-class pack and its cosmetics pop-up drew complaints.

**Ours, better (design ruling, plan only):** free updates first (Season 1 and 2 free). Then one dense **$4.99-$6.99 pack** of places and bosses (the Ashvents, the Pressworks and a raid, re-glazed with their own foes). A $2.99-$4.99 supporter pack on a store screen in the Forge, never a pop-up. **Never sell a class or power.** No engineering before launch.

## 9. Say the music is made with Suno, up front

**What we have:** Steve keeps the Suno songs (11 Dec). docs/design/made-with-ai.md has an honest answer that names the music. There is no credits screen in the game, and pillar 5 still says "no AI music generators in new assets", which Steve's call overrides.

**What they have:** The Binding of Isaac's recent reviews fell to 8% positive in Nov 2026 after players found undisclosed Suno tracks. In a 2026 poll of about 3,800 Steam players, 8% would not buy with an AI disclosure; being found out is what players punish.

**Ours, better:** a **Credits** screen in Settings and a line on the title screen's first load: "Music by Steve Glanz, made with Suno, an AI music tool." Any line about the art must match the art direction as built (free sprite packs re-glazed by hand since PR #1031), so it is written then, not now. The same line goes in every store listing's description and Apple's and Google's AI questions. Pillar 5's wording is fixed to match Steve's call. Steve approves the exact line.
- **Built (step 8, 11 Dec 2026; landed when Steve asked that nothing wait on him, and still right for his 18 Suno Pro songs in #1100):** `MUSIC_CREDIT` in client/settings.ts shows in Settings > Credits (a fold under How to play, with the art credit that moved there), in the pause menu's Settings, and, until 24 Dec 2026, at the foot of the first-load title (Steve moved it off: two of three testers said it made them look for what else is generated). Store full description gets a CREDITS paragraph (docs/store/listing.md); roadmap pillar 5 now matches Steve's call. Suno's terms (checked 11 Dec 2026: help.suno.com/en/articles/9601665 edited 3 Sep 2026, suno.com/legal/terms effective 3 Sep 2026) require no credit on a paid plan; commercial rights need the song downloaded while subscribed, and the terms forbid removing any watermark or metadata Suno adds to a download.

## 10. Boss Rush and opt-in hard rules

**What we have:** Delver's Keys (Mythic+ style): each key level adds Omens in the week's order and 6% health (docs/design/keys.md). Tiers add a rule each from tier 3. Players can't pick which hard rule they take. No Boss Rush.

**What they have:** Yet Another Zombie Survivors (94%) added Torments (opt-in hard rules) and a Boss Rush at 1.0, and reviewers say both change how you play.

**Ours, better:**
- **Dares:** on the delve screen (from Kiln tier 3 won), turn on any of the 8 Omens for one run; each adds +10% loot luck and is shown on the end screen and the mastery card. Keys stay the ladder; Dares are a menu.
  - **Built (step 13, 11 Dec 2026):** sim/content/dares.ts (DARE_TUNING: opens at maxTier 4, +10% luck each, added to the Omen luck sum). WorldOptions.dares adds the picked Omens to World.omens after the tier's and the world boss's; an Omen the run already carries can't be dared (shown "This week", locked). Rulings: picks are saved on the account (HeroProfile.dares) and stay on until turned off, like a loadout; solo delves only (not the opening, ease-in, Quick Delve, key runs, or a party/bot fill, since the server checks and the co-op snapshot don't know Dares). The end screen shows a "Dares: N (+N0% loot)" chip (runShape kind 'dare'), the mastery card a "Dares: N met" tile on a win. Check Kiln t4 hero-t4, 10 seeds, avg skill: none / 2 / all 8 Dares, Bulwark 10/10 all, delve 113/126/138 s; Emberwright 10/10 all, 148/173/183 s. Watch: all 8 Dares cost ~20% time for +70% luck at this tier; if the event log shows everyone daring all 8, lower luckEach or scale it with the tier.
- **Boss Rush:** after the first seal, the six launch-place bosses back to back, each at its unlock tier, a Spark pick and a 30% heal between, best time on the mastery card. A leaderboard waits for Season 1 (it needs the server replay check, like Quick Delve).

**Built (step 14, Boss Rush, 11 Dec 2026)**, docs/design/boss-rush.md: five solo bosses (the Iron Uncle waits for the bot party), every boss at the Rush's top tier (each at its own unlock tier melted with the gear you have by then), no Omens, best time per Rush length on the end screen.

## Added 11 Dec: lessons from Eternal Hero

A teardown of a top-rated WoW-style phone RPG is in [eternal-hero.md](eternal-hero.md). It adds roadmap steps 15 (steady on every phone) and 16 (look at your party) and a no-chores rule; it confirms ideas 4 (never lose a run) and 5 (one fair price).
