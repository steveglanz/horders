# The group places' items and Treasures (CP6 Treasures step 4)

*Design and build, 29 Nov 2026. Step 4 of [treasures.md](treasures.md): the Hammerdeep (group dungeon) and the Strongroom (the Hoard raid, code id `hoard`) get written plain gear and their set Treasures, the last 2 of the 31. Same pattern as [foundry-glarewell-items.md](foundry-glarewell-items.md) and [coldmarrow-wrackline-items.md](coldmarrow-wrackline-items.md). Steve can veto any ruling or name here.*

## What changes

- `PLACE_ITEMS.hammerdeep` and `PLACE_ITEMS.hoard` (sim/content/items.ts): written plain gear for Common to Rare, 4 names per slot and 4 weapons per class. The same two name rolls as before, so no seed or grid moves.
- Two `TREASURES` rows, one per group place, carrying its set (the treasures.md table): The Iron Uncle's Mail and Uncle Glut's Toothpick. A set Treasure works as the others: rank 1 is the old 2-piece bonus, rank 2 adds the 3-piece bonus, rank 3 raises both numbers by x1.25.
- `World.treasureNum` scales the two sets' numbers at rank 3 (sim/world.ts `deepguardMult`, `setDamageMult`). The Deepguard guard on an ally uses the guarding ally's rank (it is their set). Crawsplitter's +8% after a break uses the hitter's rank, as Kilnbreaker's exposure does.
- The converter needs no new code: old Deepguard and Crawsplitter pieces become these Treasures on load (rank max(1, n - 1)), because `treasureOfRule` now finds them.
- The boss's set pieces stop in these two places (`withSet` stops for a place with Treasures), as in the solo places.

## The ruling: half a group place's Treasures come from the whole Hoard

treasures.md left one problem open: a group place had only its set Treasure, so every Epic-or-better drop there would be that one Treasure, and the Strongroom's guaranteed raid Epic would rank it to 3 within a few clears ("it needs more before step 4 ships"). New rules wait for event-log data (treasures.md "Getting to about 40"), so new Treasures are not the answer yet.

**Ruling (the simplest that fits the world):** in a group place, an Epic-or-better drop with an even item id is the place's own set Treasure, and one with an odd id is any launch solo place's Treasure the hero's class can find (`GROUP_HOARD`, `hoardPool`, sim/hero.ts `pickTreasure`). No random call is added: the pick uses the item's id and slot roll, as before. The world reason is in world.md already: the Iron Uncle *collects* (his armoury is stolen goods) and Uncle Glut *keeps the Court's things* (the Strongroom is the vault). So the group places are where you go for the Court's spoils from every layer, and for the one Treasure found nowhere else.

What it does:

- A group run's Epic is never wasted on a fourth copy after 3 clears; half of them reach the 13 solo Treasures a class can find (9 shared plus its 4 class Treasures).
- A Treasure keeps its home place (the Journal shows that place). treasures.md's line "It drops only there" now reads "It drops there, and in the two group places."
- Group play gets a loot reason of its own without new rules: a Bulwark who is missing the Sled Board can find it in a Hammerdeep run with friends.

When the ~9 new Treasures come (step 5), the group places get their own first and the split can move from half to a smaller share. *Batch 7 step 1 (15 Dec 2026): every group place and raid now has two of its own and the same half split ([later-places-items.md](later-places-items.md)).*

## The Treasures

| Place | Treasure | Slot | Class | Rule | Rank 1 / 2 / 3 | Its line |
|---|---|---|---|---|---|---|
| Hammerdeep | The Iron Uncle's Mail | Chest | all | Deepguard set | 2-piece / + 3-piece / both x1.25 | He wears it a size too big, so it covers two. |
| Strongroom | Uncle Glut's Toothpick | Trinket | all | Crawsplitter set | 2-piece / + 3-piece / both x1.25 | He picks his teeth with it. It knows the way out. |

Theme fits: Deepguard is "Stay close": a coat a size too big that covers two people. Crawsplitter is "Break them free": the Craw swallows a hero, and the toothpick is what gets things back out of Glut's mouth. "Uncle Glut's Toothpick" has no leading "The" because a Court member's own name leads it.

## Plain gear (Common to Rare)

The Hammerdeep is stolen Wick iron (smithy tools, hoops, rivets, and Wick armour worn a size too big). The Strongroom is a counting-house vault (locks, seals, tallies, strongboxes, most of them bitten).

