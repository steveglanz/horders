# Treasures (vision v2, Checkpoint 6)

*Design, 29 Nov 2026. Pillar 3 (short, fair, and it always pays) and pillar 5 (one world, one voice). Plan of record: roadmap.md "What changes" ("Mythics, weapon effects, verb sets: merge into about 40 named Heirlooms, each tied to a place; duplicates temper"), vision.md section 4 (loot rows) and section 9 (CP6 design and engineering rows). The name is Treasures, not Heirlooms, because Heirlooms is a WoW item system (rename-map.md, "Systems"). World line (world.md): "About 40 named things of the Court's, each tied to a place, each one changes a rule." Steve can veto any ruling or name here.*

## What a Treasure is

A Treasure is a named thing the Court owns, stolen from one place. It is an Epic, Legendary or Mythic item with three fixed parts:

- **A place.** It drops there, and in the two group places, which hold the Court's spoils from every layer ([group-items.md](group-items.md)). The Journal (CP6) shows its place.
- **A slot, and sometimes a class.** A class Treasure drops only for that class, like today's class Mythics.
- **One rule.** Every rule is one of today's 36 rule-changers: 14 Mythic effects, 10 class weapon effects and 12 verb sets (sim/content/items.ts `MYTHICS`, `WEAPON_FX`; sim/content/sets.ts `SETS`). No rule is new in this pass.

Plain gear (Common to Rare) stays as it is: stats, a written name per place, no rule.

## The rules (the simplest that meet the plan)

1. **Every Epic-or-better drop from a place with Treasures is a Treasure.** The rarity roll, the odds (`LOOT`), the pity Epic and the first-clear floor are all unchanged. When a drop rolls Epic or better, it becomes one of that place's Treasures that the hero's class can find. Which one is taken from the drop's existing rolls (slot roll and name roll), so the run's random stream is unchanged; the item takes the Treasure's slot, and its stats roll for that slot.
2. **Rarity still means stats.** An Epic, Legendary and Mythic copy of the same Treasure have the same rule. Rarity sets the bonus stats, colour, salvage value and Forge cost, as today. "Mythic" now names only the top rarity, not an effect (one word, one meaning).
3. **A second copy raises its rank, up to rank 3.** A Treasure the hero already holds (worn or in bags) never lands in the bags twice. At the end of the run the held one goes up a rank, and if the new copy is better (higher rarity, or the same rarity and a higher item level) the held one takes the new copy's rarity, item level and stats. A copy of a rank-3 Treasure is broken down for its rarity's salvage embers. The end screen says so in one line each: "A second Taster's Ring: yours is now rank 2." / "Your Taster's Ring is at its best. 20 embers instead." So a rare drop still matters at hour 50, and it never clutters the bags.
4. **Rank 1 is today's effect, exactly.** Rank 2 and rank 3 raise the rule's main number (table below): about x1.25 and x1.5 of rank 1, rounded. A set Treasure works differently, because a set had two bonuses: rank 1 gives the old 2-piece bonus, rank 2 adds the old 3-piece bonus, rank 3 raises both numbers by x1.25. One Treasure now does what three set pieces did, which frees two slots.
5. **The Forge works on Treasures like any item.** Upgrade raises the item level, with the rarity's cost. "Salvage all" never touches a Treasure. Today it keeps Epic, Mythic and any item with a rule, but not a plain Legendary (sim/hero.ts:837); the build adds Legendary and `treasure`.
6. **Nothing is lost.** Old saves convert (below). The pity counter, the first-clear floor and the boss's item are unchanged.

The word is **rank**, not temper. The Forge's Temper button and the Dowager Bellows' Temper already use "temper", and a third meaning would break one word, one meaning. world.md's line "A second copy tempers it" changes to "A second copy raises its rank" in this PR.

## The 31 launch Treasures, by place

Each solo place has 4 class Treasures (2 weapons and 2 others, each for a different class, so every class can find something in 4 of the 5 solo places), its verb set, and one of the four shared Mythics. Each class has exactly 4 class Treasures in all: its 2 weapon effects and its 2 class Mythics. The group places start with their set only.

