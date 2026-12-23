# The unlock curve (1.0, Checkpoint 1)

*Design, 27 Nov 2026. Pillar 1 (a dungeon night in your pocket) and pillar 5 (one world, one voice). Source: [vision/vision.md](vision/vision.md) section 4, with the roadmap's overrides ([roadmap.md](roadmap.md), "What changes": tiers kept at 15, interrupts only on some classes). Names follow [world.md](world.md) and [rename-map.md](rename-map.md) (Cutwick, Sparks, Treasures, Boil-over).*

**The rule.** Every system the player can see has a row here, with the moment it lights up. A PR that adds a system adds its row first. A new player sees **Play plus at most 2 lit buildings** in Wick, and meets **about 10 game words in the first hour** (world.md, "The first-hour word list"). Anything not yet unlocked is not shown at all: no greyed buttons, no "unlocks at tier 7" labels on the hub.

**Hours are targets, triggers are rules.** The hours below are judgment (a delve is 6-8 min, so hour 1 is about 7-9 delves). The code checks the trigger, never the clock. The event log (engineering, Checkpoint 1 spec) measures real time-to-trigger from Checkpoint 2 on, and the hours get corrected from it.

## The curve

| When (target) | What lights up | Trigger the code checks | Word it adds | Today on main (b8f5426) | Change needed, checkpoint |
|---|---|---|---|---|---|
| **Minutes 0-5** | Move, dodge (button; flick as an option) | First launch | - | No dodge | Dodge, CP2 |
| | Emberwright's Q (Flame Wave), basic attack | First launch | Wick, the Court, the Hoard (opening lines) | Q from level 1 (`SLOT_UNLOCK = [1, 2, 3, 4]`, sim/content/classes.ts:89) | Opening lines, CP3 |
| | Sparks (the in-run pick) | First level-up in the first delve | Sparks | Called "talents"; 24-30 cards per class (sim/content/emberwright.ts `TALENTS`) | Rename + 8 per class, CP2 |
| | Quench | Taught in the opening, on the Kiln Mother's first blue cast | Quench | The F slot opens at character level 4, so the first delve leaves Quench out (sim/content/firstdelve.ts:25) | **Design pick (27 Nov, [opening.md](opening.md)):** F opens at level 1 for every class (`SLOT_UNLOCK = [1, 2, 3, 1]`); classes grid passed and shipped 27 Nov (UNLOCK_AID now goes by level, not locked slots). Interrupts stay on Bulwark, Cutwick and Emberwright only |
| | The Kiln Mother (short, can't lose) | First delve | the Kiln Mother, embers | Tutorial Kiln, boss 19-37 s (docs/design/first-delve.md) | Remade in CP3 |
| | **The Forge** (building 1) | Back in Wick after the first delve, with embers in hand | the Forge | Forge is a hub tab, always shown | Wick hub, CP3 |
| **Hour 1** | Kiln tiers 1, 2, 3 | Win your top tier to open the next (today's rule) | - | Same rule (sim/hero.ts maxTier, cap 15 in sim/content/scaling.ts) | Keep |
| | **The Trade Hall** (building): class, talents, options | Second delve (`!homeHub`, as the Hero tab today; [town.md](town.md)) | the Trade Hall | Hero tab from the second delve | Wick hub, batch step 7 |
| | **The class pick** (all classes; the free ones while the First Seal stands) | The opening won | - | **Steve's pick, 23 Dec 2026:** a screen between the Home card and the town ([opening.md](opening.md), rule 3) | Done |
| | **Cutwick** (second free class) | First Kiln tier 1 win | - | Every class is pickable from the start (client/hub.ts:319, no lock) | Class lock + trade halls, CP3 |
| | Relics (pick 1 of 2 after the door guard) | Second delve onward (the first delve stays bare) | Relics | Potions and in-run quests instead | Relics replace both, CP2 |
| | First Blueprint | First kill of any boss always drops one (the tutorial Kiln Mother's kill counts) | - (shown as "a new Spark/Relic for your pool", the word comes in hour 2) | None | CP4 |
| | **The Notice Board** (building 2): Quick Delve | After the third finished delve (won or lost) | the Notice Board | Daily bounty chip on the hub, open-arena map | Quick Delve, CP6 |
| | **The Court's First Seal** (end of the free part) | **Moved 16 Dec 2026 ([free-part.md](free-part.md)):** the door to tier 7, i.e. tier 6 won in any place (was "Kiln tier 3 won"; the Foundry now opens at tier 2) | - | No Seal; every tier open by winning | Story moment + purchase, CP7 |
| **Hour 1** | The Drowned Foundry | Tier 2 (first Kiln win) | - | Tier 2 since 12 Dec 2026 (Steve's playtest: runs felt the same; [variety.md](variety.md) V1) | Built |
| | Bulwark, Lumen, Slagbinder (their trade halls light) | All three at the First Seal | - | Open from the start | CP3 lock, CP7 tie to the unlock |
| | Talents (the permanent tree, in the trade halls) | Character level 5. Points earned from level 2 are banked, not lost | Talents | Tree open from level 2 (sim/content/trees.ts:3) | Hide until level 5, CP6 |
| | Ability options (sidegrades at 8, 12, 16) | Character level 8, 12, 16 | - | Same (sim/content/classes.ts:109-131) | Keep, add a "recommended" tag, CP4 |
| | Omens | Tier 3 and up (1 Omen from t3, 2 from t6, 3 from t10) | Omens | Same (sim/content/omens.ts:51 `omenCount`). **14 Dec 2026:** the world boss's Omen also waits for tier 3 (`bossOmenAt`); at tier 2 its chip came with the Foundry and the Heat | Keep; tiers add rules from t3, CP5 |
| | Blueprints (the word and the pool view) | Second Blueprint found | Blueprints | None | CP4 |
| | The Heat (one twist per delve, a chip on the Delve sheet) | Every delve after the opening and the ease-in; first seen on the first Delve sheet visit (the 3rd delve), beside the Foundry | - | Same (sim/content/heat.ts) | Keep (tools/firsthour.cjs: 2 new things on that sheet) |
| | Deeds (end-screen lines, kept in the Journal) | First deed done after the opening (the opening's Home card lists none); in the scripted hour, the first Foundry win | Deeds | Same | Keep |
| | The Deeper Door (one more hard room after a win) | A won solo delve from tier 3 (`DEEPER.fromTier`) | - | **14 Dec 2026:** from tier 3; at tier 2 it shared the first Foundry win's screen with the first Treasure and Deed | Done |
| | Dares (opt-in Omens for loot) | Tier 4 (`DARE_TUNING.openTier`), with the Coldmarrow | Dares | Same | Keep |
| | The Glarewell | Tier 3 | - | Tier 3 since 14 Dec 2026 (was 7, then 4; [variety.md](variety.md) V2 and "unlock sooner") | Built |
| | The Weekly Cache (on the Notice Board) | First win after the Notice Board lit (3 finished delves before it, `CACHE.boardRuns`) | the Weekly Cache | **Built 29 Nov** ([weekly-cache.md](weekly-cache.md)): a hub chip until the Notice Board exists; replaces the weekly quests | CP6 |
| | **The Journal** (kept by the Hearthkeeper) | First kill of a second boss (the Foundry's) | the Journal | **Built 29 Nov** ([journal.md](journal.md)): `journalOpen` in sim/journal.ts; Collection, Achievements and Seen merged into its pages | CP6 (Hearthkeeper building waits for the Wick hub) |
| **Hours 5-20** | The Coldmarrow, the Wrackline | Tier 4, tier 5 | - | Since 14 Dec 2026 (were 10 and 13, then 6 and 9; [variety.md](variety.md) V2 and "unlock sooner") | Built |
| | The Hammerdeep (bots or friends) | Tier 4 (`unlockTier`) | - | **Steve's pick, 23 Dec 2026:** its card and Hearthkeeper line show from tier 4, so a healer or tank gets a party early. It was held to tier 7 from 14 Dec, when tier 4 also opened Dares (now tier 15) | Done |
| | Treasures (the named Epic-and-up chase) | The first Treasure drops | Treasures | Mythics, weapon effects, verb sets | CP6 |
| | Tiers up to 15 | Same win-to-open rule | - | Cap 15 (#863) | Keep (Steve's call) |
| | Grit | Shown the first time it applies (losses in a row) | Grit | A hub pill | CP6 |
| **Hour 20 on** | Delver's Keys (the endless ladder) and the Keys board | First Coldmarrow win (tier 10 won) | Keys | Keys from tier 6 (sim/content/keys.ts:13) | Move to tier 10 won, CP6 |
| | Seasons, the world boss | Season 1, about 6 weeks after launch | - | On now | Off at launch, CP6 |
| **Co-op** | Join a friend's run (**the Long Hall**, building) | Second delve (`!homeHub`, as the Group tab today; [town.md](town.md)) | the Long Hall | Group tab from the second delve | Wick hub, batch step 7 |
| | Host co-op | Free places for everyone; every door after the First Seal (free-part.md drops the old "one hosted run a day") | - | Any time | CP7 |

## Checks for any PR that touches the hub or a new system

- [ ] The system has a row above, and its trigger is what the code checks.
- [ ] A fresh save never shows more than Play plus 2 new things at once: run `tools/firsthour.cjs` (batch 3 step 8, 14 Dec 2026), which plays the first hour with the average bot and fails on a crowded screen or a delve that earns nothing.
- [ ] Its word is in world.md, and it arrives with one line from the Hearthkeeper and one reward.
- [ ] Nothing locked is drawn on the hub.

## What this curve does not decide

The free part's price and the purchase screen (CP7, Steve's decision 4). The exact Quench fix (CP3, classes). The hour targets, which the event log corrects.