| Slot | The Hammerdeep | The Strongroom |
|---|---|---|
| Head | Hand-Me-Down Helm, Bucket Helm, Farrier's Cap, Spark-Burned Cap | Counting-House Cap, Lockkeeper's Hood, Crumb-Dusted Cap, Strongbox Helm |
| Chest | Hoop-Iron Vest, Chain-Mended Shirt, Too-Big Hauberk, Wick Militia Coat | Bursar's Coat, Strongbox Plate, Counting-House Waistcoat, Gnawed Coat |
| Hands | Tong-Scarred Gloves, Farrier's Gauntlets, Anvil-Black Mitts, Hammer-Hand Wraps | Teller's Mitts, Bitten Gauntlets, Vault-Door Gauntlets, Counting Gloves |
| Ring | Chain Link Ring, Rivet Ring, Hoop-Iron Band, Horseshoe-Nail Ring | Wax-Seal Ring, Keyhole Ring, Coin Ring, Tally Ring |
| Trinket | Bent Horseshoe, Spare Hinge, Smith's Chalk, Iron Door Knob | Bitten Coin, Tally Stick, Lead Seal, Combination Dial |
| Emberwright | Smithy Tongs, Forge Poker, Clinker Bar, Hearth Shovel | Coin Scoop, Vault Brazier, Pay-Chest Shovel, Counting Rake |
| Cutwick | Farrier's Knife, Hoof Rasp, Cold Chisel, Bench Knife | Quill Knife, Seal Knife, Keyhole Saw, Ledger Knife |
| Bulwark | Anvil Slab, Swage Block, Cross-Peen Hammer, Smithy Shutter | Bank Shutter, Strongbox Lid, Cash-Box Lid, Safe Door |
| Lumen | Forge Lantern, Smithy Lamp, Watchman's Lantern, Spark Lamp | Counting-House Lamp, Vault Lantern, Clerk's Lamp, Night-Teller Lamp |
| Slagbinder | Rivet Gun, Horseshoe Gun, Hoop-Iron Bore, Anvil-Bore Cannon | Coin Cannon, Strongbox Gun, Coffer Gun, Vault Bore |

## Rules checked

- Voice guide (tests/group-items.test.ts, same regex as the other places): no banned words or Ember-/Cinder-/Ash- prefixes, lines of 12 words or fewer, no name used twice in any place. The first pick "Ember Purse" broke the ember rule and became Bitten Coin.
- No seed moves: plain names use the same two rolls; the Treasure pick adds no random call (tested against a place without Treasures).
- `CHECK=1 npx tsx tools/matrix.ts`: Fight-budget gate: pass. Full suite: 1,291 tests pass.

## Searches (29 Nov 2026)

All 82 names (80 plain, 2 Treasures, searched without "The") plus 20 later picks were searched as exact phrases on [warcraft.wiki.gg](https://warcraft.wiki.gg) and [wowpedia](https://wowpedia.fandom.com) through their search APIs (control "Shield Slam": 548 hits on wiki.gg, 3 shown on wowpedia, so the search worked). Every name in the tables above returns 0 hits on both. Eight first picks had a hit and were swapped (two second picks also hit, shown in brackets):

| First pick | Hit | Became |
|---|---|---|
| Door Knocker | WoW item Bodacious Door Knocker | Iron Door Knob |
| Forge Door | text of wowpedia's The Black Forge | Anvil Slab |
| Sledgehammer | WoW items (47 hits) | Cross-Peen Hammer |
| Bolt Gun | WoW item High-Powered Bolt Gun | Horseshoe Gun |
| Letter Opener | WoW items (297 hits) | Quill Knife |
| Lock Pick | WoW item Goblin's Lock Pick ("Key File" also hit) | Keyhole Saw |
| Vault Door | text of WoW quests (20 hits) | Bank Shutter |
| Coffer Lid | text of A Timeworn Coffer | Cash-Box Lid |
| Ember Purse | voice rule (no Ember-); "Coin Purse" and "Lockbox Key" hit WoW items | Bitten Coin |

Anvil Plate (searched clean) was dropped for Smithy Shutter, so the Hammerdeep's Bulwark row has one anvil, not two.

Azeroth Survivors: wowsurvivors.com's home, about, mobile and download pages and its guide pages (index, builds, equipment, how to play, paladin, progression, talents, tier list, updates, warrior) were fetched today, about 44,000 words of text: none of the final names appears, nor toothpick, hauberk, strongbox, farrier, teller, vault, anvil, Uncle, Glut or "treasure".
