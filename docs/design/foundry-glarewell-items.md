# Foundry and Glarewell items and Treasures (vision v2, Checkpoint 6, Treasures build step 2)

*Design, 29 Nov 2026. Step 2 of [treasures.md](treasures.md) "How engineering builds it": each place's item-name pass (plain gear and Treasure names, searched) and its 6 Treasures. Follows [world.md](world.md) (voice guide, banned words, fire-word budget, clay against iron) and the method of [kiln-items.md](kiln-items.md). Steve can veto any name or line; design then brings one searched replacement.*

## What changes

- Drops from **the Drowned Foundry** and **the Glarewell** take written names (`PLACE_ITEMS.foundry`, `PLACE_ITEMS.glarewell` in sim/content/items.ts) instead of RARITY_PREFIX + SLOT_NAMES. Common to Rare: four plain names per slot and four weapons per class, picked by the same name roll as before, so no seed, bot or grid moves.
- **Epic and up are Treasures** there (treasures.md rule 1): each place's 6 are added to `TREASURES`. These two places have no stand-in "court" pieces (that field is now optional and only the Kiln keeps its old ones), because every Epic-or-better drop there is a Treasure with its own name.
- Each place's set (Tidewalker, Glarewarden) now drops only as its set Treasure; `withSet` already stops at any place with Treasures. The converter (`toTreasures`) picks up old Tidewalker and Glarewarden pieces and the 10 rules below on load, as it did for the Kiln.
- Rank 1 is today's number exactly. `World.treasureNum(rule)` replaces the 12 literals in sim/world.ts (Phoenix Feather 1/2, Tidewalker twCut/twSurge, Wanderer's Wake 0.5, Shared Melt 0.5, Worrying Edge 0.025, Rallying Sweep 2, Splitting Cinders 0.15, Glarewarden gwHeal/gwDamage, Mirrorstep 0.5, Eclipse Glass 1.4, Piercing Cinders 1, Tempered Lob 3).

## The Treasures

| Place | Treasure | Slot | Class | Rule | Rank 1 / 2 / 3 | Its line |
|---|---|---|---|---|---|---|
| Foundry | The Cork Ring | Ring | all | Phoenix Feather | rise with 50 / 62 / 75% health | Push it under as often as you like; it comes back up. |
| Foundry | The Floodgate Key | Trinket | all | Tidewalker set | 2-piece / + 3-piece / both x1.25 | It opened the sluice the night the river came in. |
| Foundry | The Dowager's Shawl | Chest | Emberwright | Wanderer's Wake | Blink recovery x0.5 / 0.45 / 0.4 | She wore it into the flood, and it has steamed ever since. |
| Foundry | The Diver's Helm | Head | Slagbinder | Shared Melt | you get 50 / 62 / 75% of the plating | Built for one diver, and shared by two on the way up. |
| Foundry | The Drain Hook | Weapon | Cutwick | Worrying Edge | +2.5 / 3.1 / 3.75% a stack | It worries at a blockage until something gives. |
| Foundry | The Boiler Door | Weapon | Bulwark | Rallying Sweep | +2 / 2.5 / 3 Resolve a foe | It held the steam in; now it holds the crowd off. |
| Glarewell | The Heir's Prism | Trinket | all | Splitting Cinders | 15 / 19 / 22% to a nearby foe | It splits every beam in two and keeps both halves. |
| Glarewell | The Lens-Grinder's Coat | Chest | all | Glarewarden set | 2-piece / + 3-piece / both x1.25 | Its maker knew where every beam would land. |
| Glarewell | The Mirror Gloves | Hands | Cutwick | Mirrorstep | afterimage hits for 50 / 62 / 75% | Whatever they do, a second pair does a moment later. |
| Glarewell | The Smoked-Glass Visor | Head | Lumen | Eclipse Glass | +40 / 50 / 60% Radiant Burst damage | The Heir watched the cold sun through it and grew colder. |
| Glarewell | The Burning Glass | Weapon | Emberwright | Piercing Cinders | passes 1 / 2 / 3 small foes | It gathers light to a point that goes straight through. |
| Glarewell | The Spyglass Gun | Weapon | Slagbinder | Tempered Lob | +3 / 4 / 5 Slag on a Brittle foe | A spyglass bored out to fire, and it still finds the cracks. |

Slots, classes and rules are the treasures.md table unchanged. Theme fits: a cork always comes back up (rise again); the floodgate key let the tide in (keep moving); the Dowager's shawl steams wherever it goes (Blink burns its path); a diving helm shared on the way up (plating shared); a drain hook worries at a blockage (stacks on one foe); a boiler door holds back a crowd (Resolve per extra foe); a prism splits a beam (damage splits to a nearby foe); a lens-grinder knows where the beam lands (step out of a marked attack); mirror gloves move twice (the afterimage); smoked glass for looking at the sun (more damage, less heal); a burning glass focuses light straight through (piercing orbs); a spyglass finds the cracks (Brittle foes).

## Plain gear (Common to Rare)

