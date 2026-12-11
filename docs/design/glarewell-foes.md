# The Glarewell's foes, from jobs (Checkpoint 5)

Design, 29 Nov 2026. Checkpoint 5, second place ([vision/vision.md](vision/vision.md) section 9). Same pattern as the Kiln ([kiln-foes.md](kiln-foes.md)) and the Foundry ([foundry-foes.md](foundry-foes.md)): each place re-glazes 4 or 5 of the 8 jobs and adds one twist foe; packs mix 2 jobs; no two places share a trash list. Names follow [world.md](world.md). Pillars 2 (read it, answer it) and 5 (one world, one voice).

Steve can veto any name; design then brings one searched alternative. Work doesn't wait.

## Before

The Glarewell had five foes of its own (Shade, Lensbearer, Brandkeeper, Lampeye, Twin Lamp) but 3 of its 7 openers and 1 named fight brought in other places' foes: the Kiln's Spouts (`shadeSpitters`), the Kiln's Wall Crack and Hounds (`riftfall`, which the group dungeons and raids also use) and the Foundry's Kettle (`shadeCharge`, `lensCharge`). One opener (`shades`) was a single job. "Shade" is a WoW creature type with its own [warcraft.wiki.gg page](https://warcraft.wiki.gg/wiki/Shade) (Shades of the Maw, Shade of Aran), so it breaks the WoW name rule.

## The roster: four jobs and one twist

Ids in the code don't change (saves, netsync, art and sound key on them). Only what players read changes.

| Job | Foe (was) | Tell, as the code has it | Answer |
|---|---|---|---|
| Swarm | **Inkpot** (Shade) | Fast, comes in numbers, lunges on a red lane (FOE_AI_LUNGERS); in shadow it takes a fraction of damage (GLARE.shadeShadowTaken) | Pull it into the light |
| Caster | **Lensbearer** (unchanged) | Glare: a blue cast bar, interruptible; it burns whoever it can see | Hide behind a pillar, or Quench it |
| Bomber | **Brandkeeper** (unchanged) | Brand: marks you, then bursts round you and cracks pillars | Burst it in the open, away from cover and foes |
| Spitter | **Lampeye** (unchanged) | Keeps its distance; its gaze builds while it sees you, then Searing Look | Put a pillar between you and it |
| Twist | **Twin Lamp** (unchanged) | A beam of light burns between the two while both stand | Never stand in the beam; break one to end it |

The nameplate's second line is the job (Swarm, Caster, Bomber, Spitter) and, for the twist, "Stay out of the beam", as in the Kiln and Foundry.

**No charger.** The Kettle is the Foundry's charger and stays there. The Inkpots already lunge down a red lane, so the Glarewell still asks you to step aside, and every pack in it is about light, shadow and cover. Four jobs is inside the 4-5 the vision allows.

Each job here answers with cover, which is the Glarewell's own verb: the Kiln teaches step aside, walk out, Quench and break the mender; the Foundry adds walk round a shield, drag a ring, keep a brute walking, break a pair together; the Glarewell adds pull into the light, hide from a look, burst in the open and keep out of a beam.

No new foe kinds, so FOE_AI_OWN_MOVE and FOE_AI_LUNGERS (sim/world.ts) don't change. The Inkpot stays in REINFORCE_KINDS, so the Glarewell keeps its reinforcement waves.

## The packs

Openers (trash: twice the foes at 30% health; a pack's single special foe, KILNTRASH_ONE, keeps its count, sim/halls.ts). Every opener is two jobs, and no other place uses it. The Twin Lamp joins KILNTRASH_ONE: the beam only runs between the first two lamps, so a doubled pack would have had two lamps with no beam.

| Id | Name | Foes (before trash doubling) | Jobs |
|---|---|---|---|
| lensbearer | The Lensbearer | 1 Lensbearer, 2 Inkpots (kept) | caster + swarm |
| brandkeeper | The Brandkeeper | 1 Brandkeeper, 2 Inkpots (kept) | bomber + swarm |
| lampeye | The Lampeye | 1 Lampeye, 3 Inkpots (kept) | spitter + swarm |
| lampsInk (new) | Lamps and Inkpots | 2 Twin Lamps, 2 Inkpots | twist + swarm |
| lampeyeBrand (new) | The Lampeye and the Brand | 1 Lampeye, 1 Brandkeeper | spitter + bomber |

Named: `lampeyeBrand` the Lampeye and the Brand (spitter + bomber; also an opener), `lamps` the Twin Lamps (kept), `brandShades` Brand and Lens (bomber + caster, kept). `lampeyeBrand` replaces `lensCharge`.

Hard (door guard): `lensShades` the Lensbearer and the dark (kept) or `lamps` (kept).

**Tried and changed in tuning** (Emberwright, Glarewell t9, 40 seeds; main 36/40):
- A new named fight, `lampsBrand` (2 Twin Lamps and a Brandkeeper), killed the Emberwright in 5 of 19 runs where it came up: 30/40. Cut.
- Putting `lensShades` in its place: 31/40, and 29/40 with the PLACE_HP change below. The second room mostly drew `brandShades` and `lamps`, which kill the Emberwright in a quarter to a third of the runs they come up; main's `lensCharge` (1 death in 26) had been the easy one.
- Swapping the fifth opener for Lamps and a Lampeye, or for the old all-Inkpot pack, or dropping `lampsInk`: 30-32/40.
- Kept: `lampeyeBrand` as a named fight (0 deaths in 8 runs as the second room in the runs above): 34/40, with the PLACE_HP change below already in.
- The CI gate (seeds 1-6) then read Emberwright trash 33 s (budget 30, main 23: the borrowed Wall Crack pack took 10-20 s) and Lumen's Glass Heir 97 s (budget 90). PLACE_HP glarewell went foes 0.6 -> 0.55 and boss 0.85 -> 0.8: 29 s and 78 s on the final roster, gate passes.

Left the Glarewell's lists: `shades` (one job), `shadeSpitters`, `shadeCharge`, `riftfall`, `lensCharge`. Their definitions stay (`riftfall` is a group-dungeon and raid opener; `shades` is a test route); their text uses the new name.

## Names searched (29 Nov 2026)

warcraft.wiki.gg (MediaWiki API: exact title and exact-phrase search), wowpedia (exact title), eight pages of wowsurvivors.com (home, guides, how to play, progression, updates, equipment, builds, tier list) and a web search for each as a game enemy:

- **Shade**: has a warcraft.wiki.gg page and 2,899 search hits (Shade of Xavius, Shade of Aran, Shade of Eranikus). Renamed.
- **Inkpot**: no page on either wiki; one warcraft.wiki.gg hit, an artist's "Inkpot Award". No game enemy named Inkpot on the web (only ink-themed foes in other games, such as Bendy and the Ink Machine's Ink Demon). Not on wowsurvivors.com. A plain pot word, like the Kiln's Crock.
- **Lensbearer, Lampeye, Brandkeeper, Twin Lamp**: no page on either wiki and 0 exact-phrase hits on warcraft.wiki.gg; not on wowsurvivors.com. Kept.

## Balance check

Smallest grid that answers "did the Glarewell get harder or easier": average skill (REACT=0.3 FORGET=0.2 STEPERR=0.5), HALLS=1, 20 seeds, 5 classes, the Glarewell at t7 (hero-t6-0) and t9 (hero-t8-0) from heroes-r2. No other place changes. Bar: within 3 of 20. Results are in the PR body.

## Open

- Art: the Inkpot has its own hand-drawn body since the visuals pass of 30 Nov (docs/art/frost-jar-inkpot): a black-glazed pot with a violet sheen running on legs of its own ink. The kind id stays `shade`. The Halls theme "Shade colonnade" is a room name (shade as in shadow) and stays.
- Twin Jug (Foundry) and Twin Lamp (Glarewell) are both "twin" twists in neighbouring places. Their mechanics differ (break together against keep out of the beam); a later naming pass can revisit one.
- The Foundry's Kettle still charges in the Wrackline (`quayCharge`); that place drops it in its own pass.
- Next place: the Coldmarrow (teams/design.md item 7c).

## The Glass Heir: Crack and Fury (epic bosses step 4, 11 Dec 2026)

Same rules as the Kiln Mother's and the Dowager Bellows' (`BOSS_FURY` in sim/world.ts): she walks 96 (was 32), +5% a step (cap 128); at 80/60/40/20% she Cracks (2 s reel, not a stun, x2 damage with the extra capped at 10% of her bar a hit; a Glare or Brand waits until she is back up) and then her Lens Sweep comes 10% sooner a step. Her own moves (`HEIR_FURY`):

| Step | Banner | Move |
|---|---|---|
| 80% | Twin Beam | every Lens Sweep fires a second cone beside the first (alternate sides), so stepping just past the beam's edge stops being safe |
| 60% | Mirror Shards | two shards stand on opposite sides of the room (330 px out, a quarter turn from you); each Sweep also bounces from each shard at you (reach 360, 30 deg, 10 dmg), so ranged heroes see the Sweep too |
| 40% | Quick Sweep | the Sweep comes twice as often (same 1.1 s warning) |
| 20% | Glare Lanes | every 9 s three lines of light through her, one along your line to her (narrow cones both ways, 9 deg, reach 700, 1.5 s, 18 dmg): step sideways |

The Doc called the 20% move "Shatter"; it is Glare Lanes here because Shatter is a WoW mage talent. Twin Beam, Mirror Shards, Quick Sweep and Glare Lanes searched on Wowhead: no hit. Her health share x1.2 (`BOSS_FURY.hp.lensmother`). Grid (tools/matrix playRun, average skill, seeds 1-20, matrix hero files) boss medians main -> new: Glarewell 7 (hero-t6) Ember 53/50, Cutwick 45/48, Bulwark 40/39, Lumen 65/73, Slagbinder 67/74; Glarewell 10 (hero-t10) 55/51, 40/39, 38/31, 58/58, 60/74; wins 100/100 everywhere but Ember G7 19/20. Gate CHECK=1 glarewell: pass.

Open: the melee classes already kill her in 30-50 s (under the 60 s floor, true on main too); the Slagbinder's tail reaches 100-120 s at G10. The Mirror Shards have no art yet: only their bounced cones show (ghShards is sent to guests for a visuals pass).
