# The Drowned Foundry's foes, from jobs (Checkpoint 5)

Design, 29 Nov 2026. Checkpoint 5, first place ([vision/vision.md](vision/vision.md) section 9, roadmap "Every launch place feels like a place"). Same pattern as the Kiln ([kiln-foes.md](kiln-foes.md)): each place re-glazes 4 or 5 of the 8 jobs and adds one twist foe; packs mix 2 jobs; no two places share a trash list. Names follow [world.md](world.md) (a pot or clay thing, or the job in plain words; no Ember-, Cinder- or Ash- prefix). Pillars 2 (read it, answer it) and 5 (one world, one voice).

Steve can veto any name; design then brings one searched alternative. Work doesn't wait.

## Before

The Foundry had six foes of its own (Glass Warden, Sluice Crawler, Ballast, Ember Twin, Ashbuck, Ashwall) but filled its packs with the Kiln's: 5 of its 7 openers held Hounds or Spouts, and its named and hard fights used the Crock (`bellwarden`, `spitterBrute`) and a Censer (`twinsAcolyte`). Two openers (`glass`, `crawlers`) and two named fights were the same lists the Hammerdeep, Ashvents, Pressworks and raids draw from. Three names broke the prefix rule (Ashbuck, Ashwall, Ember Twin).

## The roster: five jobs and one twist

Ids in the code don't change (saves, netsync, art and sound key on them). Only what players read changes.

| Job | Foe (was) | Tell, as the code has it | Answer |
|---|---|---|---|
| Charger | **Kettle** (Ashbuck) | Charge: a red lane, 1 s, then it runs it (VARIETY.charge*) | Step to the side, not back |
| Shielder | **Platter** (Ashwall) | Turns its front to you; hits from the front glance off it and off the foe behind it. Shield Bash cone (ASHWALL) | Walk round it |
| Caster | **Glass Warden** (unchanged) | Mirror Ward: a blue cast bar, interruptible; while up, your damage comes back. Glass Shatter ring | Quench it |
| Bomber | **Sluice Crawler** (unchanged) | A blue ring under you that bursts and mends any foe inside (FOUNDRY.bloom*) | Drag the ring away from the foes |
| Brute | **Ballast** (unchanged) | Drops anchor when you stay in its reach; planted it barely feels hits and slams (BALLAST) | Step back so it walks after you |
| Twist | **Twin Jug** (Ember Twin) | When one breaks the other casts Rekindle (blue, interruptible) | Break them close together, or Quench |

The nameplate's second line is the job (Charger, Shielder, Caster, Bomber, Brute) and, for the twist, "Break both together", as in the Kiln.

Bomber and shielder are the two jobs the Kiln doesn't have, so the Foundry adds verbs instead of repeating them: the Kiln teaches step aside, walk out, Quench and break the mender first; the Foundry adds walk round a shield, drag a ring, keep a brute walking and break a pair together.

No new foe kinds, so FOE_AI_OWN_MOVE and FOE_AI_LUNGERS (sim/world.ts) don't change.

## The packs

Openers (trash: twice the foes at 30% health; a single special foe, KILNTRASH_ONE, stays at its count, sim/halls.ts). Every opener is two jobs, and no other place uses it.

| Id | Name | Foes (before trash doubling) | Jobs |
|---|---|---|---|
| twinsKettle (new) | The Twin Jugs and a Kettle | 2 Twin Jugs, 1 Kettle | twist + charger |
| glassKettle (new) | Glass Warden and Kettle | 1 Glass Warden, 1 Kettle | caster + charger |
| crawlerCharge | Crawler and Kettle | 1 Sluice Crawler, 1 Kettle (its Hound left) | bomber + charger |
| ashwall | The Platter | 1 Platter, 1 Sluice Crawler (was 2 Spouts) | shielder + bomber |
| ballast | The Ballast | 1 Ballast, 1 Kettle (was 2 Hounds) | brute + charger |

Named (the hard fork door and named fights): `glassBallast` Warden and the Ballast (caster + brute, new), `tidepair` the two Sluice Crawlers (kept), `platterKettles` the Platter and its Kettles (shielder + charger, new).

Hard (door guard): `twinsGlass` the Twin Jugs and the Warden (twist + caster, new: two casts to Quench, Mirror Ward and the Rekindle; replaces `twinsAcolyte`, which is deleted), or `tidepair`.

The Foundry dropped from 7 openers to 5 (the Kiln has 5). `glass`, `crawlers`, `glassSpitters`, `bellwarden` and `spitterBrute` stay for the group dungeons and raids that use them; `twins` stays as a test route. Their text uses the new names.

**What the Foundry lost:** reinforcement waves (Phase 15 Y1). REINFORCE_KINDS holds only swarm foes (Hound, Shade, Rimehound, Lurker) and the Foundry has none now, so its waves are pincers and rings. Adding the Kettle to REINFORCE_KINDS would also change the Glarewell and Wrackline, so it waits for their passes.

