# The Hammerdeep's foes, from jobs (Checkpoint 5)

Design, 29 Nov 2026. Checkpoint 5, fifth place and the group dungeon, after the Foundry ([foundry-foes.md](foundry-foes.md)), the Glarewell ([glarewell-foes.md](glarewell-foes.md)), the Coldmarrow ([coldmarrow-foes.md](coldmarrow-foes.md)) and the Wrackline ([wrackline-foes.md](wrackline-foes.md)). Same pattern: each place re-glazes 4 or 5 of the 8 jobs and adds one twist foe, packs mix 2 jobs, and no two places share a trash list. Names follow [world.md](world.md). Pillars 2 (read it, answer it) and 5 (one world, one voice).

Steve can veto any name. Design then brings one searched alternative. Work doesn't wait.

## Before

The Hammerdeep had no foes of its own. Every pack was Kiln or Foundry foes: Urn Wardens and Hounds (`warpack`, `wardens`), the Foundry's Glass Warden (`glass`, `glassSpitters`, `bellwarden`), Spouts (`spitters`, `glassSpitters`, `spitterBrute`), the Wall Crack and its Sherds (`riftfall`), and Crocks with Censers (`acolytes`, `anvilguard`). The Ashvents and the Pressworks use the same lists. They are held places (seasons), so they keep them until their own passes.

## The roster: four jobs and one twist

world.md gives the Hammerdeep "the one place below with iron in it": the Iron Uncle's armoury of stolen Wick iron. So each foe is Court clay fitted with stolen iron. None of the Kiln's or Foundry's foes stay.

| Job | Foe (new id) | Fights as | Tell, as the code has it | Answer |
|---|---|---|---|---|
| Charger | **Andiron** (`andiron`) | the Kiln's Hound | Fast (speed 100), small, runs in a pack and lunges down a red lane (FOE_AI_LUNGERS); Snap, a short red cone | Step aside from the lane and the cone; thin them first |
| Caster | **Anvil Guard** (`anvilGuard`) | the Kiln's Crock | Ground Pound: a blue, Quenchable 1.4 s cast and a red circle under you. A big kill: it drops an elite bag and gives the party a free Spark (the elite chest) | The tank holds it, everyone else Quenches |
| Mender | **Solder Pot** (`solderPot`) | the Kiln's Censer | Stands still by its pack's leader and channels a steady heal into it (the green beam) | Break the Pot first |
| Brute | **Banded Jar** (`bandedJar`) | the Kiln's Urn Warden | Slow, heavy; Jar Slam, a red ring round it (1.2 s) | The tank holds it; the rest stay out of the ring |
| Twist | **Scrap Bin** (`scrapBin`), spills **Filings** (`filings`) | the Kiln's Wall Crack and Sherds | Stands still and spills up to 3 Filings every 3 s (at most 8 out) until it breaks | Break the Bin first |

The nameplate's second line is the job (Charger, Caster, Mender, Brute, Swarm) and, for the Scrap Bin, "Break it first", as the other places do.

Every answer is the Hammerdeep's own verb: the tank holds, the party stays behind it. The tank picks up the Anvil Guards and Banded Jars, and the rest Quench, break the Solder Pot or the Scrap Bin, and step out of the Andirons' lanes.

