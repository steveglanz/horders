# Coldmarrow and Wrackline items and Treasures (vision v2, Checkpoint 6, Treasures build step 3)

*Design, 29 Nov 2026. Step 3 of [treasures.md](treasures.md) "How engineering builds it", the same pattern as [foundry-glarewell-items.md](foundry-glarewell-items.md): each place's item-name pass (plain gear and Treasure names, searched) and its Treasures. Follows [world.md](world.md) (voice guide, banned words, fire-word budget, clay against iron). Steve can veto any name or line; design then brings one searched replacement.*

## What changes

- Drops from **the Coldmarrow** and **the Wrackline** take written names (`PLACE_ITEMS.coldmarrow`, `PLACE_ITEMS.wrackline` in sim/content/items.ts) instead of RARITY_PREFIX + SLOT_NAMES. Common to Rare: four plain names per slot and four weapons per class, picked by the same name roll as before, so no seed, bot or grid moves.
- **Epic and up are Treasures** there: the Coldmarrow's 6 and the Wrackline's 5 are added to `TREASURES`. The Wrackline has 5 because the treasures.md table gives it no shared Mythic (the four went to the other solo places); its set is the Treasure every class can find there.
- Each place's set (Hearthkeeper, Wrackrider) now drops only as its set Treasure. The converter (`toTreasures`) picks up old pieces and the 9 other rules on load, as it did for the other places.
- With this step **all 29 solo-place Treasures are built**: every Mythic and every class weapon effect is now a Treasure. Only the two group sets (Deepguard, Crawsplitter, step 4) and the five held places' sets are left as plain drops.
- Rank 1 is today's number exactly. `World.treasureNum(rule)` replaces the 11 rules' literals in sim/world.ts: Giant's Bane 1.3, Hearthkeeper (hkDamage, hkFeed, hkCut), Banked Heart 15 Heat, Anchored Dawn 1.5, Warding Sweep 0.015, Clinging Slag 6 (both cannon and lob), Wrackrider (wrCut, wrDamage), Red Ledger 0.5, Ringwall Vow 0.2 (the `RINGWALL_BLOCK` constant goes), Clinker Crown 2, Tender Light 2.
- Tests that used the Coldmarrow as "a place with no Treasures" now use the held Ashvents and its Ventwalker set (treasures, kiln-items, collections, sets). The old-save test's "rule with no Treasure yet" is now a Ventwalker piece, since no Mythic is left without one.

## The Treasures

| Place | Treasure | Slot | Class | Rule | Rank 1 / 2 / 3 | Its line |
|---|---|---|---|---|---|---|
| Coldmarrow | The Ice-Saw Mitts | Hands | all | Giant's Bane | +30 / 37 / 45% to elites and bosses | Made for sawing ice; a big foe is only a bigger block. |
| Coldmarrow | The Hearthkeeper's Tinderbox | Trinket | all | Hearthkeeper set | 2-piece / + 3-piece / both x1.25 | She lent it to you, so bring it back warm. |
| Coldmarrow | The Banked Queen's Quilt | Chest | Emberwright | Banked Heart | 15 / 19 / 22 Heat a kill | The Queen slept under it, and it kept every scrap of warmth. |
| Coldmarrow | The Lamp-Hook Ring | Ring | Lumen | Anchored Dawn | Sanctuary +50 / 62 / 75% longer | Hang your light on it, and the dark has to wait. |
| Coldmarrow | The Sled Board | Weapon | Bulwark | Warding Sweep | shield 1.5 / 1.9 / 2.25% of max health | Hit something big with it, and frost packs onto its face. |
| Coldmarrow | The Pitch Gun | Weapon | Slagbinder | Clinging Slag | burn 6 / 7.5 / 9 a second | Hot pitch sticks where frost slides off. |
| Wrackline | The Bargee's Gloves | Hands | all | Wrackrider set | 2-piece / + 3-piece / both x1.25 | A bargee stands still and lets the water do the work. |
| Wrackline | The Tallyman's Cap | Head | Cutwick | Red Ledger | Execution doubles below 50 / 55 / 60% | He called in every debt the moment it ran low. |
| Wrackline | The Fender Coat | Chest | Bulwark | Ringwall Vow | guards every side for 20 / 25 / 30% | Hung with fenders, so nothing ever hits it square. |
| Wrackline | The Rusted Shackle | Ring | Slagbinder | Clinker Crown | Brittle lasts x2 / 2.5 / 3 | Salt made it brittle, and it passes that on. |
| Wrackline | The Ferry Lamp | Weapon | Lumen | Tender Light | Sunmote heal x2 / 2.5 / 3 below half | It was lit for the ones who fell in. |

Slots, classes and rules are the treasures.md table unchanged. Only the main number ranks: Anchored Dawn's faster Radiant Burst and Clinker Crown's second target and slower Cooling Shell stay as they are, as Eclipse Glass's heal did in step 2. The two set Treasures scale both of their bonuses' numbers at rank 3 (Hearthkeeper's damage per Warmth, Hearthcoal feed and cut; Wrackrider's cut and damage), like the Tidewalker and Glarewarden.

Theme fits: ice saws cut the biggest blocks (damage to big foes); the Hearthkeeper lends you what keeps a coal alive (Warmth from kills, Hearthcoal fed); the Banked Queen banked her fire to sleep (kills give Heat back); a lamp hook holds a light in one place (Sanctuary longer but stays put); a sled board takes frost on its face when it hits something big (shield on big hits); pitch clings and burns (a burn on hit); a bargee stands still and lets the water move (Planted); a tallyman calls in debts when they run low (Execution below half); fenders guard every side of a hull (block on every side); salt turns iron brittle (Brittle lasts longer); a ferry lamp is lit for those who fell in (bigger heals below half).