Names: only the Kiln's are written here. They reuse six of the ten Kiln stand-in names from kiln-items.md (searched 27 Nov, searched again today, below), with their lines unchanged. Every other place's Treasure names are written with that place's item-name pass (rename-map section 7) and searched then. Until a place has names, it keeps today's drops.

| Place | Slot | Class | Rule (today's id) | Rank 1 / 2 / 3 (the main number) |
|---|---|---|---|---|
| **The Kiln Depths** | Ring | all | Glutton's Gem (`gluttonsGem`) | +25 / 31 / 38% experience |
| | Hands | all | Kilnbreaker set (`kilnbreaker`) | 2-piece / + 3-piece / both x1.25 |
| | Head | Bulwark | Tethered Shield (`tetheredShield`) | Charge window 4 / 5 / 6 s |
| | Weapon | Emberwright | Banked Flame (`bankedFlame`) | 5th orb x2.5 / 3.1 / 3.75 |
| | Weapon | Cutwick | Cast-Cutter (`castCutter`) | +35 / 44 / 53% to a casting foe |
| | Weapon | Lumen | Rebuking Light (`rebukingLight`) | +25 / 31 / 38% to a casting foe |
| **The Drowned Foundry** | Ring | all | Phoenix Feather (`phoenixFeather`) | Rise with 50 / 62 / 75% health |
| | Trinket | all | Tidewalker set (`tidewalker`) | 2-piece / + 3-piece / both x1.25 |
| | Chest | Emberwright | Wanderer's Wake (`wanderersWake`) | Blink recovery x0.5 / 0.45 / 0.4 |
| | Head | Slagbinder | Shared Melt (`moltenCore`) | You get 50 / 62 / 75% of the plating |
| | Weapon | Cutwick | Worrying Edge (`worryingEdge`) | +2.5 / 3.1 / 3.75% a stack |
| | Weapon | Bulwark | Rallying Sweep (`rallyingSweep`) | +2 / 2.5 / 3 Resolve a foe |
| **The Glarewell** | Trinket | all | Splitting Cinders (`splittingCinders`) | 15 / 19 / 22% to a nearby foe |
| | Chest | all | Glarewarden set (`glarewarden`) | 2-piece / + 3-piece / both x1.25 |
| | Hands | Cutwick | Mirrorstep (`mirrorstep`) | Afterimage hits for 50 / 62 / 75% |
| | Head | Lumen | Eclipse Glass (`eclipseGlass`) | +40 / 50 / 60% Radiant Burst damage |
| | Weapon | Emberwright | Piercing Cinders (`piercingCinders`) | Passes 1 / 2 / 3 small foes |
| | Weapon | Slagbinder | Tempered Lob (`temperedLob`) | +3 / 4 / 5 Slag on a Brittle foe |
| **The Coldmarrow** | Hands | all | Giant's Bane (`giantsBane`) | +30 / 37 / 45% to elites and bosses |
| | Trinket | all | Hearthkeeper set (`hearthkeeper`) | 2-piece / + 3-piece / both x1.25 |
| | Chest | Emberwright | Banked Heart (`bankedHeart`) | 15 / 19 / 22 Heat a kill |
| | Ring | Lumen | Anchored Dawn (`anchoredDawn`) | Sanctuary +50 / 62 / 75% longer |
| | Weapon | Bulwark | Warding Sweep (`wardingSweep`) | Shield 1.5 / 1.9 / 2.25% of max health |
| | Weapon | Slagbinder | Clinging Slag (`clingingSlag`) | Burn 6 / 7.5 / 9 a second |
| **The Wrackline** | Hands | all | Wrackrider set (`wrackrider`) | 2-piece / + 3-piece / both x1.25 |
| | Head | Cutwick | Red Ledger (`redLedger`) | Execution doubles below 50 / 55 / 60% |
| | Chest | Bulwark | Ringwall Vow (`ringwallVow`) | Guards every side for 20 / 25 / 30% |
| | Ring | Slagbinder | Clinker Crown (`clinkerCrown`) | Brittle lasts x2 / 2.5 / 3 |
| | Weapon | Lumen | Tender Light (`tenderLight`) | Sunmote heal x2 / 2.5 / 3 below half |
| **The Hammerdeep** | Chest | all | The Iron Uncle's Mail: Deepguard set (`deepguard`) | 2-piece / + 3-piece / both x1.25 |
| **The Strongroom** | Trinket | all | Uncle Glut's Toothpick: Crawsplitter set (`crawsplitter`) | 2-piece / + 3-piece / both x1.25 |

Checks on the table: 10 weapons (2 per class), 10 class Mythics (2 per class), 4 shared Mythics, 7 sets = 31. Each solo place has at least one Treasure every class can find (its set), so an Epic drop there is never empty. The numbers in the last column are today's literals in sim/world.ts (for example `1.3` for Giant's Bane at world.ts:7916, `2.5` for Banked Flame at world.ts:6511, `0.5` for Wanderer's Wake at world.ts:2048).

Theme fits, for the Kiln (the one place named here): the Taster tests everything by biting it, and the ring feeds you experience; the Urn Warden's Lid is a lid thrown like a shield; the Peephole Lamp watches casters; the Wheel Knife cuts casts free; the Stoker's Last Tongs bank a big coal; the Kiln Mother's Mitts carry the Kiln's own set (Quench a cast).

**Retired stand-ins, kept for later Treasures:** The Kiln Mother's Apron, The First Witness Cone, The Kiln's Spare Door and The Bellows Nozzle no longer drop once the Kiln has Treasures. They are already searched, so they are the first names for new Kiln Treasures.

## Getting to about 40

The vision's launch ceiling is about 40 (vision.md "Launch ceiling"). The 31 above are all converted rules. The last 9 or so are new rules, mostly for the two group places (each has only its set; the Strongroom's guaranteed raid Epic would rank its one Treasure to 3 within a few clears, so it needs more before step 4 ships), and are written after the event log has pick and win data for the 31, the same way Fusions wait (blueprints.md step 6). The five held places' sets (Ventwalker, Kinbound, Relayer, Platewalker, Handover) become those places' Treasures when each place returns with a season (vision.md: "about 6 Heirlooms" a season). Until then they drop as they do today.

