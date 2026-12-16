# The later places' items and Treasures (batch 7 step 1)

*Design and build, 15 Dec 2026. Roadmap batch 7 step 1, "Loot that belongs to every place" (roadmap.md). Same pattern as [group-items.md](group-items.md): written plain gear per place, and Treasures. Steve can veto any ruling, rule or name here.*

## What changes

- `PLACE_ITEMS` (sim/content/items.ts) for the Ashvents, Pressworks, Crucible, Smeltery and Flue: 4 plain names per slot and 4 weapons per class, in each place's voice (world.md). Same two name rolls as before, so no seed moves.
- 12 new `TREASURES` rows, 43 in all: each of the five places gets its own verb set as a Treasure (the sets were already written, sim/content/sets.ts) and one more Treasure with a new rule; the Hammerdeep and the Strongroom get one more each.
- Every place in `DUNGEONS` now has written gear and at least 2 Treasures (`tests/later-places-items.test.ts`).
- All seven group places and raids hold the Hoard the same way (`GROUP_HOARD`): an Epic-or-better drop with an even item id is one of the place's own Treasures, an odd one is any solo place's Treasure the class can find (group-items.md). No random call is added.
- Loose set pieces no longer drop anywhere (`withSet` stops for a place with Treasures, and every place has them now). Old Ventwalker, Relayer, Kinbound, Platewalker and Handover pieces become those Treasures on load (rank max(1, n - 1)), as the other sets did.
- The five sets now scale at rank 3 (x1.25 on both numbers) through `World.treasureNum`, like the other seven.

## The seven new rules