Materials follow world.md: Wick things a delver left behind are iron, brass, cloth and oilskin; the Foundry is a flooded works of pipes, valves and boilers; the Glarewell is a lens-tower of glass, lamps and black cloth against the Glare.

| Slot | The Drowned Foundry | The Glarewell |
|---|---|---|
| Head | Sou'wester, Brass-Rimmed Cap, Steam Goggles, Dented Tin Helm | Dark Spectacles, Wide-Brim Hat, Peaked Hood, Black Felt Cap |
| Chest | Oilskin Coat, Riveted Vest, Sodden Jerkin, Waxed Canvas Tunic | Black Wool Cloak, Grey Linen Robe, Glass-Scale Vest, Lamplighter's Tunic |
| Hands | Wet Leather Gloves, Pipe-Fitter's Gloves, Gasket Wraps, Pump-Hand Gauntlets | Soot-Black Gloves, Glazier's Gloves, Polishing Wraps, Ink-Stained Mitts |
| Ring | Brass Washer, Iron Nut, Hose Clamp, Valve Ring | Lens Ring, Mirror-Chip Ring, Jet Signet, Pewter Band |
| Trinket | Pressure Gauge, Brass Float, Drowned Cog, Grease Tin | Shaving Mirror, Reading Glass, Spent Taper, Lens Cap |
| Emberwright | Stoking Iron, Firebox Shovel, Coal Scuttle, Grate Hook | Hand Brazier, Charcoal Tongs, Coal Bucket, Footwarmer |
| Cutwick | Rope Knife, Pipe Cutter, Rust Shears, Gutting Hook | Wick Trimmer, Glass Cutter, Penknife, Bevel Knife |
| Bulwark | Hatch Cover, Valve Wheel, Rivet Hammer, Brass Spanner | Lens Shield, Pillar Slab, Bell Hammer, Lamppost Maul |
| Lumen | Storm Lantern, Miner's Lamp, Signal Lamp, Tin Lantern | Bullseye Lantern, Hooded Lamp, Chimney Lamp, Beacon Glass |
| Slagbinder | Boiler-Pipe Cannon, Steam Gun, Flanged Bore, Drainpipe Gun | Lens-Sight Cannon, Long Brass Bore, Tripod Gun, Lookout Gun |

## Rules checked

- No banned word, no Ember-/Cinder-/Ash-/Smolder- prefix, no "of the" chains, no foe name reused as an item (Kettle, Platter, Ballast, Jug, Inkpot, Snuffer, Bilge are avoided), and no name repeats across the Kiln, Foundry, Glarewell and all Treasures. Lines are one sentence of 12 words or fewer with no "!". Tests: tests/foundry-glarewell-items.test.ts.
- Every rank-1 number equals the old literal (tested), so reference heroes keep their power; the fight-budget gate (`CHECK=1 npx tsx tools/matrix.ts`) passes on the converted hero files.

## Searches (29 Nov 2026)

All 92 names (80 plain, 12 Treasures, searched without "The") as exact phrases on [warcraft.wiki.gg](https://warcraft.wiki.gg) and [wowpedia](https://wowpedia.fandom.com) through their search APIs (control "Shield Slam": 548 hits on wiki.gg, so the search worked). Every name in the tables above returns 0 hits on both. Thirteen first picks had a hit, even a passing mention in page text, and were swapped:

| First pick | Hit | Became |
|---|---|---|
| Chain Link | WoW item Old Chain Link | Hose Clamp |
| Copper Coil | text of the item Charged Condenser Jar | Valve Ring |
| Corked Bottle | a wowpedia page Corked Bottle | Grease Tin |
| Pipe Wrench | text of the quest Ready the Air Force | Brass Spanner ("Spanner" alone is in Arclight Spanner) |
| Ship's Lantern | WoW item Dark Ship's Lantern | Tin Lantern |
| Tinted Spectacles | text of Historical Perspective Shifters | Dark Spectacles |
| Blinkered Hood | WoW item Blinkered Hood | Peaked Hood |
| Pocket Mirror | WoW item Fancy Pocket Mirror | Shaving Mirror |
| Magnifying Glass | WoW items (Rax's Magnifying Glass, 78 hits) | Reading Glass |
| Candle Stub | WoW item Gray Candle Stub | Spent Taper |
| Letter Opener | WoW items (Nobleman's Letter Opener, 297 hits) | Penknife |
| Reflector Shield | wowpedia matched the spell Reflective Shield | Lens Shield |
| Tower Mortar | text of the Cannoneer page | Lookout Gun |

(Taper Tongs searched clean but became Charcoal Tongs so "taper" is not used twice.)

Azeroth Survivors: wowsurvivors.com's home, about and 10 guide pages (builds, equipment, how to play, paladin, progression, talents, tier list, updates, warrior) were fetched today, about 39,500 words of text: none of the 92 names appears, nor Cork, Floodgate, Dowager, Shawl, Prism, Spyglass, Boiler or "Treasure".