**Tried and changed in tuning:** the Platter first had two Crawlers behind it. Two mending rings under a shield made it the slowest pack for the Emberwright (Foundry t6 median 84 s against 55 s on main) and Lumen (70 s against 44 s), so it has one. A Platter and Glass Warden named fight was 95 s for Lumen at t6; the Platter and its Kettles replaced it.

## Names searched (29 Nov 2026)

Exact-title and exact-phrase searches on warcraft.wiki.gg and wowpedia (MediaWiki API, as in the Kiln pass), eight pages of wowsurvivors.com (home, guides, how to play, progression, updates, equipment, builds, tier list) and a web search for each as a game enemy:

- **Kettle**: no WoW page or creature titled Kettle; it appears only inside item names (Bronze Kettle, Empty Kettle, Goblin Gumbo Kettle). A plain word, as the Kiln's Hound and Crock are. No Azeroth Survivors match.
- **Platter**: no WoW page titled Platter; only food items (Twin Fish Platter). Dragon Quest's "Metal slime platter" is a dish, not a foe. No Azeroth Survivors match.
- **Twin Jug**: no hits anywhere (0 on both wikis, none on the web as a foe).
- Kept names: Glass Warden and Sluice Crawler have 0 exact-phrase hits on warcraft.wiki.gg; Ballast is a plain word (no page titled Ballast, only item names).

## Balance check

Smallest grid that answers "did the Foundry get harder or easier": average skill (REACT=0.3 FORGET=0.2 STEPERR=0.5), HALLS=1, 20 seeds, 5 classes, the Foundry at t4 (hero-t4-0) and t6 (hero-t6-0) from heroes-r2. The Kiln doesn't change. Bar: within 3 of 20. Main d9d2629 against this change:

Wins of 20, main → this change:

| Class | Foundry t4 | Foundry t6 |
|---|---|---|
| Bulwark | 20 → 20 | 20 → 20 |
| Duskblade | 20 → 20 | 20 → 19 |
| Emberwright | 20 → 19 | 17 → 20 |
| Lumen | 20 → 20 | 19 → 20 |
| Slagbinder | 20 → 20 | 20 → 20 |

Every cell is within 3, so nothing else was retuned. Pack medians at t6 for the slowest classes (Emberwright, Lumen): the Platter 52 and 49 s (main 55 and 44), the Kettle packs 26-45 s; named fights 28-79 s for Lumen (main 41-80 s). Emberwright and Lumen trash at t6 was already over the 30 s ceiling on main.

The CI fight-budget gate (`CHECK=1 PLACES=foundry npx tsx tools/matrix.ts`, seeds 1-6) passes.

## Open

- Art: done (30 Nov, docs/art/foundry-foes): the Kettle, Platter and Twin Jug have their own hand-drawn pottery bodies (client/textures.ts drawKettle/drawPlatter/twinJug), and the Platter's 3D shield is a clay dish.
- Sound: no change (cues key on ids). The Platter's Shield Bash and glance sounds still describe iron and slag in their comments only.
- The Kettle still charges in the Glarewell (`shadeCharge`, `lensCharge`) and the Wrackline (`quayCharge`); those places drop it in their own passes.
- Next place: the Glarewell (teams/design.md item 7).

## The Dowager Bellows: Crack and Fury (epic bosses step 4, 11 Dec 2026)

Same rules as the Kiln Mother's (docs/design/kiln-mother.md, "Crack and Fury"; `BOSS_FURY` in sim/world.ts): she walks 96 (was 36), +5% a step (cap 128); at 80/60/40/20% she Cracks (2 s reel, not a stun, x2 damage with the extra capped at 10% of her bar a hit) and then her basic attacks come 10% sooner. Her own moves (`BELLOWS_FURY`):

| Step | Banner | Move |
|---|---|---|
| 80% | Gust | every 7 s a 1.1 s cone toward you (reach 320, 70 deg, 10 dmg) that blows whoever it catches 170 px back (a roll goes through) |
| 60% | Vents Flare | every 6 s two flares at your feet, 0.8 s apart (r 80, 1.2 s, 16 dmg): keep moving |
| 40% | Twin Gust | the Gust blows front and back, so behind her stops being safe; her flanks are |
| 20% | Inhale | every 11 s a 2 s breath draws everyone in at 70 px/s (walk out against it), then a blast r 170 round her (30 dmg) |

A step's move first comes 1 s after its Crack. Her health share x1.2 (`BOSS_FURY.hp.maelra`) pays for the Crack windows and the faster walk. Grid (tools/matrix playRun, average skill, seeds 1-20, matrix hero files) boss medians main -> new: Foundry 4 Ember 69/69, Cutwick 46/51, Bulwark 56/47, Lumen 69/62, Slagbinder 74/80; Foundry 6 60/67, 44/44, 48/39, 69/58, 72/79; wins unchanged (100/100 bar Cutwick F6 19/20 both). Names searched: no WoW hit for Twin Gust or Vents Flare; Gust and Inhale are plain single words.

Open (already true on main, not this step's doing): the two melee classes kill her in 40-55 s at Foundry 4-6, under the 60 s floor of the boss budget, and the Bulwark has a 13-25 s tail.