treasures.md said the last Treasures would be new rules. Each answers its place's must-do (world.md "places" table, the door blurbs). They are kept as Mythic-shaped rules with `court: true` (sim/content/items.ts `MYTHICS`) so the engine, tooltip, Journal and converter need no new rule kind; `court: true` keeps them out of the Mythic roll (`mythicPool`) and out of the old Mythic book and its rewards (`MYTHIC_IDS`), so no seed and no Collection reward moves. The tooltip shows only the rule's text (the Treasure's name is its name), and they draw no buff chip.

| Place | Must-do | Treasure | Slot | Rule (id) | Rank 1 / 2 / 3 | Its line |
|---|---|---|---|---|---|---|
| The Ashvents | Fill each gold vent | The Vent-Keeper's Ring | Ring | Filling a gold circle when it lands shields you for 8% of your health (`ventWard`) | 8 / 10 / 12% | She kept both vents full, and neither ever burned her. |
| The Pressworks | Take turns under the press | The Pressman's Apron | Chest | Taking a Downstroke heals you 6% of your health (`pressTurn`) | 6 / 7.5 / 9% | Stand your turn under the press; the apron takes the rest. |
| The Crucible | A ladle (Ladle Pour, tank swap) | The Ladle Rag | Hands | Ladle Burn burns you 30% less (`ladleCool`) | 30 / 37 / 45% | Wrapped round her ladle longer than Wick has stood. |
| The Smeltery | Hit its back, not its plates (the tank holds the front) | The Pourer's Visor | Head | Anywhere but behind the Colossus, you take 6% less damage (`frontGuard`) | 6 / 7.5 / 9% | Made to look a furnace in the face. |
| The Flue | Pass the Decree | The Sweep's Ring | Ring | Passing a Decree on heals you 8% of your health (`decreeRelief`) | 8 / 10 / 12% | A sweep never keeps the soot, and neither should you. |
| The Hammerdeep | A tank holds the Anvilfall | The Anvil-Struck Helm | Head | An Anvilfall on you hits 15% less (`anvilBrace`) | 15 / 19 / 22% | It took his Anvilfall once and kept the dent as a lesson. |
| The Strongroom | Break the Craw to free who he swallows | Uncle Glut's Swallowed Ring | Ring | Spat out of the Craw, you heal 20% of your health (`crawExit`) | 20 / 25 / 30% | It came back out. So will you. |

Every class can find every one (no class Treasures in these places), and no place has two Treasures in one slot. Shields cap at 20% of health, as the Sled Board's does.

## The set Treasures

| Place | Treasure | Slot | Set (verb) | Its line |
|---|---|---|---|---|
| The Ashvents | Cousin Fork's Hood | Head | Ventwalker (split up) | Two hoods in one, for a flame that's in two places. |
| The Pressworks | Cousin Stamp's Gloves | Hands | Relayer (take turns) | He shakes every hand, then says 'Next.' |
| The Crucible | Grandmother Slag's Wedding Ring | Ring | Kinbound (cover each other) | She never let go of anything, least of all family. |
| The Smeltery | The Spare Back Plate | Chest | Platewalker (get behind him) | Its back was never plated. This is what they left off. |
| The Flue | The Regent's Seal | Trinket | Handover (pass it on) | By order of the Regent: pass it on. |

A set Treasure works like the others: rank 1 is the 2-piece bonus, rank 2 adds the 3-piece, rank 3 raises both by x1.25. Court names lead without "The" (world.md).

## Plain gear (Common to Rare)

The Ashvents: sulphur, smoke, clinker and grates, and things in twos. The Pressworks: ink, grease, dies and blanks. The Crucible: ladles, lids, skimmers and dross, all old and all kept. The Smeltery: billets, tap holes, flywheels, swarf and spare plates. The Flue: sweeps' soot and brushes, and the criers' and beadles' office.

| Slot | The Ashvents | The Pressworks | The Crucible | The Smeltery | The Flue |
|---|---|---|---|---|---|
| Head | Smoke Hood, Vent Cap, Sulphur Mask, Twin-Peak Cap | Pressman's Cap, Ink-Stained Cap, Grease-Slick Helm, Stamped Visor | Pot-Rim Helm, Dross-Crusted Cap, Skimmer's Hood, Tin Bonnet | Riveted Clay Helm, Tapper's Hood, Swarf-Cut Cap, Rivet-Crowned Helm | Sweep's Cap, Beadle's Hat, Sooty Topper, Chimney Cowl |
| Chest | Draught Coat, Vent-Keeper's Smock, Sulphur-Stained Vest, Smoke-Cured Jerkin | Press Apron, Grease Smock, Ink-Spattered Coat, Stamped Tabard | Pot-Stirrer's Smock, Spill-Scarred Apron, Dross Mail, Pot-Holder Coat | Plate-Front Vest, Billet-Burned Coat, Smelter's Apron, Swarf-Torn Smock | Sweep's Coat, Beadle's Coat, Soot-Black Waistcoat, Crier's Tabard |
| Hands | Grate Gloves, Sulphur Mitts, Clinker-Picker's Gloves, Smoke-Black Wraps | Press-Hand Gloves, Grease Gloves, Inky Mitts, Pinched Gauntlets | Pot-Holder Mitts, Ladle Gloves, Spill Gloves, Stirring Gauntlets | Tapping Gloves, Billet Mitts, Swarf Gloves, Front-Plate Gauntlets | Sweep's Gloves, Soot Mitts, Brush-Hand Gloves, Crier's Gloves |
| Ring | Forked Ring, Twin Band, Sulphur Ring, Grate Ring | Die Ring, Stamped Ring, Blank Band, Press-Bolt Ring | Pot-Handle Ring, Dross Ring, Old Copper Ring, Spoon Ring | Billet Ring, Tap-Hole Ring, Flywheel Ring, Slag-Plug Ring | Writ Ring, Office Ring, Chimney-Pot Ring, Soot Ring |
| Trinket | Sulphur Match, Fork Token, Smoke Pipe, Two-Headed Coin | Struck Blank, Spare Die, Grease Horn, Inked Stamp | Cooled Drip, Pot Scraping, Dented Dipper, Cooled Spatter | Swarf Curl, Cooled Billet, Tap Plug, Clay Fingernail | Crier's Bell, Folded Writ, Soot Bag, Brass Badge |
| Emberwright | Vent Rake, Clinker Hook, Firebox Poker, Twin Tongs | Press Tongs, Oil Ladle, Heating Iron, Grease Brazier | Long Ladle, Pot Hook, Dross Rake, Stirring Paddle | Tapping Bar, Billet Tongs, Smelter's Rake, Tap-Hole Poker | Flue Rake, Soot Shovel, Chimney Poker, Sweep's Scraper |
| Cutwick | Forked Knife, Clinker Pick, Grate Knife, Twin Skewers | Paper Knife, Die Punch, Burr Knife, Edge Trimmer | Skimming Knife, Pot Scraper, Dross Pick, Spoon Knife | Swarf Knife, Plate Chisel, Tap Spike, Seam Knife | Sweep's Knife, Seal Cutter, Writ Knife, Brush Knife |
| Bulwark | Vent Cover, Grate Shield, Hearth Fender, Stoking Maul | Press Plate, Platen Shield, Die Block, Flat Mallet | Great Pot Lid, Stirring Oar, Dross Mallet, Pan Shield | Spare Plate, Flywheel Shield, Billet Hammer, Tapping Sledge | Flue Door, Chimney Plate, Beadle's Mace, Office Shutter |
| Lumen | Sulphur Lamp, Vent Lantern, Forked Candle, Fume Lamp | Press-Room Lamp, Inkwell Lamp, Oil-Can Lamp, Night-Shift Lantern | Drip Lamp, Stirring Lamp, Copper Lamp, Ladle Lamp | Smelter's Lamp, Tap Light, Furnace-Eye Lamp, Billet Lantern | Sweep's Lamp, Chimney Lantern, Office Lamp, Crier's Lantern |
| Slagbinder | Vent Gun, Twin-Barrel Gun, Sulphur Cannon, Clinker Gun | Stamp Gun, Punch Gun, Die-Bore Cannon, Press Cannon | Pour Gun, Ladle Cannon, Dross Bore, Pot-Belly Gun | Billet Gun, Swarf Cannon, Flywheel Gun, Tap-Hole Bore | Chimney Gun, Flue Cannon, Soot Gun, Stack Bore |

## Rules checked

- Voice guide (tests/later-places-items.test.ts, the same regex as the other places): no banned words, no Ember-/Cinder-/Ash- prefixes, Treasure lines of 12 words or fewer, no name used twice across every place and Treasure.
- No seed moves: plain names use the same two rolls; the Treasure pick adds no random call; court rules are never rolled as Mythics.
- Journal: with all 12 places reached the Treasures page lists 43 rows in 12 place blocks, every row a 44 px tap (`tools/treasureshots.cjs`, 390x844; shots in project files horders/design/batch7-step1/).

## Searches (15 Dec 2026)

All 212 names (200 plain, 12 Treasures, searched without "The") were searched as exact phrases in page text on [warcraft.wiki.gg](https://warcraft.wiki.gg) and [wowpedia](https://wowpedia.fandom.com) through their search APIs (control "Gladiator's Plate Gauntlets": 311 hits on wiki.gg, 3 shown on wowpedia, so the search worked, apostrophes included). Six first picks had a hit and were swapped; the swaps all returned 0 on both:

| First pick | Hit | Became |
|---|---|---|
| Smoke Lamp | WoW item Smoke Lamp | Fume Lamp |
| Oil Can | text of 33 wiki pages (Aromatic Fish Oil and others) | Grease Horn |
| Bent Spoon | WoW item Bent Spoon | Dented Dipper |
| Stirring Stick | WoW item Cookie's Stirring Stick | Cooled Spatter |
| Plated Helm | WoW item Bone-Plated Helm | Riveted Clay Helm |
| Plate Gauntlets | WoW items (657 hits) | Front-Plate Gauntlets |

The seven new rules have no names of their own (the Treasure's name stands for its rule), so no rule name needed a search.

Azeroth Survivors: wowsurvivors.com's home, about and guide pages (index, builds, equipment, how to play, progression, talents, tier list, updates) were fetched today, about 41,000 words: none of the 212 names appears, nor sulphur, ladle, billet, decree, crucible, colossus, flue, swarf or dross.