## Plain gear (Common to Rare)

Materials follow world.md: the Coldmarrow is the cold bottom of the Court, frost on clay, where your coal is the only light, so its gear is fur, wool, felt and fire-keeping odds and ends; the Wrackline is Aunt Ebb's underground quay of rafts, barges and black water, so its gear is rope, tar, canvas and dock tools.

| Slot | The Coldmarrow | The Wrackline |
|---|---|---|
| Head | Fur-Lined Hood, Ear-Flap Cap, Rime-Crusted Helm, Thick Wool Cowl | Tarred Cap, Bargeman's Hat, Watch Cap, Dockhand's Hood |
| Chest | Sheepskin Coat, Quilted Jacket, Padded Greatcoat, Frost-Stiff Smock | Docker's Coat, Tarpaulin Coat, Net Vest, Canvas Smock |
| Hands | Fur Mittens, Wool Mittens, Chilblain Wraps, Rimed Gauntlets | Rope-Burned Gloves, Tarred Wraps, Net-Mender's Gloves, Hook Gauntlets |
| Ring | Tin Ring, Cracked Ice Band, Rime Band, Antler Ring | Rope Ring, Brass Grommet, Bent Nail Ring, Shell Ring |
| Trinket | Hand Warmer, Tinder Pouch, Frozen Locket, Frozen Pocket Watch | Bosun's Whistle, Tide Table, Lead Plumb, Toll Token |
| Emberwright | Bed Warmer, Stove Poker, Kindling Axe, Coal Hod | Galley Tongs, Tar Ladle, Fire Bucket, Barge Brazier |
| Cutwick | Ice Awl, Pelt Knife, Rime Scraper, Frost Chisel | Net Knife, Gaff Hook, Rigging Knife, Oyster Knife |
| Bulwark | Snow Shovel, Ice Mallet, Rimed Buckler, Coal-Bin Lid | Hatch Board, Barrel Lid, Mooring Mallet, Capstan Bar |
| Lumen | Frosted Lantern, Rushlight, Carriage Lamp, Candle Lantern | Dock Lantern, Masthead Lamp, Bow Lamp, Harbour Lamp |
| Slagbinder | Stove Gun, Cold-Bore Cannon, Sledge Cannon, Iron-Banded Bore | Swivel Gun, Quay Cannon, Whaling Gun, Barge Cannon |

## Rules checked

- No banned word, no Ember-/Cinder-/Ash-/Smolder- prefix, no "of the" chains, no foe name reused as an item (Rimehound, Frost Jar, Snuffer, Hoarfrost Weaver, Dimhorn, Shoal Lurker, Barge Hauler, Bilge Pot, Bollard and Conchblower are avoided), and no name repeats across the Kiln, Foundry, Glarewell, Coldmarrow, Wrackline and all Treasures. Lines are one sentence of 12 words or fewer with no "!". Tests: tests/coldmarrow-wrackline-items.test.ts and the shared voice test in tests/foundry-glarewell-items.test.ts.
- Every rank-1 number equals the old literal (tested), so reference heroes keep their power; the fight-budget gate (`CHECK=1 npx tsx tools/matrix.ts`) passes on the converted hero files.

## Searches (29 Nov 2026)

All 91 names (80 plain, 11 Treasures, searched without "The") as exact phrases on [warcraft.wiki.gg](https://warcraft.wiki.gg) and [wowpedia](https://wowpedia.fandom.com) through their search APIs (control "Shield Slam": 548 hits on wiki.gg, 3 shown on wowpedia, so the search worked). Every name in the tables above returns 0 hits on both. Thirteen first picks had a hit, even a passing mention in page text, and were swapped:

| First pick | Hit | Became |
|---|---|---|
| Fingerless Gloves | WoW items (Shandris's Fingerless Gloves, 16 hits) | Wool Mittens ("Knitted Gloves" also hit) |
| Bone Ring | WoW items Etched Bone Ring, Demonic Bone Ring | Tin Ring ("Horn Ring" also hit) |
| Cold Iron Ring | WoW item Demontooth Cold Iron Ring | Rime Band |
| Flint Striker | WoW item Flint Striker | Frozen Locket |
| Fire Poker | text of the Twisting Nether page | Stove Poker |
| Ice Pick | a wiki.gg page Ice Pick | Ice Awl |
| Skinning Knife | WoW profession tool (797 hits) | Pelt Knife |
| Bone Knife | WoW items Runic Bone Knife, Bleached Bone Knife | Rime Scraper |
| Pea Coat | text of a wowpedia actor page | Docker's Coat |
| Signal Brazier | WoW objects (Ancestral Signal Brazier, 14 hits) | Barge Brazier |
| Gangplank | text of several WoW quests | Hatch Board |
| Deck Cannon | text of the Crashin' Thrashin' toy pages | Quay Cannon |
| Harpoon Gun | WoW items and objects (87 hits) | Whaling Gun |

Azeroth Survivors: wowsurvivors.com's home, about, mobile and download pages and its 10 guide pages (guides index, builds, equipment, how to play, paladin, progression, talents, tier list, updates, warrior) were fetched today, about 44,000 words of text: none of the 91 names appears, nor Tinderbox, Quilt, Shackle, Tallyman, Bargee, Ferry, Pitch, Sled or "Treasure" ("fender" appears only inside "Ardent Defender").