**The new kinds share code, not names.** `LIKE` in sim/content/enemies.ts maps each new kind to the foe it fights as, and `like(kind)` stands in for the kind at the places where the sim, the bots and the client pick a behaviour (abilities, the mender's ward, the twist's spill, the elite bag and chest, Combustion's target order, the bot's walk to a spawner, the heal beam, the spawner's spin). Each one has the same stats as the foe it replaces (a test checks it), so the fights measure the same. The one difference is that the Scrap Bin spills Filings, not Sherds, and counts only its own Filings against the cap.

Also kept as before:
- The Hammerdeep still holds back pack foes in reinforce waves: the Andiron joins REINFORCE_KINDS in place of the Hound.
- A Brood named foe there lets out Andirons (BROOD_KIND.hammerdeep).
- The Scrap Bin joins KILNTRASH_ONE, as the Wall Crack is, though group dungeons have no trash today.
- The boss fight (the Iron Uncle) is unchanged.

**Art:** each new foe has its own hand-drawn body (visuals, 30 Nov 2026, docs/art/hammerdeep-foes): Court clay fitted with stolen Wick iron, at the sheet size of the Kiln foe it fights as. 3D stands the same sheets up. The Anvil Guard and the Banded Jar die big, as the Crock and the Warden do. Their sounds are the Crock's, Censer's, Warden's, Hound's and Crack's.

## The packs

Group dungeons have no trash yet, so these are full packs. Every opener is two jobs. Nothing else uses these packs or these foes.

| Id | Name | Foes | Jobs | In place of |
|---|---|---|---|---|
| jarAndirons | The Banded Jar | 1 Banded Jar, 2 Andirons | brute + charger | warpack |
| jarsAndiron | Two Banded Jars | 2 Banded Jars, 1 Andiron | brute + charger | wardens |
| solderJars | The Solder Pot | 1 Banded Jar, 1 Solder Pot | brute + mender | glass |
| scrapBin | The Scrap Bin | 1 Scrap Bin, 2 Andirons | twist + charger | riftfall |
| binJar | The Bin and the Jar | 1 Scrap Bin, 1 Banded Jar | twist + brute | spitters |
| solderAndirons | Andirons and a Solder Pot | 3 Andirons, 1 Solder Pot | charger + mender | glassSpitters |

Named: `anvilGuards` The Anvil Guard (2 Anvil Guards, as `anvilguard`), `guardJar` Anvil Guard and Banded Jar (in place of `bellwarden`), `guardAndirons` Anvil Guard and 3 Andirons (in place of `spitterBrute`).

Hard (door guard): `guardSolder` The Anvil Guard and its Solder Pots (in place of `acolytes`) or `anvilGuards`.

The old fights' definitions stay. The Ashvents and the Pressworks still use them, and so do the screenshot tools.

## Names searched (29 Nov 2026)

For each name: warcraft.wiki.gg (MediaWiki API, exact title and exact-phrase search), wowpedia (exact title), eleven pages of wowsurvivors.com (home, guides, builds, equipment, how to play, paladin build, progression, talents, tier list, updates, warrior build), and a web search as a game enemy.

- **Andiron**: no page on either wiki, 0 exact-phrase hits, not on wowsurvivors.com, and no game enemy of that name in the web search. A fireplace dog, and they come in pairs.
- **Anvil Guard**: no page on either wiki, 0 exact-phrase hits, not on wowsurvivors.com. The web search found one game use: "Anvil Guard" in The Elder Scrolls Online (UESP, Online:Anvil_Guard), the guards of that game's city of Anvil. That isn't WoW, and world.md already used the name for this fight, so it stays. Steve may want it changed.
- **Solder Pot**, **Banded Jar**, **Scrap Bin**: no page on either wiki, 0 exact-phrase hits, not on wowsurvivors.com, and no game enemy of those names in the web search.
- **Filings**: no page on either wiki. Its 2 exact-phrase hits on warcraft.wiki.gg (Warden (software), History of pandaren in Warcraft) are not creatures. Not on wowsurvivors.com.
- Dropped: **Scrap Heap**, which has a page on both warcraft.wiki.gg and wowpedia.

## Balance check

The smallest group grid that answers "did the Hammerdeep get harder or easier": tools/group.ts, HALLS=1, OMENS=client, average skill (REACT=0.3 FORGET=0.2 STEPERR=0.5), heroes-r2 gear, seeds 1-20, main b30c452 against this branch. The bar is within 3 of 20. Results are in the PR body. The grid script is in /mnt/project-files/horders/design/hammerdeep-foes/.

## Open

- Art: done (visuals, 30 Nov 2026, docs/art/hammerdeep-foes). They still use the Kiln foes' sounds.
- The Ashvents, the Pressworks and the four raids still share the Kiln and Foundry packs. They are held places, so each one gets its pass when it comes back.

## The Iron Uncle: Crack and Fury (epic bosses step 5, 11 Dec 2026)

The first group boss to get the Kiln Mother's rules (docs/design/kiln-mother.md, "Crack and Fury"; `BOSS_FURY` in sim/world.ts): he walks 96 (was 34), +5% a step (cap 128); at 80/60/40/20% he Cracks (2 s reel, not a stun, x2 damage capped at 10% of his bar a hit; no grip, sweep or new cast while he reels) and then his Anvilfall, Hammer Sweep and Choir come 10% sooner. His own moves (`IRON_FURY`):

| Step | Name | What it does |
| --- | --- | --- |
| 80% | Second Fall | Every Anvilfall comes down again on the same spot: a red circle (r 90, 1.2 s). The tank takes the first and steps out of the second. |
| 60% | Slow Cooling | Each Hammer Sweep leaves a slag patch along its line where it lands, and up to 6 patches stay (was 4). Starts with his slag stage (ONDRELV2 stage 2), ends with the stage 3 burst. |
| 40% | Hammer Run | Every 11 s a shown line (1.3 s) from him through the farthest hero; he charges and lands where they stood. |
| 20% | Forge Fury | Every 4 s an anvil (r 75, 1.4 s) at the next living hero's feet, hero by hero, through his casts. |

**His health.** On main he died in 16-22 s at Hammerdeep 4 and 7 (20-seed party grid, every class), so the four steps came within 6 s of each other and no Fury move got a turn. `BOSS_FURY.hp.ondrel` 4 (with the Crack's double damage) puts him at medians 50-58 s at Hammerdeep 4 (9-10 of 10 wins) and 59-72 s at Hammerdeep 7 (8-9 of 10 wins; was 20/20 in a 20 s fight), seeds 1-10, party fill as tools/matrix.ts. Gate (CHECK=1 PLACES=hammerdeep, seeds 1-6): pass, boss 49-61 s, Bulwark 5/6. 5 went to 61-75 s at t4 but only 4-7 of 10 at t7.

**Names searched** (warcraft.wiki.gg and wowpedia search API, exact phrase, 11 Dec): Slow Cooling, Forge Fury 0 hits; Second Fall and Hammer Run one prose hit each (a lore page and a quest), no ability.

Open: no art yet for the Second Fall circle, the Run line or the anvils beyond the usual telegraphs (visuals); Cousin Stamp and Cousin Fork next.