## Old saves

A converter runs once on load (sim/hero.ts, with tests), and only for rules whose place has Treasures:

- An item with a Mythic effect, a weapon effect or a set becomes that rule's Treasure. It keeps its id, slot, rarity, item level and stats, so a worn item stays worn and a reference hero's power does not move. It gets the Treasure's name and line.
- Two or more items with the same rule: the best one (worn first, then rarity, then item level) becomes the Treasure, at rank = copies held, up to 3. The others lose the rule and become plain items with the same stats.
- Set pieces: n pieces of one set become one Treasure at rank max(1, n - 1) (2 pieces kept the 2-piece bonus, 3 kept both). The other pieces become plain items. One piece alone becomes rank 1, which is a small gain, never a loss.
- Plain Epic-and-up pieces with no rule (the Kiln stand-ins) are left as they are.

The balance reference heroes (heroes-r2) wear 36 Mythic, 21 weapon-effect and 15 set items between them. With rank 1 equal to today, the converted files give the same loadout, except for lone set pieces and extra copies. The gate (`CHECK=1 npx tsx tools/matrix.ts`) must pass on the converted files.

## How engineering builds it (one PR each, no switches)

1. **The engine and the Kiln.** `TREASURES` table in sim/content/items.ts (id, place, slot, class, rule, name, line, rank numbers); `Item.treasure` and `Item.rank`; makeItem turns an Epic-or-better drop at a place with Treasures into one (rule 1, no new random calls); `loadoutFrom` reads the rule from the Treasure; a `treasureRank` lookup in sim/world.ts replaces the literal for the six Kiln rules; the rank-up and break-down at the end of the run (rule 3) in applyRun with its end-screen line; the tooltip shows "Treasure · rank 1 of 3", the line and the rule (client/ui.ts); `withSet` stops for a place with Treasures; the converter for the six Kiln rules; tests (rule 1 keeps the random stream, a dupe ranks up, rank 3 breaks down, the converter keeps a reference hero's loadout). Gate must pass.
   *Built 29 Nov 2026 (engineering step 1). Notes from the build:* the pick uses the slot roll and the item's id (as `weaponFxFor` does), because the name rolls come after the stats, which must already roll for the Treasure's slot; still no new random call. A better copy improves the held one at rank 3 too, so a rarer copy is never wasted, and the copy still pays its embers. A set Treasure fills its set's whole Collection page, since the pieces no longer drop. A copy picked up mid-run plays at the worn one's rank. A rule from a place without Treasures yet (a Foundry Mythic that rolls Glutton's Gem) joins the Treasure at the end of the run, like the converter: the held one gains a rank and the copy becomes plain. At a rank-3 Kilnbreaker, the exposed foe's +15% uses the hitter's rank.
2. **Foundry and Glarewell:** each place's item-name pass (plain gear and Treasure names, searched) and its 6 Treasures. Built 29 Nov 2026: [foundry-glarewell-items.md](foundry-glarewell-items.md).
3. **Coldmarrow and Wrackline:** the same. Built 29 Nov 2026: [coldmarrow-wrackline-items.md](coldmarrow-wrackline-items.md).
4. **The group places,** the rest of the converter, and the Collection book's Mythic, weapon-effect and set pages handed to the Journal (CP6 Journal item). Group places and converter built 29 Nov 2026: [group-items.md](group-items.md) (half a group place's Epic-or-better drops are any solo Treasure the class can find). The Journal hand-off is its own PR. Journal hand-off built 29 Nov 2026 (journal.md next step 1): the Journal's Finds page is now Treasures.
5. **About 9 new Treasures** from event-log data. *Batch 7 step 1 (15 Dec 2026) added 12 without waiting for that data: the five later places' sets as Treasures, one new rule per later place, and one more each for the Hammerdeep and the Strongroom, 43 in all ([later-places-items.md](later-places-items.md)).*

The run_end event could later record which Treasure was found; any new field updates privacy.html and event-log.md in the same PR (event-log.md rule).

## Unlock curve

Unchanged from unlock-curve.md: the word "Treasures" first shows when the first one drops. The first-clear floor makes that the first tier-4 boss for most players (tiers 4 to 9 floor at Epic), in hours 5 to 20 as planned. A lucky Kiln Epic at tiers 1 to 3 shows it earlier; that is fine, since a Treasure explains itself in its tooltip.

**Changed 11 Dec 2026 (top ten step 11, "the free part shows depth"):** the first-clear floor's Epic step now starts at tier 3 (`FIRST_CLEAR_LADDER` in sim/world.ts: Rare t1-2, Epic t3-9, Legendary t10-14, Mythic t15+). Only the Kiln opens at tier 3, and a Kiln Epic is always a Kiln Treasure, so every hero holds one by the time the Kiln Mother falls at tier 3, before the Foundry opens. Losing at tier 3 keeps the floor waiting (a first clear is a win at your highest tier). Quick Delve and Keys never count as a first clear.

## Searches (29 Nov 2026)

- The six Kiln names, exact phrase on warcraft.wiki.gg's search API: The Taster's Ring, The Kiln Mother's Mitts, The Urn Warden's Lid, The Stoker's Last Tongs, The Wheel Knife, The Peephole Lamp all return 0 hits. Control "Shield Slam" returns 548, so the search worked. Wowpedia's API did not answer the same query today; it was searched for all six on 27 Nov (kiln-items.md, no match).
- Azeroth Survivors (wowsurvivors.com front page, fetched today): none of the six names, and no "treasure" or "heirloom".
- "Treasures" itself and "rank" are plain words; Treasures was settled in rename-map.md (#877).
- No other new names are added in this spec.
