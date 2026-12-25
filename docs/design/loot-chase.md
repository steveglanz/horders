# Loot chase: best in slot, one chest a delve (20 Dec 2026)

Steve, 20 Dec 17:40Z: make loot the key. Players chase **best in slot** (the best piece they can get at their level for that slot). One piece of loot per delve that is **likely an upgrade** should make people want to keep delving. Higher delves and levels give rarer, stronger gear. **Rings** are much stronger but very rare. **Amulets** give a small random buff to one of your skills. Delves can give **chests of different rarities** instead of single drops. 17:41Z: there could also be **talents for loot and for your delve**, not only for your character.

This doc is the loot *system*. The victory splash, fallen boss, and chest shake/open animation belong to the thread "Build the loot win screen" (the UI work); this doc only says what data the chest gives it (section 6).

Nothing here is built yet. **Steve picked A, one chest per won delve (20 Dec 18:18Z).** Build steps are roadmap.md batch L.

## 1. What loot does today (measured)

The system: 6 slots (weapon, head, chest, hands, ring, trinket) and 6 rarities (`LOOT` in sim/content/items.ts). Foes drop bags all through a delve (trash, elite, named, boss tables), plus a 1-item end chest on a win. Epic and better from a place becomes one of that place's named Treasures; copies rank it up to 3, then break down for embers. Item level = hero level + tier - 1 (+2 on a win, + Key bonus). The Forge raises a worn piece to one level above the best that can drop (`FORGE_LEVEL_LEAD`), and Refire goes past that once you are capped.

Probe: the bot climbs the Kiln from a fresh hero for 100 delves, equips its best after each delve, salvages the rest and spends embers at the Forge, as tools/progression.ts does. "Upgrade" = a piece that came home and beat what that slot wore before the delve (`itemScore`). Seeds `run x 7919`.

| Delves (bot play time) | Items a delve | Slots upgraded a delve | Delves with no upgrade |
|---|---|---|---|
| 1-10 (38 min) | 8.7 | 1.9 | 0 of 10 |
| 11-20 (82 min) | 8.7 | 0.9 | 3 of 10 |
| 21-30 (115 min) | 7.2 | 0.2 | 8 of 10 |
| 31-40 (141 min) | 6.0 | 0.3 | 7 of 10 |
| 41-50 (168 min) | 7.8 | 0.1 | 9 of 10 |
| 51-100 (267 min) | 7.5 | **0.0** | **50 of 50** |

Emberwright shown. Bulwark, Lumen and Cutwick are the same shape: 1.7-2.0 upgrades a delve in the first 10, then **0 upgrades in every delve from 41 or 51 on**. Without the Forge it is barely different (0.0-0.3 a delve after delve 40), so the Forge is not the main cause.

Why it dries up:
1. **Item level stops.** The bot reaches tier 15 by about delve 20 and level 20 by about delve 55. After that every drop has the same item level, forever (only Key runs add more).
2. **Too many weak drops.** 7-9 items a delve, nearly all Common to Rare, while the hero already wears Mythic Treasures and Rares raised by the Forge. Hero at the end: Mythic weapon, hands and ring, Rare head, chest and trinket. Epic+ only comes as Treasures, and by then they are copies that break down for embers (about 3 a delve).
3. **The Forge keeps worn pieces one level ahead** of anything that can drop, so a same-rarity drop can never win on item level.

This is the same "none better" the min-maxer and veteran reported at hour 10 (roadmap fix 7c: 191 Key drops, 0 better than worn).

Files: project files horders/design/loot-chase-20dec/ (probe `_lootprobe.ts`, model `_chestmodel.ts`, outputs). Copy a probe into tools/ to run it: `CLS=bulwark RUNS=100 npx vite-node tools/_lootprobe.ts`.

## 2. The plan

### 2a. One chest a won delve
In-run bags stop giving gear and give embers instead. A won delve ends with **one chest**, opened on the loot screen. Its rarity is rolled:

| Chest | Holds | Piece rarity | Tier 1 odds | Tier 15 odds |
|---|---|---|---|---|
| Wooden | 1 piece | Uncommon 60%, Rare 40% | 70% | 46% |
| Iron | 1 piece | Rare 70%, Epic 30% | 25% | 37% |
| Gilded | 2 pieces | Epic 75%, Legendary 25% | 4.5% | 15% |
| Hoard | 2 pieces + a ring | Legendary 70%, Mythic 30% | 0.5% | 4% |

Each tier above 1 multiplies a chest's weight by 1.06 for each step above Wooden (model `STEP=1.06`). Things that **raise the chest one step** (a reason to push): the Kiln fork's hard door, a won Delver's Key run (and +1 more per 10 Key levels), a cracked Sealed Jar, a no-fall win. A loss keeps its embers as today and opens no chest (today a loss also gets no end chest).

### 2b. A piece aimed at you
The first piece in a chest goes to your **weakest slot** 60% of the time (the slot whose worn piece scores lowest), otherwise a random slot. That is what makes "likely an upgrade" true without making it certain.

### 2c. Best in slot you can see
Each slot gets a **best in slot** line: the best piece you can get at your level and tier, and where it drops ("Best hands for you: The Kiln Mother's Grips, Legendary, iLvl 37, Gilded or Hoard chests in the Kiln"). It sits on the Hero tab next to each worn piece, with a mark when you wear it. Past the caps, best in slot is about **rarity and rolls**, not item level: a Mythic, the right ring, the right amulet buff.

### 2d. Forge levels move to the new piece
When you wear a new piece, it takes over the Forge levels you paid into the old one in that slot (or keeps its own, whichever is higher). So a new drop is never a step back from a Forged piece, and the Forge never makes loot pointless. Refire stays the ember sink past the caps.

### 2e. Rings: very rare, very strong
Rings stop dropping as normal loot. They come only from a **Gilded chest (20%) or a Hoard chest (always)**. A ring has **1.6 times the stats** of another piece of its level, and every Epic+ ring has a named effect. In the model (section 3) the bot found its first ring in delves 51-60 (about 3.5 hours of bot play) and 4 rings in delves 51-100, so about one every 12 delves past the caps.

### 2f. Amulets: a small buff to one of your skills
The **trinket slot becomes the amulet**. Every Rare+ amulet rolls **one small buff to one of your class's abilities**, picked at random for your class (and for the option you took in that slot). Examples:
- Emberwright: "Ember Dart burns 1 s longer", "Flame Wave throws foes 20% further".
- Bulwark: "Rim Smash is 15% wider", "Charge cooldown 1 s shorter".
- Lumen: "Sunlance heals 4 more", "Sanctuary lasts 1 s longer".
- Cutwick: "Rending Dash costs 5 less", "Kick stuns 0.3 s longer".
- Slagbinder: "Cooling Shell lasts 1 s longer", "Molten Plating 10% thicker".

About +10-15% to one thing, so it shapes play without breaking balance. Higher rarity rolls the higher end. The Forge's Temper can reroll the buff (embers), which gives the long "perfect amulet for my build" chase. Every buff line is a name check (no WoW clash) and a unit test against the ability.

### 2g. Delver talents (Steve 17:41Z)
A short **Delver's Craft** track in town, separate from the fighting tree and bought with embers, five ranks:
1. Chest luck: +1 Iron chest in 10.
2. Chest at the boss door: see which chest you're playing for before the boss.
3. Steadier aim: aimed piece 60% to 75%.
4. Hoard pity: a Hoard chest at least once in 40 won delves.
5. Twin find: an Iron chest sometimes holds 2 pieces.

These make the *delve* better, not the hero, so they never make a fight easier and never upset the 60-90 s boss bands.

### 2h. Rules we keep
- Chests are only earned, never sold (vision.md standing rule). No keys, no timers, nothing to buy.
- The odds show in game on the chest's sheet. Apple asks for odds only on paid boxes ([PC Gamer](https://www.pcgamer.com/apple-now-requires-app-store-games-to-disclose-loot-box-odds/)), but showing them is honest and cheap.
- Every new name (chests, rings, amulet buffs) is searched against WoW (wow-name-audit) and follows world.md.

## 3. What the model says (measured on the bot, not on people)

`_chestmodel.ts` plays the same 100 real delves, throws away the delve's own items, and gives the chest from 2a instead (no Treasures, no Forge, 2b aim, 2e rings, `STEP=1.06`).

| Delves | Today: slots upgraded / delve | Chest, aimed 60% | Chest, not aimed |
|---|---|---|---|
| 1-10 | 1.9 | 0.6 | 0.9 |
| 11-20 | 0.9 | 0.7 | 0.4 |
| 21-30 | 0.2 | 0.4 | 0.0 |
| 31-50 | 0.2 | 0.25 | 0.35 |
| 51-100 | **0.0** | **0.16** | 0.20 |

What this tells us:
1. **Past the caps a chest keeps giving upgrades** (0.1-0.4 a delve, against 0.0 today), because a Gilded or Hoard chest can still beat what you wear on rarity, and rings arrive late.
2. **Early on, one chest is too little.** Taking the bags away left the bot under-geared: it won only 6-7 of 10 in delves 11-30 (10 of 10 from delve 41 on). So the first tiers need more: either 2 pieces in every chest up to tier 5, or bags still give gear in tiers 1-5.
3. **Aiming matters less than expected** in the model (the "weakest slot" is often already near its best). A better aim is "a slot where this rarity beats what you wear". That's a build detail.
4. The real target, which needs real players to check: **about 1 upgrade every 1-2 delves through the climb, and about 1 every 4-6 delves past the caps, each one bigger** (a ring, a Mythic, a better amulet buff). Today's 0 past delve 50 is the thing to fix.

## 4. Build steps (after Steve's pick)

| Step | What | Done when |
|---|---|---|
| L1 | Chest in the sim: `rollChest` (seeded, server can re-check), `RunRewards.chest`, bags give embers past tier 5 | vitest; the 100-delve probe's wins in delves 11-30 match today's on the same seeds |
| L2 | Aimed piece + Forge levels move to the new piece | probe: no delve 51-100 stretch longer than 8 with no upgrade |
| L3 | Rings from Gilded/Hoard only, x1.6 stats, ring effects | ring rate on the bot written down; Steve's "very rare" checked against it |
| L4 | Amulet buffs (trinket becomes amulet, 4-6 buffs a class, Temper rerolls) | each buff tested against its ability; boss bands still 60-90 s |
| L5 | Best in slot line on the Hero tab | unit test against the drop tables |
| L6 | Delver's Craft track in town | ember sink measured in tools/economy.ts |
| L7 | 20-hour check on seeds 7 and 8 with chests | Key and past-caps gates still pass |

The loot win screen thread builds the splash, chest shake and open from `RunRewards.chest`.

## 5. Steve's call

**How should a won delve give loot?** (decision card in the thread)
- **A. One chest a won delve (recommended).** Foes' bags give embers from tier 6 on; tiers 1-5 chests hold 2 pieces so the climb doesn't stall. This is closest to what you described and gives the chest moment the most weight.
- **B. Keep the bags, make the end chest the rarity-rolled chest.** Less change, but you still get 7-9 mostly useless items a delve and the chest is one of many.
- **C. Chests only, every delve, a loss too (a Wooden chest).** Kinder to losing, but a loss then pays nearly what a win does.

Defaults I'll build unless you say otherwise: rings rare and x1.6, the trinket becomes the amulet, Forge levels move to the new piece, the Delver's Craft track, odds shown in game.

## 6. Hand-off to the loot win screen

The chest the screen shows: `RunRewards.chest = { kind: 'wooden' | 'iron' | 'gilded' | 'hoard'; items: Item[]; bumped?: string }`. `bumped` says why it went up a step ("Hard door", "Key +12"). Each item says if it is an upgrade (`gearUpgrades`) and if it is your new best in slot. Until L1 lands the screen can use the current end chest's items with `kind: 'wooden'`.

## 7. Step L1 built (20 Dec 2026)

- `sim/content/chests.ts`: `CHESTS` (2a's table), `chestOdds(tier)` (tier 1 = 70/25/4.5/0.5, tier 15 = 46/37/15/4), `chestPieces` (2 pieces in every chest up to tier 5), `CHEST.bagEmbersFrom` 6.
- `sim/hero.ts`: a won delve's `rollLoot` is the chest (`rollChest`, same seeded stream as the old end chest, so the server can roll it again). `RunRewards.chest = { kind, items, bumped? }` as in section 6. Item level is the old end chest's (hero level + 2 + tier - 1, give or take 1). A loss still opens no chest; the opening's win gives her item only.
- Steps up (each says why in `bumped`): "Hard door" (the Kiln fork's hard door cleared), "Sealed Jar" (it cracked), "Key +N" (a won Key run: one step, one more every 10 Key levels). When the Epic pity is due the chest is at least Gilded ("Long wait").
- `sim/world.ts`: from tier 6 a foe's bag still drops, but picking it up pays its item's salvage value in embers (`World.takeBag`, `RunSummary.bagEmbers`, `RunRewards.bagEmbers`, kept win or lose; the ember pick-up sound plays). The item is still rolled and the bag still walked to, so the run plays out as on main except the in-run upgrade. (A first try took the bag away at once; bots stopped walking to bags and 4 gate places moved on seeds 1-6.) **Boss items stay gear** (the first-clear ladder, a group's second item, a raid's Epic) and so does the Deeper Door's item: the roadmap row says foe bags.
- Design calls (open to Steve's veto): the "no-fall win" step is left out, because a solo win never has a fall, so it would raise every solo chest; pity raises the chest, not one piece.
- A Treasure keeps its own slot (treasures.md rule 1), so a Hoard's "ring" can come out as a Treasure of another slot until L3 gives rings their own rules.

Done-when check, `tools/_lootprobe.ts` (project files horders/design/loot-chase-20dec/), bot Kiln climb, delves 1-30, seeds `run x 7919`:

| Class | Wins in delves 11-30, main | L1 as merged (bags drop, pay embers) | First try (bags gone at once) |
|---|---|---|---|
| Emberwright | 19/20 | 18/20 | 18/20 |
| Bulwark | 18/20 | 17/20 | 18/20 |
| Lumen | 19/20 | 19/20 | 20/20 |
| Cutwick (duskblade) | 20/20 | 20/20 | 20/20 |
| All | 76/80 | 74/80 | 76/80 |

74 against 76 is 2 delves in 80 (one climb per class, so a loss also moves the next delve's tier). Read as the same, but L7's 20-hour check should look at it again.

Gate: on seeds 1-6 two cells moved (Glarewell Cutwick boss 70 -> 57 s, 6 -> 5 wins; Wrackline Lumen boss 67 -> 53 s), both one seed's difference: on seeds 1-24 they match main (Glarewell Cutwick boss 75 s both, wins 19 vs 21; Wrackline Lumen 75 vs 74 s, 18/24 both). Those two baseline cells were refreshed (`UPDATE=1 PLACES=glarewell CLASSES=duskblade`, `UPDATE=1 PLACES=wrackline CLASSES=lumen`).

As expected before L2's aim, upgraded slots a delve in delves 11-30 fall (main 0.0-1.0, L1 0.0-0.4): from tier 6 the bags no longer bring 6-8 Common-Rare pieces. L2 (aimed piece, Forge levels move) is the step that fixes that.

## 8. Step L2 built (20 Dec 2026): aimed piece, Forge levels move

- **Aim** (`rollLoot` in sim/hero.ts, `CHEST.aim` 0.6 in sim/content/chests.ts): a chest's first piece rolls its rarity first. 60% of the time it then goes to a slot where that rarity beats what you wear (or an empty slot), otherwise to any slot. An Epic+ piece from a place with Treasures becomes a Treasure of the Treasure's own slot, so the aim looks at the slot the piece will end in. **Design call (open to Steve's veto):** when no Treasure of the place can land in a beaten slot, the aimed piece comes as a plain piece of a beaten slot (`makeItem(..., plain)`). A Kiln Emberwright's Treasures are only a ring, hands and a weapon, so without this a head, chest or trinket could never take an Epic in the Kiln.
- **Forge levels move** (`forgeCarry`, `asWorn`, `carryForge` in sim/forge.ts; `equip` calls it): every Upgrade or Refire adds 1 to the piece's `forged`. A piece put on in a slot takes the higher of its own `forged` and the replaced piece's, and rises that many item levels (stats raised exactly as an Upgrade would), but never past the highest of its own level, the old piece's and the Forge cap. The full count goes with it even when the rise stops short, so the next piece carries it too. The old piece keeps its own levels (only one piece a slot is worn, so nothing doubles). Free.
- **Upgrades are scored as worn**: `lootUpgrades` (Bags' badge and Equip best) and `gearUpgrades` / `gearIfEquipped` (the end screen's Equip upgrade and its gear line) score a piece with the carried levels on (`wornPreview`).
- **Not done:** Bags and the item card still print the piece's own item level; it rises when worn. Saying so on the card ("iLvl 44 when worn") is UI, left for L5 (best in slot line). Pieces Forged before L2 have no `forged` count, so a save from before L2 carries nothing until its next Upgrade.

**Done-when NOT met.** `_lootprobe.ts` (project files horders/design/loot-chase-20dec/l2/), bot Kiln climb, 100 delves, seeds `run x 7919`. "Upgrade" = a piece that came home and, as worn, beats that slot's piece from before the delve:

| | Slot upgrades, delves 1-10 | 11-30 | 51-100 | Longest run of delves with none, 51-100 (target 8) | Wins 11-30 |
|---|---|---|---|---|---|
| main (L1) Emberwright | 15 | 2 | 1 | 25 | 18/20 |
| main (L1) Bulwark | 19 | 3 | 1 | 25 | 17/20 |
| L2 Emberwright | 22 | 3 | 1 | 28 | 17/20 |
| L2 Bulwark | 17 | 4 | 1 | 28 | 18/20 |
| L2 Lumen | 18 | 5 | 1 | 35 | 19/20 |
| L2 Cutwick | 20 | 3 | 2 | 28 | 20/20 |

L2 does give the climb a little more (11-30: 3-5 against 2-3) and ends each hero better dressed (head, chest and trinket Epic or Legendary instead of Rare, worn at 43-45), and wins hold. But past the caps it stays dry, and no aim rule fixes that. Why (DEBUG=1 on delves 51-62, Emberwright):
1. **Every slot is Epic or better by delve 50.** After that only a Legendary or Mythic beats anything, and at tier 15 the first piece is Legendary+ about 1 delve in 15 (Gilded 15% x 25%, Hoard 4%), aimed 60%.
2. **A chest from tier 6 holds 1 piece (Wooden, Iron) and most are Rare or Uncommon**, which beat nothing worn.
3. **Treasure copies at rank 3 break down.** Each place has 2-3 Treasures a class; by delve 50 they are rank 3, so every Epic+ that lands on one (Gilded at delve 57 and 60: two Kiln Mother's Mitts each) pays 20 embers.
4. Tried and dropped: aiming at a slot of the same rarity when none is beaten (new stats, levels carried): longest dry runs 15 / 40 / 25 / 25, no better on the whole (runs l2c-*.txt).

What would meet it (for design, not built): a Treasure copy past rank 3 comes as a plain piece of a beaten slot instead of embers; or quality inside a rarity (a "fine" roll) so a same-rarity piece is often an upgrade; or count L3 rings and L4 amulet rolls toward the target and re-measure at L7. Section 3's own target was 1 upgrade every 4-6 delves past the caps; today it is about 1 in 25-50.

## 9. Step L2b built (20 Dec 2026): a better roll from a Treasure copy

**What the probe was missing.** Section 8's runs climbed the Kiln at tier 15 for ever. Past the caps a player plays Keys, and a won Key raises the chest (Key +10 makes a Wooden chest Gilded, Key +20 always a Hoard). `_lootprobe.ts KEYS=1` (a Kiln Key every other delve once at level 20 with tier 15 beaten) shows those chests are full of Epic, Legendary and Mythic pieces, and nearly all of them are copies of the class's 2-3 Kiln Treasures already at rank 3, so they broke down for 20-50 embers each (DEBUG: Key +18 Hoard = Tongs, Tongs, Mitts, Ring, all embers). Longest dry stretch, delves 51-100, with Keys: 20 for all four classes.

**Built (design call, open to Steve's veto):** a Treasure copy that is not rarer or higher than the one you hold can still give it a **better roll** (`betterRoll` in sim/hero.ts, `TREASURE_ROLL.min` 0.02 in sim/content/items.ts). The copy's stats are set to the held one's item level (main stat by the level formula, the rest scaled as an Upgrade scales them); if they beat the held one's stats by 2% or more (item score of the stats alone), the held one takes them and keeps its rarity, item level, rank and Forge count. A copy needs as many bonus stats (a Legendary can reroll a Mythic, an Epic cannot). At rank 3 a copy that gives a better roll pays no embers; one that doesn't still breaks down as before. End screen: "Your Taster's Ring took a better roll: stats +6%." (short screen: "Your Taster's Ring: better roll, stats +6%"). Best in slot is now the best roll of the Treasure, not only the rarest one.

**Done-when NOT met.** Same probe, KEYS=1, 4 classes, longest dry stretch delves 51-100 (target 8):

| | Emberwright | Bulwark | Lumen | Cutwick |
|---|---|---|---|---|
| before (ROLL=0) | 20 | 20 | 20 | 20 |
| L2b | 19 | 11 | 12 | 11 |
| tried, dropped: Key raises the chest one step only (KEYPER=1000) | 21 | 21 | 19 | 18 |

Why it stops short: a Treasure's copies come so often (the boss item plus most chest pieces) that the held one has taken the best of dozens of rolls by delve 50, and the chance a new roll beats the best of n is about 1 in n+1. Rolls per 10 delves: 1-3 in delves 21-50, 0-2 after. A roll chase is bounded by design; what is not bounded past the caps is Key item level (`KEYS.ilvlPerLevel` 0.5), and the bot only reached Key +20 by delve 100 while the Forge keeps worn pieces at its cap, so Key drops rarely beat worn item level.

**What's left (for design, not built):** a second roll axis per slot (L3 rings at x1.6 and L4 amulets with a rerollable ability buff are exactly that, so re-measure at L7 with both and with more than one place, since each place has its own Treasures); or let a Treasure copy's item level count past the Forge cap. Runs: project files horders/design/loot-chase-20dec/l2b/.
## 10. Step L3 built (20 Dec 2026): rings, very rare and very strong

- **Where rings come from** (`CHESTS[...].ring` in sim/content/chests.ts, `RING` in sim/content/items.ts, `rollLoot` in sim/hero.ts): a Hoard chest always holds a ring and a Gilded chest holds one `RING.gilded` (20%) of the time, on top of its pieces. That ring is Epic or better (the chest's own rarity) and rolls **`RING.stats` (1.6) times the stats** of another piece of its level (`Item.strong`; the Forge's Upgrade, Refire and Temper keep the share).
- **Half of those rings are a ring Treasure of the place** (picked from the item id, no random call), the other half a **plain ring with a named effect**. Once the hero holds every ring Treasure that place can give at rank 3, the chest's ring is always an effect ring (`ringTreasuresDone`), so it is a new ring rather than one more copy.
- **No other drop is a plain Epic+ ring** (`noBigRing`): a foe, boss or chest piece that rolls one goes to another slot, picked from its id (no random call, so the run's rolls stay the same as before).
- **Named effects** (`RING_FX`), one per effect ring, picked from its id; the number grows with rarity (Epic / Legendary / Mythic). Each name searched as an exact phrase on warcraft.wiki.gg and wowpedia: 0 hits each (a known WoW name, "Shield Slam", hits on both, so the search works). Scored like a Mythic (`EFFECT_SCORE`) for Equip best and the bots; the item card shows the line.

| Effect | Text (Epic numbers) | Epic / Legendary / Mythic |
|---|---|---|
| Second Firing | Each kill heals you 1% of your health. | 1% / 1.5% / 2% |
| Thick Glaze | Below 35% health you take 10% less damage. | 10% / 13% / 16% |
| First Score | You hit foes above 80% health 10% harder. | 10% / 13% / 16% |
| Hot Rim | Your crits hit 15% harder. | +0.3 / +0.4 / +0.5 on the crit multiplier (2) |

An effect ring takes a place's plain ring name ("Clay Signet"), because the Kiln's Epic stand-in ring name is its Treasure's ("The Taster's Ring").

**Design calls (open to Steve's veto):**
1. **Common to Rare rings still drop as before.** The first build took every ring out of foe, boss and chest pieces: the bot then wore a Rare ring from its first delve to delve 40 and won 60 of delves 11-30 (main 74).
2. **Ring Treasures still drop as before** from any Epic+ roll (pickTreasure), as well as from a chest's ring. Taking them out too cost the Kiln's Taster's Ring (+25% experience) that main finds at delve 3: the bot was 1-2 levels lower by delve 30 and won 67 of 80 (main 74). Only the new strong rings are chest-only. A ring Treasure that lands from another slot's roll keeps normal stats; one from a chest's own ring is strong.
3. Sure Treasures (group places, `SURE_TREASURE`) can still be a ring Treasure.

**Measured** (`_lootprobe.ts`, project files horders/design/loot-chase-20dec/l3/; bot Kiln climb, 100 delves, seeds `run x 7919`, one climb a class):

| Class | Wins delves 11-30, main / L3 | Level at delve 30, main / L3 | Strong rings in 100 delves (first at) | In delves 51-100 | Strong rings that were an upgrade | Longest dry run 51-100, L2 / L3 |
|---|---|---|---|---|---|---|
| Emberwright | 17 / 19 | 16 / 16 | 6 (delve 40) | 5 | 4 | 28 / 19 |
| Bulwark | 18 / 18 | 16 / 16 | 6 (delve 40) | 5 | 4 | 28 / 17 |
| Lumen | 19 / 20 | 17 / 17 | 6 (delve 40) | 5 | 2 | 35 / 43 |
| Cutwick | 20 / 20 | 16 / 16 | 6 (delve 40) | 5 | 4 | 28 / 17 |

These runs are on main before L2b (#1489) landed; L2b changes only what a rank-3 Treasure copy does, and a strong ring copy's better roll keeps its 1.6 share (`betterRoll`). L7 re-measures both together.

So a strong ring about every 10 delves past the caps (section 2e's model: one every 12), the first after about 3 hours of bot play. The chest kinds are the same for every class on these seeds, so the ring delves match; which ring (Treasure or effect) differs. The longest dry run past the caps fell for three classes (L2b's target is still 8; the Lumen's 43 is one climb, its strong rings were mostly Taster's Ring copies).

Boss band with the strongest ring (`tools/matrix.ts`, Wrackline t13, hero-t13 files with the worn ring made strong, Mythic, Hot Rim; seeds 1-6, Bulwark 1-12): Emberwright 60 -> 64 s; Bulwark 96 -> 65 s (stats only 79 s, Hot Rim only 71 s). Both inside 60-90. The matrix gate's own hero files hold no strong ring, so its cells don't move from the rings themselves.

Not done: the chest screen and odds don't say "may hold a ring" yet (loot win screen thread, L5 best in slot).

## 11. Step L4 built (20 Dec 2026): amulets with a skill buff

- **The trinket slot is the amulet.** Item cards, the Hero tab and the progress line say "Amulet". The pieces keep their names (Warm Sherd, Bosun's Whistle...): worn on a cord, as the slot icon already drew them. Renaming them all is left out (design call, open to Steve's veto).
- **Every Rare-or-better amulet buffs one skill slot** (`AMULET`, `amuletFrom`, `amuletBuff` in sim/content/items.ts): that slot's **cooldown is shorter**, or for Q and R, the two slots that cost, it **costs less**. Six buffs: Q, E, R, F cooldown; Q, R cost. Rare 6-8%, Epic 8-10%, Legendary 10-12%, Mythic 12-15%. A Treasure amulet carries one too.
- **Design call (open to Steve's veto): the buff names the slot, not one ability.** So it works for every class and for whichever option sits in that slot (section 2f asked for "the option you took"), and each buff is the same rule in the sim (`World.abilityCooldown`, `World.abilityCost`, after every talent and Relic). The card names the hero's own ability: "Rim Smash (Q) is ready 8% sooner." / "Sanctuary (R) costs 12% less." Section 2f's examples (burn 1 s longer, 20% wider) would each need their own code in every ability; that is a later step if the plain kinds feel flat.
- **No random call**: the buff comes from the item's id when it drops, so loot streams, the chest rolls and the server's re-check stay the same.
- **Temper rerolls the buff** on a Rare+ amulet (`temperAmulet` in sim/forge.ts, seeded like a stat Temper, same price): any of the six, a fresh percent in the rarity's band; the amulet's stats stay. Hub line: "Temper rerolls its skill buff: any skill, 8-10% at Epic." This is the long "right buff for my build" chase.
- **Score**: `itemScore` adds `AMULET.scorePerPct` (1) per percent, so a better buff reads as an upgrade on the end screen and in Bags.
- **Old saves**: amulets found before L4 have no buff (so saved heroes and the gate's hero files fight exactly as before); their first Temper rolls one ("Give it a skill buff").

**Done-when.** Each buff is tested against its ability for every class, with and without every ability option (tests/amulets-l4.test.ts: only that slot's cooldown or cost moves, a cast pays the shorter cooldown and the lower cost). Boss band with the strongest buff, `tools/bossfeel.ts` solo Coldmarrow t4, hero-t4 (Emberwright) with its Mythic amulet set to each buff at 15%, PLAYER=avg, seeds 1-8:

| Amulet | Wins | Boss fight median |
|---|---|---|
| no buff | 8/8 | 85 s |
| Q cooldown 15% | 8/8 | 81 s |
| R cooldown 15% | 8/8 | 84 s |

Inside 60-90 s. The matrix's hero files carry no buff (old amulets), so its cells don't move. Runs: project files horders/design/loot-chase-20dec/l4/.

Not measured: the loot probe's dry runs past the caps with amulet rerolls (L7 re-measures with L3 + L4 together). Temper's reroll is an ember sink, not a drop, so it doesn't count as "an upgrade from a delve" in the probe as written.

## 12. Step L6 built (20 Dec 2026): Delver's Craft

Five ranks bought in order with embers on the Forge (`CRAFT_RANKS` in sim/content/craft.ts). Each makes the delve's chest better and never the hero, so no fight, boss band or gate cell moves (a save with no rank rolls exactly what main rolls: tests/craft-l6.test.ts).

| Rank | Name | What it does | Embers |
|---|---|---|---|
| 1 | Chest Luck | 1 chest in 10 that would be Wooden is Iron (`CRAFT.luck`, same one rng call) | 400 |
| 2 | Door Peek | As the run's first boss comes up: "Playing for an Iron chest" (`peekChest`) | 800 |
| 3 | Gap Finder | The aimed first piece 60% -> 75% (`CRAFT.aim`) | 1,600 |
| 4 | Hoard Promise | A Hoard at least once every 40 won delves (`HeroProfile.hoardDry`, bump "Hoard Promise") | 3,200 |
| 5 | Twin Find | A one-piece Iron chest holds a second piece 1 time in 4 (`CRAFT.twin`, rolled last) | 6,400 |

- **Account-wide** (`HeroProfile.craft`, like the ember purse): every class shares the ranks. `hoardDry` counts every won delve's chest whether or not the rank is held, so buying Hoard Promise late can pay at once.
- **Door Peek is honest**: it is the end chest's own first roll (same seed, tier and bumps earned so far), without the Epic pity's "Long wait" step, which can only raise the chest. So a win opens the peeked chest or better (test over 2,000 seeds). Solo and Fill runs only (not a Quick Delve, a hosted party, or the opening).
- **Where it shows**: a "Delver's Craft" section on the Forge (Bags & Forge), under the Forge line, from the moment the Notice Board lights (3 finished delves). Held ranks as chips (tap for the line), then the next rank and its Learn button. Later ranks are not listed (unlock-curve rule: nothing locked is labelled).
- **Names**: searched as exact phrases against WoW (warcraft.wiki.gg): no hits for Chest Luck, Door Peek, Gap Finder, Hoard Promise, Twin Find, Delver's Craft. Section 2g's "Steadier aim" was close to "Steady Aim" (a WoW Hunter talent), so rank 3 is Gap Finder. Note WoW has a "Delver's" family of names for its own delves (Delver's Journey, Delver's Bounty); our Delver's Key already sits beside it.
- **Design calls (open to Steve's veto)**: it lives on the Forge, not a new building (no new art); prices double each rank; ranks are account-wide.

**Ember sink** (`tools/economy.ts`, Emberwright, Kiln climb, 30 days x 3 delves + the daily bounty, seed offset 0; runs in project files horders/design/loot-chase-20dec/l6/):

| Policy | Craft bought (delve) | Forge spend | Left |
|---|---|---|---|
| forge (main's spending) | none | 21,423 | 251 |
| craft (buy a rank as soon as affordable, Forge the rest) | ranks 1-3 at delves 24, 29, 42; ranks 4-5 never (Refire takes every ember first) | 19,100 | 5 |
| craftsave (as craft, but past the caps save for the next rank instead of Refiring) | 24, 29, 42, 53, 78 | 9,402 | 120 |

So rank 1 lands around the climb's middle (tier 16, level 15), and the whole track is about 12,400 embers, roughly 35-45 delves of income past the caps, where Refire was the only sink. It is a real choice against Refire, not a side purchase. A Key-playing hero earns more (8 embers a Key level a win), so finishes sooner. L7's 20-hour check should look at both together.

## 13. Step L5 built (20 Dec 2026): best in slot on the Hero tab

- **The line.** Under each gear slot on the Hero tab: "Best: **Mythic** 43" (rarity in its colour, then the item level), or "✓ Best in slot" in green when the worn piece already is it. Empty slots show it too.
- **A tap (or hold) on a slot** shows the worn piece's card and, under it: "Best for you: The Kiln Mother's Mitts, Mythic, iLvl 37." / "From Hoard chests in The Kiln Depths, tier 4, or very rarely a boss." / what else best asks for (Treasure rank 3; a ring: "A Hoard chest's own ring: 1.6x stats"; an amulet: "A skill buff of 12-15%") / "Still needs: Mythic, iLvl 37." or "✓ You wear your best in slot."
- **What best is** (sim/bis.ts, read off the drop tables):
  - Rarity: Mythic. Only a Hoard chest rolls it (plus a boss's very small Mythic share from tier 3); a Mythic ring only as a Hoard's own ring, always strong.
  - Item level: the middle of a won chest's roll (it rolls this, one less or one more) at the hero's top tier, or, in a solo place with Keys open, at the Key the hero plays there next (`keyLevelOf`) when that drops higher. The highest over the open places. A Forge-raised piece above it still counts.
  - Which piece: the slot's Treasure for the hero's class from a place that drops that item level, the place picked on the Delve tab first (every Epic+ piece from a place with Treasures is one of them). A ring names no Treasure (half a Hoard's rings are effect rings).
  - Marked when worn: Mythic, item level at least best's, a Treasure at rank 3, a plain ring strong, an amulet with its skill buff.
- **Design calls (open to Steve's veto):** best is "any Mythic at that item level", not one named Treasure over another (their rules suit different builds, so the game doesn't rank them); a Treasure is named only to say what the piece will be in that place. Rolls (L2b better rolls, an amulet's 12 vs 15%) are not part of the mark: the tip says the band instead.
- **Not done:** the end screen's "new best in slot" tag (section 6) belongs to the loot win screen thread; it can call `bestInSlot(h, slot).met` on the piece.

Done-when: tests/bis-l5.test.ts checks the line against the drop tables (only a Hoard rolls Mythic; a boss only from `LOOT.mythicFromTier`; 4,000 won chests at three hero/tier points roll exactly best's item level -1/0/+1 and reach Mythic; a lower tier never beats it; a Key run at `keyLevelOf` drops best's level and a party place is never named past the caps; named Treasures fit slot, class and an open place; the worn mark). Phone shots at 390x844 and 320x568, a tier-4 hero and the hour-10 Key hero: `node tools/bisshots.cjs <out>` (checks every slot has a line, none cut off, the tap's tip, no page errors). At 320 the line drops to 9 px and may wrap to two lines. Shots: project files horders/design/loot-chase-20dec/l5/.



## 14. Step L7 run (21 Dec 2026): 20 hours with chests, and the panel

Build: main 1704435 (L1-L4, L2b, L6 and the win screen #1487 in; L5 #1496 not merged) plus two fixes in the L7 PR. Runs, probe and the hour-15 save: project files horders/design/loot-chase-20dec/l7/. Panel: playtesters/reports/2026-12-21-batchL-l7/SUMMARY.md.

**First, two things on main stopped the 20-hour check from measuring anything:**
- **A crash on every delve after the first** (`setTexture` of undefined): the behind-the-boss hero ghost (batch 16 step 5zk) is a scene field that outlived its scene. Fixed: `GameScene.init` clears `heroGhost` like the other per-scene images.
- **tools/firsthour.cjs had drifted from the game in four places** since 19-20 Dec: it read the tier row's length as the top tier (since 5s a place's row starts at its door, so the bot sat on Wrackline t5 for hours); the Victory/chest layer (#1487) hides the end screen, so it never saw "Equip upgrade"; and the Forge's "+N" badge became "Equip" (5y), which the driver neither counted as not-new (delve 1 failed "3 new things at once") nor tapped, and because "Equip" outranks "Upgrade" no Forge Upgrade ever ran. All four fixed in the driver; no game rule changed.

**20 hours, seeds 7 and 8** (`SEED=s MINUTES=1200 DELVES=1200 WARP=60 node tools/firsthour.cjs`, `brief.py` from classes/key-ladder-5e; 17 Dec = batch 11 step 4 on 9341b6e):

| | Seed 7, 17 Dec | Seed 7, L7 | Seed 8, 17 Dec | Seed 8, L7 |
|---|---|---|---|---|
| Delves | 373 | 395 | 327 | 412 |
| Fails | 0 | 1 (3-delve dry stretch, delves 76-78, hour 6) | 0 | 0 |
| Key wins hours 14-20 (band 55-75%) | 69% | **81%** | 75% | **86%** |
| Top Key at hour 20 | +37 | +66 | +43 | +49 |
| Gear score at hour 20 | 73.3 | 97.5 | 74.2 | 83.2 |
| Embers earned in 20 h | 76,721 | 135,071 | 72,647 | 117,992 |
| Hours with no first | none | none | none | hour 18 |

**Key gate fails on both seeds** (above the band), and the cause is embers: 1.6-1.8x the income, all turned into Refires, so gear score climbs ~4 a hour past the caps and Keys get easier. Delves 150+ of seed 7 by end-screen line: "Built-up fire" 38.2k embers (17 Dec 10.6k), "Toward the Forge" 8.2k (3.2k), foe bags' "+N embers for the Forge" (L1) 4.4k (new), Treasure extras/copies ~4k (was 75). The Built-up fire share is not from batch L as far as I can tell (not traced: roadmap L7a).

**Loot probe** (`_lootprobe.ts KEYS=1`, Kiln only, one climb a class, 100 delves): longest dry stretch delves 51-100 Emberwright 28, Bulwark 13, Lumen 11, Cutwick 11 (L2b: 19/11/12/11). Upgraded slots a delve past the caps 0.0-0.3. Rings and amulet buffs did not move it: worn pieces are Mythic by delve 50 and the probe doesn't count Temper rerolls.

**Panel** (min-maxer, veteran; hour-15 save of seed 7; 4 won delves each, Keys +43..+46 and plain t15): **both read "none better" on every win**; loot pull 3/10 and 4/10. The save shows why: worn pieces are Refired to iLvl 76-77 (Forge counts 51-68), while Key drops are iLvl 46-59 and plain t15 drops 35-36. Past the caps a Refire outruns every drop, so no chest piece can ever be better; only Treasure copies land (embers, a better roll now and then). Both saw the "Win at Key +80 here: better gear" chase and read it as real but too far and vague. Both liked the strong ring (Thick Glaze) and amulet buff they wore.

**Done-when NOT met.** Fix steps (roadmap): **L7a** find and trim the ember growth (Key wins back in 55-75% on both seeds); **L7b** a drop that can beat Refired gear (recommended: a Key chest's piece arrives at the item level of the piece it would replace, so it competes on rarity, roll, ring effect and amulet buff; or Key loot item level follows the Refire cap); **L7c** small words (Victory says "Win the next tier for better loot." at tier 15; the win screen never names the chest kind).

## 15. Step L7a built (21 Dec 2026): built-up fire trimmed

**What grew.** By end-screen line, delves 150+ (L7 runs vs 17 Dec runs): "Built-up fire" was taken 109 times for 38.2k embers on seed 7 (49 times, 10.6k) and 142 times for 34.5k on seed 8 (37 times, 9.5k). Two things stacked: the fire was named far more often (the bot now spends most plain delves in the Wrackline, so the other four places each pass 6 delves untouched and one is nearly always named; 54% of seed 8's delves 150+ took it, and 66 of those were Key runs, which take the fire on top of the Key's own embers), and each take paid more because it pays a best-Key win and the top Key was higher. Foe-bag embers (L1) and Treasure extras were ~4k each, so the fire was the one to trim.

**Change** (sim/hero.ts `GROWN`, design call, open to Steve's veto): the fire builds up over **12** delves (was 6) and pays **half** of a win at your best Key (`GROWN.share` 0.5, still at least 50). The door tag, hint line and the "never both" rule with "Toward the Forge" are unchanged; the hint's number follows `grownEmbers`.

**20 hours** (main 4df9c7d with #1504's shorter Kiln run, both seeds at once; files in project files horders/design/loot-chase-20dec/l7a/):

| | Seed 7, L7 | Seed 7, L7a | Seed 8, L7 | Seed 8, L7a |
|---|---|---|---|---|
| Key wins hours 14-20 (band 55-75%) | 81% | **65%** (45/69, to hour 19.4) | 86% | **71%** (53/75) |
| Fails | 1 | none logged | 0 | 0 |
| Built-up fire, delves 150+ | 109 takes, 38.2k | not in the log | 142 takes, 34.5k | 65 takes, 9.6k |
| Top Key at the end | +66 | +77 (hour 19.4) | +49 | +52 |
| Gear score at the end | 97.5 | 105 (hour 19.4) | 83.2 | 84.3 |

Seed 7 hung at delve 424 (minute 1163, a Kiln Key win was the last line; no new line for 15 minutes) and was stopped, so it has no report.json; its numbers come from the log. Not traced; worth a look if it happens again (seal-room bot stalls are known on the Kiln).

**Done-when met on Key wins (both inside 55-75%, no fails).** Still high on seed 7: top Key and gear score past L7's, because Key and "Toward the Forge" pay scale with Key level (Key pay is linear in level, so a fast climb feeds itself). L7b (a drop that can beat Refired gear) is judged on this income.


## 16. Step L7b built (21 Dec 2026): a Key chest piece that can beat Refired gear

**Why nothing could beat it.** On the L7 hour-15 save (Emberwright, worn iLvl 76-77, five of six slots Mythic or Legendary Treasures at rank 3, the ring a strong Mythic), a Key +43 chest held pieces at iLvl 54-58. Neither of the two options in the roadmap row was enough on its own:
- *A piece at the item level of the one it replaces* already happens: since L2 a new piece takes the slot's Forge levels when you wear it, and the score that says "better" counts it as worn (`asWorn`). Still 0 better pieces.
- *Key loot at the Refire cap, or one level over what you wear*: measured with a raise of +1, +2, +3 and +5 item levels, still 0 better pieces in 500 Key wins. A worn Treasure's named effect outscores about ten item levels of stats, and most Epic+ drops past the caps are copies of Treasures you hold at rank 3 (they break down for embers).

**Built (design call, open to Steve's veto).** Past the caps (`refireOpen`), a **won Key run's first chest piece is made for what you wear**: a **Mythic** for the **slot with your lowest worn item level** (random among ties), arriving **`KEYS.lootOver` = 1 item level over** the piece worn there.
- If you wear a **Treasure** there, the piece is a copy of it, so it **raises your Treasure** ("Your gloves go up: iLvl 76 to 77" on the chest, "a worn piece went up" on the end screen's loot line). A Treasure worn out of its own slot (a Cork Ring worn as the amulet) keeps its slot.
- Otherwise it is a **plain piece of that slot** that competes on its roll, ring effect or amulet buff (it can lose to a best-of-dozens roll).
- **A higher copy of the same rarity never lowers what you wear**: it keeps whichever roll is better, the copy's or yours raised to its level (`takeCopy`; this applies to every Treasure copy, not only Key ones).
- The rest of the chest, and everything below the caps, plain wins, Quick Delve and Boss Rush, roll as before. `KEYS.lootOver` -1 switches it off.

**Measured.**

| | Before (lootOver -1) | After (lootOver 1) |
|---|---|---|
| Hour-15 save, 500 Key +43 wins (`tools/keyups.ts`): a worn slot got better | 3 (1%) | 351 (70%); the other 30% are the strong ring, whose roll is hard to beat |
| Loot probe (`_lootprobe.ts KEYS=1`, Kiln climb, 100 delves) longest dry stretch, delves 51-100: Emberwright / Bulwark / Lumen / Cutwick | 13 / 13 / 13 / 13 | **3 / 5 / 3 / 1** (target 8 or under) |
| Upgraded slots a delve, delves 51-100 | 0.0-0.4 | 0.3-0.7 |
| Past-caps probe (`pastcaps.ts` AVG=1 MIX=1 FIRE=1, hour-15 save, 150 runs, 2 seeds): gear score at the end (start 76.5) | 84.7 / 84.5 | **94.0 / 94.0** |

**The cost: gear past the caps grows about twice as fast** in the probe (+8 to +17.5 over 150 runs), because a lifted piece is a free item level on top of the Refires (Refires slow a little: a piece further over the cap costs more, so more embers sit unspent). pastcaps wins every run either way, so it can't say what this does to the Key band (55-75%); a steeper Refire (`REFIRE.step` 0.5, 1, 2) took gear back to 87-89 but brought the dry stretches back (11-16), so it is left alone. **Roadmap L7d** re-runs the 20-hour check on seeds 7 and 8 and the two testers on a fresh hour-15 save; if Key wins go over 75%, the next lever is Key foe growth (`KEYS.hpPerLevel`/`dmgPerLevel`) or a lift on every other Key win, not the lift itself.

Runs and probe: project files horders/design/loot-chase-20dec/l7b/.

## 17. Step L7d run (21 Dec 2026): 20 hours with L7b, and the panel again

Build: main 6081bdc (L7a #1508, L7b #1510, batch F fewer fights in the Kiln, Foundry, Glarewell, Coldmarrow, Wrackline and Hammerdeep). `firsthour DELVES=10` smoke first: all pass (wears, tier climb, Forge Upgrades). Runs, the hour-15 save and the README: project files horders/design/loot-chase-20dec/l7d/. Panel: playtesters/reports/2026-12-21-batchL-l7d/.

**Done-when not met on either half.**

| | Seed 7, L7a | Seed 7, L7d | Seed 8, L7a | Seed 8, L7d |
|---|---|---|---|---|
| Key wins, hours 14-20 (band 55-75%) | 65% (to h19.4) | **82%** (84/103) | 71% | **86%** (89/103) |
| Fails / dry stretches | run hung at delve 424 | 0 / 0 | 0 / 0 | 0 / 0 |
| Top Key at hour 20 | +77 (h19.4) | **+99** (the Key cap) | +52 | **+99** |
| Gear score at hour 20 | 105 (h19.4) | 125.7 | 84.3 | 135.7 |
| Delves by hour 19.3 | 421 | 523 | 374 | 506 |
| Built-up fire, delves 150+ | | 104 takes, 25.9k | 65 takes, 9.6k | 90 takes, 24.4k |

**Why the Key band moved up again.** Not the L7b lift (it fired about once a run, see below). Batch F's shorter runs mean 24-35% more delves an hour, and every delve past the caps pays embers that go into Refires, so gear and Key level both outgrow Key foe growth (built-up fire pays half a best-Key win, and best Keys are higher now). Both seeds reach the top Key (+99, `KEYS.maxLevel`) by hour 20.

**Why both testers still read "none better" (min-maxer 5 of 5 wins, veteran 3 of 3; loot pull 3/10 and 4/10).** On the fresh hour-15 save (seed 7, worn iLvl 99-101), the slot with the lowest worn item level is the ring (a plain Mythic Shell Ring with Hot Rim, iLvl 99). L7b's Key piece goes to the lowest slot, so it is a new plain Mythic ring at iLvl 100 every time, and it loses to the worn ring's roll (the veteran's compare: gear score +0.2 but -70.8% attack speed). Nothing else lifts the ring, so it stays lowest and every Key piece goes there. `tools/keyups.ts` on this save at Key +65: 4 of 500 wins better a worn slot with the lift and without it (1%); the L7 save at +43 had a Treasure as its lowest slot and got 70%. Other reads from the panel:
- The chest's headline piece was a Treasure already at rank 3 on every win (Cork Ring 4 times for the min-maxer, Kiln Mother's Mitts and Stoker's Last Tongs for the veteran), so it broke down for 20-35 embers.
- The Deeper Door promised "a Rare or better item" and once paid "No item this time" (veteran, vet-end2-deeper-door.png).
- No best-in-slot line, and Hero-tab tile taps did nothing: expected, L5 (#1496) is not on main.

**Next (roadmap rows L7e-L7g):** aim the Key piece at a slot it can actually beat (L7e), then bring the Key band back to 55-75% on the faster delves (L7f, judged by a new 20-hour run, since L7e adds gear), and stop the rank-3 headline duplicates and the empty Deeper Door (L7g).

## 18. Step L7g (21 Dec 2026): no empty chest headline, and the Deeper Door pays its item

**Cause (L7d save, hero-h15.json).** Past the caps every Epic+ chest piece from a place with Treasures is one of that place's Treasures, and the hero holds them all at rank 3, so most copies break down for 20-35 embers. Two things made that the headline: the win screen's chest (client/winflow.ts `chestPick`) showed any Treasure note before a real piece, broken-down copies included; and the chest kept rolling those copies. The Deeper Door's one item (an elite-table Rare or better) was such a copy about half the time, so a won room said "No item this time".

**Built (design call, open to Steve's veto).**
- `liveCopies` (sim/hero.ts): a copy that would only break down (held Treasure at top rank, counting copies ahead of it, and the copy neither rarer, nor higher, nor a better roll) is made over as a plain piece of the same slot, rarity and item level: a ring keeps its strong roll and gets a ring effect, an amulet its skill buff, a weapon its class effect. It rolls on its own stream (from the item's id), so the rest of the chest is the same. Used on every won chest (`rollLoot`) and on the Deeper Door's item (`applyDeeper`, which now takes the place). Copies that rank up, raise or reroll the held Treasure are untouched (keyups on the L7d save: 4/500 before and after).
- `chestPick`: a broken-down copy is the headline only when the chest holds nothing else; a better-roll copy now says "Yours took a better roll: stats +N%" (it said "A second copy: rank 3").

**Measured** (L7d hero-h15.json, no fights, applyRun on won summaries, probe project files horders/design/loot-chase-20dec/l7g/):

| | Before | After |
|---|---|---|
| Key +65 wins, 5 places x 4 seeds: headline a broken-down rank-3 copy | 20/20 | **0/20** |
| Deeper Door wins (stand-in Rare+ roll, 20): no item | 11/20 | **0/20** |
| Key +65, 200 wins: embers a win / broken-down copies a win / pieces to Bags a win | 637 / 0.94 / 2.00 | 605 / 0.12 / 2.83 |
| Plain t15, 200 wins: same | 299 / 0.30 / 0.84 | 292 / 0.01 / 1.15 |

**Left.** The Key headline is now "The ring you wear is better" on all 20 wins: that is L7e (the Key piece aims at the ring it can't beat). About 0.12 copies a Key win still break down (a later copy after an earlier one raised the held Treasure); they are never the headline while the chest has a piece. Ember income past the caps is about 5% lower (Key) and 2% lower (plain t15).

## 19. Step L7e built (21 Dec 2026): the Key piece aims at a slot it can beat

**The rule (design call, open to Steve's veto).** Past the caps a won Key run's first chest piece is still a Mythic made for a worn slot, `KEYS.lootOver` item levels over the piece worn there (L7b). It no longer always goes to the lowest slot. Slots are tried from the lowest worn item level up (the lowest ties in random order as before, the rest in slot order), and the piece goes to the first slot where it would really be an upgrade once the run ends:
- a copy of the worn Treasure there that the run end raises (`takeCopy`) or rerolls (`betterRoll`),
- a plain piece that scores more than the worn one as it would be worn (Forge levels carried, `asWorn`), after `convertBag` (a plain piece loses a Mythic power that a held Treasure already carries: on the L7d save most fresh heads lost "Giant's Bane" this way and scored under the worn head),
- or an empty slot.

Each trial runs the run end's own Treasure steps (`rankUpTreasures`, `convertBag`) on a copy of the bags, with a copy of the random stream, so the piece kept is exactly the one tried. It is judged against the same bags put through the same steps with no new piece. When no slot can be beaten, the piece goes to the lowest slot as in L7b.

**Fix found on the way.** A Treasure copy that is not strong replaced a strong worn Treasure's roll with its own (the L7d save's Dowager's Shawl is strong: a strong ring copy made it so), lowering it; the L7b "keep the better roll" check skipped strong-versus-plain. `takeCopy` now keeps the held strong roll (raised to the copy's level) when it scores more. That happens on any copy, not only Key pieces.

**Measured** (`HERO=... KEY=... LIFTS=1 npx vite-node tools/keyups.ts`, 5 places x 100 seeds):

| Save | Before (main) | After |
|---|---|---|
| L7d hour-15 save, Key +65 (project files l7d/hero-h15.json) | 4/500 (1%) | **500/500 (100%)**: a better piece in the chest 95, a worn Treasure raised 406 |
| L7 hour-15 save, Key +43 (l7/hero-h15.json) | 351/500 (70%) | **500/500 (100%)** (all Treasure raises) |

On the L7d save the piece now goes to the chest (Dowager's Shawl copy, 81%) or the head (a plain Mythic that beats the worn one, 19%), the same in all 5 places; never the ring. Done-when (50%+ and the L7 save 60%+) met.

**Cost, not measured here:** every Key win past the caps now lifts a worn piece by at least one item level, so past-cap gear grows faster than with L7b (already ~2x on pastcaps). L7f retunes the Key band on top of this with a 20-hour run, and the two testers judge whether "a worn piece went up" every win reads as a real upgrade. Probe: project files horders/design/loot-chase-20dec/l7e/ (slot counts per place).

## 20. Step L7f built (21 Dec 2026): the Key band on the faster delves

**The change (design call, open to Steve's veto).** Key foes grow +18.5% health and +9.25% damage a Key level (`KEYS.hpPerLevel` 0.185, `dmgPerLevel` 0.0925; were 0.13 / 0.065). Batch F's shorter runs (24-35% more delves an hour), L7b and L7e (every Key win past the caps lifts a worn piece) grew gear faster than the Key ladder: L7d read 82% / 86% Key wins in hours 14-20 and Key +99 by hour 20.

**Measured.** Full 20-hour runs on main c6c71ce with only the two numbers changed (`SEED=s MINUTES=1200 DELVES=1200 WARP=60 node tools/firsthour.cjs`, own git worktree and build per value; smoke `DELVES=10` passed first). Key wins hours 14-20 counted as L7d did (`l7a/kw.py`, from minute 780):

| Health / damage a level | Seed 7: Key wins, top Key at h20, fails | Seed 8: same |
|---|---|---|
| 0.13 / 0.065 (main, L7d before L7e) | 82%, +99, 0 | 86%, +99, 0 |
| 0.17 / 0.085 | 85%, +99, 5 dry stretches once at +99 | 66%, +66, 0 |
| **0.185 / 0.0925 (built)** | **74%, +89, 0** | **70%, +50, 0** |
| 0.20 / 0.10 | 63%, +64, 12 dry stretches | 48%, +53, 3 dry stretches |
| 0.26 / 0.13 | about 40% by hour 16 (stopped) | not run |

Gear at hour 20 with 0.185: 115.8 / 90.3 (L7d 125.7 / 135.7). Done-when (55-75% on both seeds, top Key under +99): met, seed 7 at the top of the band.

**What the misses taught.** Harder Keys cost visible upgrades before they cost wins: a lower Key pays fewer embers (8 a level), so fewer Refires, and `firsthour` counts Forge buys as most past-cap upgrades (L7e's Treasure raises seldom move the shown gear score). At 0.20 delves with a Forge buy from hour 14 fell by more than half (55-60 of 160-168, L7d 120-133 of 175-177) and 3-delve dry stretches came back. At 0.17 seed 7 reached +99 at hour 15.5 and went dry from hour 18 (nothing left to climb). `tools/pastcaps.ts` from the L7d hour-15 save could not pick a value: it won 93-99% at 0.13-0.19 and stalled at 0.35 (its save's Keys were built on 0.13).

**Not done:** the two panel testers (min-maxer, veteran) were not re-run on a fresh hour-15 save. Files: project files horders/design/loot-chase-20dec/l7f/ (reports and logs per value and seed, pastcaps outputs).

## 21. Step 5zzb measured (21 Dec 2026): Key rooms by hand, and no way down after a loss

The 5zza panel's veteran and min-maxer died in room 1 of Key +65 five times of five (9-12 s) on `l7d/hero-h15.json`, while the bot won the same Keys. That save predates L7f, so its Key foes are about 38% tougher than the Keys it climbed. So this step measured both that save and a fresh one played on main after L7f (0de2b8b + #1523's game code: `SEED=8 MINUTES=930 WARP=60 SAVE_DIR=... node tools/firsthour.cjs`, save before delve 388, hour 15.5, level 20, Key best Wrackline +49, Kiln own +44 lifted by the floor to +46).

Probe: `tools/roomfeel.ts` now plays a Key run as client/main.ts starts one (`MODE=solo KEY=client|<n> HERO=<save> DUNGEON=<place>`: keyLevelOf, keyTier, the week's Key Omens, no Heat or Grit). Players: `avg` = firsthour's average bot (the Key band is tuned on it), `casual` = reactBot 0.5 s, forgets 90%, `driver` = casual acting 1 s then standing 1.5 s (the play driver). 8 seeds each, Emberwright.

| Save, place, Key | avg wins | casual wins | driver wins | casual/driver dead in room 1 |
|---|---|---|---|---|
| Old h15 (pre-L7f), Kiln +65 (floored) | 7/8 | 0/8 | 0/8 | 4/8, 6/8 |
| Old h15, Glarewell +65 (floored) | 8/8 | 2/8 | 0/8 | 5/8, 7/8 |
| Fresh h10 (post-L7f), Wrackline +29 (top) | 5/8 | 1/8 | not run | 4/8 |
| Fresh h15.5, Kiln +46 (floored) | 7/8 | 0/8 | 0/8 | 2/8, 7/8 |
| Fresh h15.5, Wrackline +49 (top) | 6/8 | 0/8 | 1/8 | 4/8, 7/8 |

Where the casual wins on the fresh h15.5 save (Kiln): +20 7/8, +30 5/8, +38 3/8, +46 0/8. On the fresh h10 save (Wrackline): +12 7/8, +20 2/8, +29 1/8. Old save (Kiln): +35 5/8, +45 5/8, +55 0/8. Room fights cost the casual 75-91% of max health (median) at its own Key against 13-32% for the average bot; bosses are not the problem (the casual rarely reaches one).

**Finding: real, and not only the old save.** The Key band is tuned so the average bot wins about 70% (L7f), and a hand player a step below it (casual) loses room 1 or 2 almost every time at the Key the game gives it, from about hour 10 on. A casual's own Key on the fresh hour-15 save is about +30, 16 levels under what the game hands it.

**No step down.** `keyLevelOf` (sim/hero.ts) is `max(own, best anywhere - floorGap 3)`. A loss steps `keys[place]` down 1, but in a floored place the floor holds the shown Key where it was (Kiln own +44 -> +43, still +46). Even unfloored, -1 a loss takes ~16 losses to reach a casual's level. The loss line "Key -1 to +64" while the next Key still says +65 is a words fix in 5zzd.

**No game change here:** the fix changes the Key ladder, so it is Steve's pick (card in thread "Check Key rooms on a fresh save"). Files: project files horders/design/batch16-step5zzb/ (probe outputs, both saves).

## 22. Step 5zzh (22 Dec 2026): one true loot line, and Keys by hand measured

**The line.** After a run that brought nothing better, the end screen named the lowest Key whose *ordinary* drops pass the lowest worn piece ("Win at Key +98 here: better gear") and left out the chest piece made 1 iLvl over worn gear (L7b), which every win at the hero's own Key gives. It now names the next Key the player will play here:

- Own Key: "Win at Key +46 here: better gear". True on all three saves tried (`KEY=own LIFTS=1 HERO=<save> npx vite-node tools/keyups.ts`: a worn slot got better in 500 of 500 wins each on h10, h15new and l7d/hero-h15).
- A lower picked Key (5zzb): "Win Key +20: 43% for better gear". The share is the Key sheet's own number; both read `keyUpgradeOdds` (sim/progressline.ts).

Words open to Steve's veto. Checks: tests/key-chase.test.ts, `tools/keychaseshots.cjs` (`PICK=20` for a lower Key; compares the end line with the sheet at 320 and 430 px).

**Keys by hand.** `MODE=solo KEY=<n> DUNGEON=kiln HERO=h15new.json PLAYER=driver|casual` with seeds 1-16, `tools/roomfeel.ts` (it now books each loss by last hit and room, and room health lost by foe):

| Key | driver wins | casual wins | driver deaths by last hit | Crock's share of room health lost (driver / casual) |
|---|---|---|---|---|
| +8 | 16/16 | 16/16 | none | 29% / 31% |
| +20 | 13/16 | 14/16 | Kindled Dead 2, Crock 1 | 33% / 26% |
| +30 | 2/16 | 7/16 | Bursting Floor 4, Kindled Dead 3, Crock 3, Spout 2, Urn Warden 1, Hound 1 | 30% / 34% |

**No number changed, because no foe stands out.** The Crock costs the most health (about 30%), but it lands 3 of 14 driver deaths at +30 and 3 of 9 casual ones, and its share is about the same at every Key, so it is not what turns a win into a loss. The rooms that cost most at +30 are the two-Spout and Spout rooms (median about 100% of max health for the driver, 58-100% for the casual, 2 runs per room kind, so a hint only). What decides it is the Key level: both models win nearly all at +20 and the driver almost none at +30.

**What this does not explain.** The 5zze testers lost at +8 (one, standing outside the green on purpose), +22 and +26, where the driver model wins most. So the model plays better than a tester steering blind through the driver script; the fix for a player in that spot is the lower Key picker. One place (Kiln), one class (Emberwright), one save. Files: project files horders/design/batch16-step5zzh/.

## 23. Step 5zzp (22 Dec 2026): Key loot words, and the bigger prize sized

**Words built (open to Steve's veto).** The 5zzl panel's veteran and min-maxer both read "Loot here: up to iLvl 52" as wrong beside worn iLvl 85, and a lost +40 pick as their own +46 going down.

- **The Key sheet makes one promise, first** (`keyLootLine`, sim/progressline.ts): "Every win: a piece 1 iLvl over one you wear.", on a lower Key "About 65 in 100 wins: ...". The best ordinary drop is named only when it can beat a worn piece or a slot is empty. Below the caps it reads as before.
- **A lost lower Key** says "Fell at 0:32 · own Key stays +46"; the More screen calls the one that moved the "Picked Key".
- **A lost Key offers an easier one**: "Try Key +30" beside "Key +39 again" (`easierKey`: three quarters of the Key lost, none at +1). It only moves the pick, so the own Key stays. One level less would lose the same way (section 21: casual 0/8 at +46, 5/8 at +30).

Check: `tools/keywords5zzp.cjs` (430 and 320 px, Large text; main 9 FAIL, branch ALL PASS), tests/key-words-5zzp.test.ts.

**What a Key win is worth today.** On the hour-15.5 save (`h15new.json`, Emberwright, gear 85.8), own-Key wins on won summaries, the Key held still, no Forge spending, 8 seeds x 20 wins. Damage = power x haste x crit, crit capped at 100%:

| Prize | Damage a win | Health a win | After 20 wins |
|---|---|---|---|
| Today: +1 iLvl on one piece | +0.3% | +2 | +6% damage, +47 health |
| +3 iLvl every win | +0.75% | +7 | +16%, +136 |
| +1, and every 5th win +5 | +0.3%, 5th +1.2% | +2, 5th +11 | +10%, +80 |

So item levels alone stay thin even at three times the size.

**What each prize does to wins** (`tools/roomfeel.ts`, Kiln, own save against the same save after 20 such wins, or with three effects added at their Epic numbers):

| Save | average bot, Key +58 (96 seeds) | casual, Key +30 (48 seeds) |
|---|---|---|
| As it is | 64/96 (67%) | 15/48 (31%) |
| 20 wins, today's prize | 68/96 (71%) | 23/48 (48%) |
| 20 wins, every 5th +5 | 72/96 (75%) | 21/48 (44%) |
| Three effects | 79/96 (82%) | 25/48 (52%) |

96 seeds is about +-9 points, 48 about +-14, so only the effects clearly beat the save as it is.

**The options on Steve's card (nothing of this is built).**

1. **Effects to collect (recommended).** 1 own-Key win in 5 adds one of the ring effects (Second Firing, First Score, Thick Glaze; Hot Rim where the ring lacks it) to a worn non-ring piece, at its Epic number; a repeat lifts it to the Legendary, then Mythic number. Effects are kept by name and don't stack (`loadoutFrom`), so it is about 9 finds, 45 wins. Needs: a place on the item for the effect that Forge and copies keep, the card and win-screen words, and Key foes retuned with a 20-hour run on seeds 7 and 8 (L7f band 55-75%).
2. **A big find every 5th Key win** (+5 iLvl), counted on the win screen. Also adds gear, so the band is re-run.
3. **Choose which of 3 worn pieces goes up.** +1 iLvl is worth 0.21% (chest) to 0.33% (ring) damage, so it is a choice, not a bigger prize.
4. **Keep it as it is.**

One place, one class, one save. Files: project files horders/design/batch16-step5zzp/ (`_opt.ts`, `_opt2.ts`: copy into tools/ to run).

## 24. Step 5zzy (22 Dec 2026): Equip best keeps a ring effect that does more for you

The 5zzw veteran's Equip best took off Brass Grommet (Mythic, Hot Rim: crits hit 25% harder, on a hero who always crits) for Bent Nail Ring (Legendary, First Score: 13% harder above 80% health), because item score counts every ring effect as the same 25.

**Measured first** (`tools/ringfx.ts`, the hour-15 save, average bot, same seeds; damage = foe health taken off a second while a foe is near).

The two rings as they would be worn, both iLvl 85:

| Key | Seeds | Wins, Hot Rim / Bent Nail | Bent Nail's damage at the boss | Over the whole run |
|---|---|---|---|---|
| Kiln +22 | 40 | 40 / 38 | -4% | -7% |
| Kiln +44 | 40 | 34 / 36 | +2% | 0% |
| Kiln +44, other seeds | 60 | 53 / 55 | -6% | -3% |
| Coldmarrow +35 | 40 | 40 / 39 | -11% | +1% |
| Wrackline +40 | 40 | 36 / 38 | -20% | -4% |
| Glarewell +40 | 60 | 57 / 60 | -10% | +10% |

**So the swap was close to a tie, not a clear loss**: 260 against 266 wins of 280. Bent Nail costs damage at the boss in 5 of 6 rows, and makes it up between fights with 42% move speed, where Brass Grommet has pickup range.

Each effect on the same ring, against that ring with no effect (Kiln +22 and +44, Coldmarrow +35, Wrackline +40, 40 seeds each):

| Effect (Mythic) | Damage | Wins of 160 (no effect 143) |
|---|---|---|
| Hot Rim | +15% to +25% | 150 |
| First Score | +3% to +8% | 142 |
| Thick Glaze | none (-1% to +1%) | 144 |
| Second Firing | none (-5% to +1%) | 149 |

So the effects are far apart, and one flat number is wrong for them.

**Tried and dropped: ranking rings by what their effect does.** The average bot then won fewer Keys on the hour-10 save (`pastcaps`, 80 runs a seed, 6 seeds: 199 of 240 Keys, main 227). It put on a Hot Rim ring with pickup range over rings with move speed. Hot Rim itself is good there: with move speed it won 151 of 180, the worn ring 142, Hot Rim without it 138.

**Built (design call, open to Steve's veto).** Gear is ranked as before, but a ring is no longer an upgrade if it would cost you an effect worth more to you than what it brings (`losesEffect`, sim/hero.ts). Damage effects are weighed as the Power that adds the same damage, the other two as the Vitality that adds the same health (`effectScore`; Hot Rim follows your crit chance). Equip best, the end screen, the chest's verdict and a Key's aimed piece all use it. You can still put the ring on by hand: its card now says "You lose Hot Rim: Your crits hit 25% harder". The line names a lost weapon, Treasure or Mythic effect too.

**The Key band.** Same Key climbs on main and here (`pastcaps`, 80 runs a seed): hour-10 save, 3 seeds, 113 of 120 Keys won on both; hour-15 save, 3 seeds, 97 here and 101 on main. Together 210 against 214 of 240, inside seed noise, and `tools/keyups.ts` still lifts a worn piece on 500 of 500 Key wins. The 20-hour run was not repeated.

**Found, not changed: item score undervalues move speed and overvalues pickup range.** The same ring with 42% move speed in place of 123% pickup range did 8-13% more damage (Kiln +44, Glarewell +40, 40 seeds each) and its median win was 6-8 s faster. Its weight moves every slot and every seeded run, so it needs its own step. **Done in section 27.**

**Also found, not changed: a bag piece's card ignores the Forge levels it would take over.** Bent Nail Ring's card says "If you equip it: -21.9% damage" and "Gear score -4.5" at iLvl 58, but putting it on carries the slot's Forge levels over (`asWorn`), to iLvl 85 and +7.8% damage. **Fixed in section 25.**

One class, one bot. Checks: tests/ring-score-5zzy.test.ts; `npm run build && node tools/equipbest5zzy.cjs <out>` (430, and 320 with Large text; main fails, branch ALL PASS).

## 25. Step 5zzzc (22 Dec 2026): the item card compares a piece as it would be worn

**Cause.** Equip carries the slot's Forge levels onto the new piece (`carryForge`), but the card's "If you equip it" line and its gear score change compared the piece as it lies in the bags. On the hour-15 save, Bent Nail Ring read "-21.9% damage" and "Gear score -4.5"; Equip gives +7.8% damage and the same gear score.

**Built (words open to Steve's veto).** Both numbers now come from the piece as Equip leaves it (`equipPreview`, sim/hero.ts). When levels carry over, one line says so, since the piece's own stats above are still its bag stats: "Your Forge levels carry over to it: iLvl 58 to 85". The chest's "Better than your worn ring: iLvl A to B" had the same fault and now names the level the piece goes on at. No fight, drop or Equip best number changes.

**Found, not changed: an Upgrade on a spare piece is spent for nothing when the worn piece has more Forge levels.** The spare already takes those levels over, so the paid one is swallowed: Bent Nail Ring goes on at iLvl 85 with or without a 160-ember Upgrade first. **Fixed in section 26.**

Checks: tests/item-compare-5zzzc.test.ts (every spare piece in five saves: the preview is what Equip does); `node tools/equipbest5zzy.cjs <out>` presses Equip and compares it with the card.

## 26. Step 5zzzd (22 Dec 2026): no paying for a Forge level that Equip gives for free

**Confirmed.** While the worn piece has more Forge levels than a spare, the spare takes over the difference on Equip (`forgeCarry`). Each Upgrade paid on the spare makes that difference one smaller, so it goes on at the same item level.

**Built (words open to Steve's veto).** On such a spare the Upgrade button is off and the line under it says "Equip it before you Upgrade it: your Forge levels carry over, so an Upgrade now would be wasted." Once equipped, it can be raised as before. The rule is in `canUpgrade` (sim/forge.ts), so no path can take the embers. The phone card's switched-off Forge buttons, this one and any you can't afford, are now drawn dim, as the wide screen's list already did. A spare that takes nothing over is raised as before, and Temper is unchanged. No cost, cap, drop or fight number changes; bots only raise worn pieces.

**Not covered:** embers already spent this way are not refunded.

Checks: tests/equip-first-5zzzd.test.ts (every spare in five saves: a raise is refused exactly when Equip would swallow it); `node tools/equipbest5zzy.cjs <out>` presses the button.

## 27. Step 5zzze (22 Dec 2026): move speed scores what it is worth, pickup range scores nothing

**Measured first** (`tools/statworth.ts`, average bot, same seeds). Five heroes play the same delves with the same amount of item score added in one stat at a time, so a fair score gives every stat the same gain: hour-15 Emberwright (Kiln Key +56), hour-10 Emberwright (Coldmarrow Key +18), and the tier-13 Cutwick (Coldmarrow t15), Bulwark and Lumen (Kiln t15).

| Added at the old score | Wins, seeds 1-40 a hero | Wins, seeds 101-160 a hero |
|---|---|---|
| Nothing | 146 of 200 | 200 of 300 |
| Power | 149 | 222 |
| Haste | 155 | 225 |
| Precision (crit) | 154 | - |
| Vitality | 148 | - |
| Move speed | **166** | 231 |
| Half as much move speed | - | **238** |
| Pickup range | 146, every line identical to nothing added | - |

- **Move speed: half the amount already won at least as much as a full amount of Power or Haste**, on seeds the first pass didn't use. It mostly saves health (least lost a minute in 4 of 5 heroes in both passes). So its weight doubles, 1.4 to 2.8. An average roll now scores 0.70 a level, beside Vitality 0.70, Precision 0.72, Haste 0.77 and Power 0.96; it was 0.35, the lowest of all.
- **Pickup range does nothing in a delve.** It only pulls in dropped XP, and foes drop XP only in the stress test (`World.dropGem`, behind `this.stress`). Its weight goes from 0.5 to 0.

**Not proven:** one bot skill (average), no Slagbinder, and 2.8 is "at least this much", not an exact price.

**What changes.** Equip best, the end screen's and chest's verdicts, a Key's aimed piece, Salvage all and the gear a run puts on by itself (below tier 6) lean towards move speed and ignore pickup range. No item, drop or fight number changes.

**The Key band holds** (`pastcaps`, AVG=1 MIX=1, 80 runs a seed, seeds 1/101/303): hour-10 save 93 of 120 Keys won here, 89 on main; hour-15 save 90 and 91. Together 183 against 180 of 240, no clear difference. `tools/keyups.ts` still betters a worn slot on 999 of 1000 Key wins. The fight-budget gate passes in all 12 places. The 20-hour run was not repeated.

**Open, not built: pickup range is a dead stat.** Gear still rolls it, the Hero tab says "How far away dropped XP flies to you", and Ember Pull and Nimble promise +40% of it. Taking it out or giving it a job changes every roll, so it is its own step (roadmap 5zzzf).

Checks: tests/stat-score-5zzze.test.ts; `node tools/equipbest5zzy.cjs <out>`.

## 28. Step 5zzzf (22 Dec 2026): pickup range brings loot bags to you

**Design call (Steve may veto): pickup range got a job instead of being taken out.** It stretches how far off a loot bag on the floor flies to you, by the amount the gear or Spark says. With none, a bag is taken at 46 px, as before (`BAG_REACH`, `World.pickupRange`, `World.updateDrops`). Before this it only moved the XP gems of the stress test.

**Why not remove it.** Taking it out of the stat pool gives every item a different roll, turns about a fifth of the bonus stats into ones that win fights (so the Key foes would need another tune), and needs saved gear rewritten, which can't be undone. This way no item, roll, draft or save changes, and undoing it is one line.

**What it is worth.** Little, and it says so: its item score stays 0, so Equip best still never picks a piece for it. It saves steps, not fights. On 12 bot runs a place on main, the bags not taken the moment they fell lay 46-480 px from the hero: about 2 a run in the Kiln, under 1 in the Foundry, Coldmarrow and the Wrackline. A level 40 roll (about +34%) reaches 62 px; with Ember Pull at rank 3 on top, 136 px.

**Words.** Hero tab: "How far away a loot bag on the floor flies to you." Ember Pull and Nimble keep their line and gain a tip: "Loot bags on the floor fly to you from 40% farther, and you walk 6% faster." (7% for Nimble).

**Left alone:** the Lumen's light motes keep their own reach, because they heal and a wider reach would change fights. If Steve would rather have the stat gone, do it together with a Key foe tune.

**Seeded runs.** Loot and draft rules are the same, but a hero wearing pickup range takes some bags sooner, so that seed plays out differently from there. Heroes with none play exactly as before. The fight-budget gate passes in 11 places; Coldmarrow's Emberwright boss fell to 59 s on its 6 seeds (73 on main), and on 48 seeds it is not shorter: 46 wins, medians 61 and 65 s, against 45 wins, 51 and 64 s on main. So its baseline is refreshed. Two Key saves wearing a lot of it win 59 of 80, main 58 (hour-15 save at Kiln +56, hour-10 save at Coldmarrow +18, seeds 1-40).

Checks: tests/pickup-range-5zzzf.test.ts.

## 29. Step 5zzp, part 2 (23 Dec 2026): Effects to collect, built

Steve picked "Effects to collect" from section 23's card (22 Dec).

**What it does** (`sim/keyfx.ts`). Past the caps, 1 won own Key in 5 (`KEYS.fxShare`) adds a named effect to a worn piece, or raises one. The effects are the strong rings' four (Second Firing, Thick Glaze, First Score, Hot Rim); ranks 1, 2 and 3 are a ring's Epic, Legendary and Mythic numbers. A lower picked Key brings one less often, as with the aimed piece.

- A hero has each effect once, a piece holds one, and a ring never holds one.
- The same effect on a ring counts once, at its best number. One the ring already gives in full is not found.
- An effect stays with its slot: Equip, a drop worn mid-run, a Treasure copy and the Weekly Cache all move it to the piece worn there. So it never makes new loot worse, and item scores leave it out.
- It has its own random stream: every other roll of a run is as before (in a test).
- With all four at rank 3, nothing more rolls and the Key sheet stops promising it.

**Where it shows.** Key sheet ("1 win in 5 also adds an effect to a worn piece", and the ones you have), the opened chest (name, slot and what it does), the end screen's short line, More, and the piece's card ("First Score, rank 2 of 3: ..."). On short and landscape phones the chest screen leaves the run's numbers to More when there is an effect to name. Check: `tools/keyfxcheck.cjs` (main fails).

**Key foes retuned.** Full 20-hour runs (`tools/firsthour.cjs`), average bot, Key wins in hours 14-20 (band 55-75%). Dry = stretches of 3 delves with no visible upgrade.

| Foe health / damage a level | Seed | Key wins | Top Key won | Dry |
|---|---|---|---|---|
| 0.185 / 0.0925 (was) | 7, 8 | 78%, 78% | +99, +89 | 0, 0 |
| 0.205 / 0.1025 | 7 | 76% | +99 | 0 |
| **0.215 / 0.1075 (now)** | 7, 8, 10 | 73%, 71%, 74% | +76, +88, +99 | 5, 1, 0 |
| 0.23 / 0.115 | 7, 8 | 58%, 71% | +58, +83 | 7, 2 |
| 0.255 / 0.1275 | 7, 8 | 67%, 61% | +64, +57 | 3, 18 |

Before this step 0.185 read 74% and 70% (section 20), so Keys are about as hard as they were. The rows are not one build: 0.215 ran on a later main (#1556-#1566 in) and its driver counts an effect as an upgrade; the others did not. #1558 (move speed's score) is in all of them, so the rise from 74/70 to 78/78 is not the effects alone.

**What it costs.** Dry stretches are back on one seed (5 between hours 13 and 18; there were none before), because lower Keys pay fewer embers for the Forge.

**How long it lasts.** The bot had every effect after 76 to 85 Key wins, around hour 10, in all three runs. After that a Key win pays as it did before this step.

**Found, not fixed: the autopilot can stand still for good.** 2 of the 13 runs lost a seed to one delve that never ended (Coldmarrow Key +5; Glarewell t15), and L7a had one too, before this step. Replayed from the Glarewell save (51 seeds): 3 runs stood 230 to 290 seconds in the Glarewell room "Lensbearer and the Dark", the hero still at the door, the last two foes at full health, not coming. The one traced had 24 standing floor marks around. It is the bot not walking; whether a player at the door meets the same two foes standing still was not checked.

Files: project files horders/design/batch16-step5zzp/run20h/ (logs, reports, `stall-glarewell.json`).

## 30. Step 5zzzg (23 Dec 2026): the chest names the slot a Treasure is worn in

**Confirmed.** A plain Mythic piece rolls its power on any slot. When that power belongs to a Treasure you don't hold yet, the piece becomes that Treasure where it is (`convertBag`), so the Ice-Saw Mitts can be a ring. The chest took the slot from the Treasure's definition: a worn one read "Your spare chest piece goes up: iLvl 86 to 87 (you wear 87)".

**Built, words only.** The chest's line, its kind ("Treasure ring") and its icon use the slot the piece sits in, and "spare" means it isn't worn. No loot rule, roll or number changes.

**Measured** on the hour-15 save (Emberwright, Key +43): 20 chains of 30 faked wins, putting on every upgrade between wins.

| | Wins of 600 |
|---|---|
| Chest shows a held Treasure that a copy changed | 417 |
| ... with the wrong slot, before / after | 32 / 0 |
| ... of those, "spare" about a worn piece, before / after | 30 / 0 |
| A Treasure in a foreign slot somewhere in the bags | 524 |
| One worn, with another Treasure in its usual slot | 186 |

From the hour-10 save, 0 of 750 single wins made a new one, so it is a late-game thing.

**Steve picked "Keep it" (23 Dec 2026): a Treasure may sit in a foreign slot, the rule stays as it is.** What was weighed:

- **For keeping it.** It lets a hero wear two Treasures that normally share a slot (the Shawl on the chest and the Quilt as a ring), in 186 of the 600 wins above. That is a find worth having, past the point where most drops stop mattering. Stopping it would mean taking such pieces off heroes who wear them, or keeping old ones and refusing new ones, and Key fights were tuned with it in.
- **Against.** The name doesn't match the slot: "Ice-Saw Mitts" as a ring reads like a mistake even when the line is right.
- **If Steve says no:** stop new ones only (a Mythic power rolls only on its Treasure's own slot), leave worn ones alone, and re-run the 20-hour Key band, because Mythic rolls change.

**Not measured:** how many more fights the second Treasure wins. **Left as it is:** the Journal's Treasures page lists each Treasure under its usual slot, which is where its own drops land.

Checks: tests/gear-verdict-5zz.test.ts (main fails). Probe: project files horders/design/batch16-step5zzzg/treasure-slot-chain.ts (copy into tools/, run with vite-node).

## 31. Step 5zzzn (23 Dec 2026): gear tells one story

**A Treasure says one number.** A ranked Treasure showed its rank's number and, below it, rank 1's text: the Heir's Prism "22% to a nearby foe" over "15% extra damage". The fight always used the rank's number. Now every place that prints an effect reads it at the worn rank (`sim/content/ruletext.ts`): item cards, the Journal's Treasures page, the gear chips under your health and their tips, and the one-time line about gear powers.

- **Sets too.** A rank 3 set Treasure makes both bonuses 25% stronger, but its card and chips still said "+10%". They now say "+12.5%". Where a bonus also helps an ally, the ally's share follows their own rank, and the line says so.
- **The Dowager's Shawl** says "Blink recovers 60% sooner" on both lines (it was "x0.4" and "twice as fast").
- "both bonuses, x1.25" reads "both bonuses, 25% stronger".

**The chest says what you wear went up.** Order on the chest now:

1. A new Treasure that is for you (ready to wear, or put on already).
2. A worn Treasure that a copy raised: "Your weapon goes up: iLvl 54 to 55", or "Your ring goes up: rank 1 to 2".
3. A new Treasure that isn't better than yours, and the rest as before.

When 2 leads, the new Treasure is named under it ("New Treasure: The Taster's Ring"). When 1 leads, or two worn pieces went up, the other rise is said under it ("Also up: your weapon, iLvl 54 to 55"). Two copies of one Treasure read as one rise.

**More about this delve** no longer says "is at its best" about a Treasure the same run raised: "Another copy of your Stoker's Last Tongs: 35 embers instead."

Words only: no loot rule, roll or number changes. The order is a design call, open to Steve's veto. Left for step 5zzzo: what "better roll: stats +11%" counts.

Checks: tests/gear-story-5zzzn.test.ts (main fails); `npx vite build && node tools/gearstory5zzzn.cjs <out> <hero.json>` for the chest on three phone sizes and with Large text (about 25 s).

## 32. Step 5zzzo (23 Dec 2026): a better roll is better for your hero

**Measured first** (`tools/rollworth.ts`: six Emberwright Key saves, 2,000 copies of every worn Treasure at its own rarity and item level, no fights). "Weaker" is item score with crit past 100% left out, for the hero who wears it.

| | Before | After |
|---|---|---|
| Copies called better, of 56,000 | 11,890 | 15,408 |
| Weaker for the hero | 970 (8.2%; 42% and 49% on two of the six saves) | 0 |
| Better for the hero, but turned down | 4,700 | 0 |
| Some stat that works falls | 84% | 86% |
| Less damage a second, for health or move speed | 39% | 45% |

- In whole Key wins it came up far less: 339 better rolls in 4,320 wins (the same saves, all 12 places), 1 of them weaker. Most copies in a Key win raise a piece's item level instead.
- The veteran's weapon (5zzzm) really was better for them, by about 10% of its stats' score with its wasted crit left out. The words were the fault: "stats +11%" over five stats, three of which fell.

**Built (design calls, open to Steve's veto):**

1. **Crit past 100% counts for nothing** when a Treasure copy is judged (`betterRoll`), when a higher copy brings its own roll (`takeCopy`), and when a Key's piece picks its slot. Crit from everything else you wear and your talents fills the 100% first (`critRoom`).
2. **The line names the stats.** "Took a better roll: +12.5% move speed, +1.0% damage, -6.3% attack speed, -13 health, -48.9% pickup range." The chest has one line, so it gives the biggest rise and the biggest fall; "More about this delve" gives all. Crit that did nothing is not listed. The "+11%" is gone.

**Key wins hold:** `pastcaps` (AVG=1 MIX=1, 40 runs, seeds 1 and 101, hour-15 save from Key +61 and hour-10 save from +18) won 69 of 80 Keys, main 70 of 80. The 20-hour run was not repeated. `tools/keyups.ts` betters a worn slot on 99-100% of Key wins, as on main; it and the event log's "beat what you wore" now use the hero's own score (`heroScore`).

**Not changed here (section 33 did it):** Equip best, the "better than yours" verdict and the gear a run puts on by itself still count crit in full (`itemScore`). They can call a piece better that isn't for a hero who always crits; changing them changes what the bots wear, so the fight baseline would need a refresh.

Checks: tests/better-roll-5zzzo.test.ts; `npx vite build && ROLL=1 node tools/gearstory5zzzn.cjs <out> <hero.json>` (the chest line on three phone sizes and with Large text).

### Step 5zzzze (23 Dec 2026): it names every stat it lowers

The 5zzzzb veteran's chest said "better roll (+11.0% move speed, -6.1% attack speed)" and left -48.9% pickup range to "More about this delve".

**Measured first** (`tools/weaponworth.ts`, average bot, the veteran's Key save, 40 seeds a row, the same seeds for both). Only the weapon's stats differ; both are the rank 3 Tongs at iLvl 54.

| Tier 15, Key | Wins, old roll / new | Damage a second | Health lost a minute | Median win |
|---|---|---|---|---|
| Kiln +20 | 37 / 39 | +2% | 47% / 40% | 78 / 80 s |
| Kiln +30 | 33 / 33 | +8% | 48% / 52% | 93 / 92 s |
| Coldmarrow +25 | 36 / 38 | +13% | 56% / 45% | 61 / 59 s |
| Wrackline +25 | 29 / 31 | 0% | 71% / 80% | 76 / 81 s |
| All 160 | **135 / 141** | | | |

So the new roll is no worse, and probably a little better: the rule was right for this weapon and the words were at fault. One save, one class, one pair of rolls.

**Built (design call, open to Steve's veto):** the chest names the biggest rise and **every** fall: "better roll (+11.0% move speed, -6.1% attack speed, -48.9% pickup range)". "More" still lists all, the other rises too. Of 6,180 better rolls made up for two Key saves, 92% lower at least one stat and 49% two or more; none lowered over four. On short and landscape phones a line with two falls or more takes the room of the run's numbers (with Large text or a Wear button) and of the chest's other pieces (with a Wear button, or a Key's effect and Large text); both wait under "More".

**Turned down:** a higher bar for a swap that lowers a stat (nearly all do, and this one did no harm), and a refuse button (one more choice after every such win, against a swap that fights as well or better).

**Left as it was:** crit past 100% is still not named (the veteran's +8 did nothing for them). With both a Key's effect and a Wear button, short and landscape phones leave the whole "Also up" line to "More", as before.

**Found, not changed:** a copy that raises the item level can bring its own roll too (`takeCopy`), and its line says only "iLvl 53 to 54". A stat that falls there is named nowhere.

Checks: tests/better-roll-5zzzo.test.ts; `npx vite build`, then `ROLL=1` or `ALSO=1 node tools/gearstory5zzzn.cjs <out> <hero-key-3fx.json>`, each also with `WEAR=1` and `FX=1` (three phone sizes, two with Large text).

### Step 5zzzzj (23 Dec 2026): gear that swaps itself and lowers something

The 5zzzzg panel: a small-phone tester's max health went 259 to 238 beside a green "▲ +5", the chest then printed that fall under another piece's name, and a veteran's amulet "took a better copy: iLvl 53 to 54" while crit went from 127.9% to 111.0%.

**Measured first** (`tools/swapworth.ts`). It finds the swaps, then plays the same delves (same seeds and bot, gear held fixed) in the gear before and after each one.

| | Swaps found | Lower max health | Fought | Wins before | Wins after |
|---|---|---|---|---|---|
| Put on mid-run, five classes, tiers 2-4, casual bot | 338 | 60 (18%) | 44 swaps, 10 seeds each | 272 of 440 | 274 of 440 |
| A Treasure copy one level higher, tier 13 and Keys, average bot | 9,200 made up | 1,502 (16%); 4,076 (44%) lower some stat that works | 58 (14 of them at two places), 8-10 seeds each | 421 of 548 | 431 of 548 |

- A mid-run swap that lowers health takes 1-9% of it at the median, by save, and 11% at worst. 21 of the 60 came in the boss's room.
- Health lost a minute and the length of a delve barely moved either way.
- **The third way**, always keeping the held roll and raising it to the copy's level: 421 of 548. No better than today's rule, which keeps whichever scores higher.
- These counts can't tell a gap of a few points from none. They do rule out a swap that clearly hurts. Lumen had few or no falling swaps to test, and all Key rows are Emberwrights.

**Built (design call, open to Steve's veto):** no rule moves; a fall is said where the rise is.

1. The pick-up line: "Bed Warmer ▲ +5 -21 health" (the event carries `hpLoss`).
2. A higher copy that lowers a stat: "iLvl 54 to 55 (+20.0% move speed, -10.0% attack speed)" on the chest (biggest rise, every fall), all of it under "More". A copy that lowers nothing says only the item level, as before (`copyWords`).
3. The chest names the piece first: "Bed Warmer, put on mid-run: max health 259 to 240".

On short and landscape phones those lines take the room of the run's numbers and, at their fullest, of the other pieces; both wait under "More".

**Turned down:** no swap when health falls (it would refuse 1 swap in 6 that fights as well), and always keeping the held roll.

**Left as it was:** crit past 100% is still not named, so the veteran's own line would not change: that amulet cost no working crit. A rarer copy at the same or a lower item level still changes a Treasure without a line about its stats.

Checks: tests/better-roll-5zzzo.test.ts; `npx vite build`, then `COPY=1` and/or `HP=1 node tools/gearstory5zzzn.cjs <out> <hero-key-3fx.json>` (also with `WEAR=1`, `FX=1`, `ALSO=1`), and `KINDS=toast TOAST_LOSS=154 node tools/smallthings5zp.cjs <out>`. Data: project files horders/design/batch16-step5zzzzj/.

### Step 5zzzzr (23 Dec 2026): a better roll reads as better

The 5zzzzm veteran, the third panel in a row: "+12.4% move speed, -9.0% attack speed, -13 health, -48.9% pickup range" is honest and still reads as a downgrade.

**Measured first.** Of 636 better rolls made up for that save (1,000 copies of each worn Treasure), 327 lower more stats than they raise and 111 more lower as many. Then `MODE=roll tools/swapworth.ts`: the same delves in the held roll and in the new one (average bot, tier 15, 40 rolls, 12 seeds each).

| The roll | Wins with the held roll | Wins with the new roll |
|---|---|---|
| lowers more stats than it raises | 229 of 324 | 219 |
| lowers as many as it raises | 124 of 156 | 116 |
| raises more than it lowers | 111 of 168 | 113 |

Emberwright (Kiln +34, Coldmarrow +28), Bulwark (Kiln +32) and Slagbinder (Kiln +30) Key saves. The gaps are within noise. They show no gain from the first two kinds, not that those do harm.

**Built (design call, open to Steve's veto):**

1. A Treasure copy's roll is taken only when it scores higher **and** raises more stats than it lowers (`readsBetter`, sim/hero.ts). Crit past 100% counts as no change, as before. All three panels' rolls would now be turned down, and the weapon stays as it was.
2. The same for the roll a higher copy brings (`takeCopy`): the held roll is raised to the new level instead.
3. The chest's short line names every fall and one more rise than falls, so it never shows more losses than gains for such a roll: "Better roll: +11.0% move speed, +45 health, -48.9% pickup range". It named only one rise before.

**What it costs.** Better rolls in won Keys at the save's own Key, 1,500 wins a save (`applyRun`, no fights): 38 to 18 (Emberwright), 51 to 7 (Bulwark), 21 to 10 (Slagbinder), 69 to 16 (hour-15 rings save). Embers a win are the same within 1, and a worn slot still gets better on 99-100% of Key wins (`tools/keyups.ts`). `pastcaps` (20 runs, two saves) ends on the same gear score and Key as main.

**Turned down:** "+12.4% move speed outweighs ..." (the score says so, the fights don't); a keep-or-swap button (as in step 5zzzze); only rolls that lower nothing (43 of the 636, so the find would all but vanish).

**Left as it was:** a **rarer** copy still brings its own stats whatever they lower (it has more of them). On these saves that is the only line left with as many losses as gains. Cutwick and Lumen saves had too few better rolls to test. No tester has seen the new lines.

Checks: tests/better-roll-5zzzo.test.ts; `npx vite build`, then `ROLL=1`, `ALSO=1` or `COPY=1 node tools/gearstory5zzzn.cjs <out> <hero-key-3fx.json>` (with `WEAR=1`, `FX=1`, `HP=1`), now on the longest line, five stats. On short and landscape phones it takes the flavour line's and the run numbers' room. Data: project files horders/design/batch16-step5zzzzr/.

## 33. Step 5zzzu (23 Dec 2026): Equip best leaves out wasted crit too

After section 32 the chest judged a Treasure's roll for its hero, while Equip best still counted crit past 100%, so the button could put on a piece the chest had called weaker.

**Built (design calls, open to Steve's veto):**

1. **One score for "is it better"** (`heroScore`: item score with crit past 100% left out). Equip best, the end screen's Equip upgrade, the chest's "better" and "stronger stats" lines, "Higher iLvl, weaker stats", the ring-effect check, a Key's aimed piece, the order of the Bags and the gear a run puts on by itself all use it.
2. **Pieces are picked one at a time**, biggest gain first, each judged beside the ones already picked (`lootUpgrades`). Crit is shared by all six slots: judged apart, two pieces could both be taken for the same missing crit, or both for shedding the same spare crit, and leave the hero under 100%.
3. **Salvage all keeps more, never less:** also any piece Equip best would put on.

**Key wins** (`pastcaps`, AVG=1 MIX=1, 40 runs, seeds 1, 101, 201, 301, 401 and 501, each save from its own Keys; all three saves are Emberwrights, no other class was tried):

| Save | Crit | Before | After |
|---|---|---|---|
| Hour 10 | 168% | 96 of 120 | 111 of 120 |
| Hour 15 | 220% | 88 of 120 | 101 of 120 |
| Hour 20 | 233% | 91 of 120 | 95 of 120 |
| All | | 275 of 360 | 307 of 360 |

"Before" is main with #1617 and #1618 in. The wins of one 40-run series lean on each other (each run wears what the last one paid), and 5 of the 18 series went the other way, so read it as "no worse, probably better". Keys may climb a little faster; the 20-hour run was not repeated. `tools/keyups.ts` still betters a worn slot in 500 of 500 Key wins on each of three saves.

**The fight baseline did not move:** all 40 cells of the gate (seeds 1-6) came out identical to #1618's, so `tools/matrix-baseline.json` is unchanged. Its bots wear fixed gear files (5-87% crit) and only put on drops below tier 6 (`CHEST.bagEmbersFrom`), where nobody is near 100%.

**Seen, unchanged:** when a higher-level piece goes on, the Forge levels it passes on can lift another spare a little further, so Equip best sometimes offers one more small swap after a press (0-3% of made-up four-piece chests).

Checks: tests/equip-best-crit-5zzzu.test.ts. In the built page at 390x844 with the hour-15 save: "Equip best 4 upgrades", one tap, crit 220% to 158%, button gone.

## 34. Step 5zzzw (23 Dec 2026): Equip best weighs a weapon's effect by what it does

The 5zzzt veteran's Equip best took off The Stoker's Last Tongs (iLvl 54, rank 3: every 5th orb x3.75) for The Burning Glass (iLvl 52, rank 1: orbs pass one small foe).

**Measured first** (`tools/weaponworth.ts`, average bot, same seeds). The two weapons on the veteran's save:

| Key | Seeds | Wins, Tongs / Glass | Glass's damage a second |
|---|---|---|---|
| Kiln +19 | 20 | 19 / 19 | -16% |
| Kiln +30 | 20 | 18 / 12 | -22% |
| Coldmarrow +25 | 20 | 19 / 16 | -13% |
| Wrackline +25 | 20 | 16 / 8 | -33% |
| All | 80 | **72 / 55** | |

So the button did make the hero weaker. **Cause:** item score counts every rank 1 effect as the same 25 and every rank 3 as 37.5. Each effect on the same weapon, against that weapon with no effect:

| Effect | Rank 1 | Rank 3 | Runs |
|---|---|---|---|
| Banked Flame (Emberwright) | about +15% damage | about +25% damage | 20 seeds each: Kiln +18, +30 and +44, Coldmarrow +25, Wrackline +25, and Foundry t6 (rank 1 only); four saves |
| Warding Sweep (Bulwark, the Sled Board) | 15 wins to 32 of 32 | 32 of 32 | Kiln and Coldmarrow t15, 16 seeds each |
| Piercing Cinders, Cast-Cutter, Worrying Edge, Rallying Sweep, Tender Light, Rebuking Light, Clinging Slag, Tempered Lob | 0-5% damage, wins within 3 of no effect's | the same | 32-60 runs each |

One Banked Flame row went the other way: rank 1 won 5 of 20 against 7 with no effect at Kiln +18 on the hour-10 save (rank 3 won 13). Tender Light helps allies, and solo runs can't show that.

**Built (design calls, open to Steve's veto):**

1. **Banked Flame and Warding Sweep score what they do for this hero** (`weaponEdge` in `heroScore`, sim/hero.ts): Banked Flame as the Power that adds the same damage (94 more Power did about as much as rank 3), Warding Sweep as Vitality (60% of max health at a 1.5% shield; half to all of max health did about as much). They count on any weapon that carries them, not only a Treasure. The other eight keep the old number, and no weapon scores less than before.
2. **It ranks weapons, not only holds one back** as section 24's ring rule does, so Equip best also puts the Tongs back on. The end screen, the chest, a Key's aimed piece, the Bags' order, Salvage all and a run's own pick-ups follow.
3. **The words name the effect.** "Higher iLvl, but you lose an effect" and "Stronger effect than your worn weapon, but iLvl 60 to 54" where the stats alone would say the opposite.
4. **One level on the card.** A spare piece's card says "iLvl 46 (52 on you)", as the end screen does, above the gear score change worked out at 52. The line about Forge levels moved up from under the compare.

**On the other Key saves.** Hour 15, the Tongs against a made-up rank 3 Glass at the same item level and 26% move speed: 30 against 29 wins of 40, and 23-29% more damage. `pastcaps` (AVG=1 MIX=1, 40 runs, seeds 1, 101, 201 and 301, main and this branch):

| Save | Keys won, main | Now |
|---|---|---|
| Hour 10 | 40 of 80 | 49 of 80 |
| Hour 15 | 53 of 80 | 53 of 80 |
| The veteran's | 70 of 80 | 70 of 80 |
| All | 163 of 240 | 172 of 240 |

In the hour-15 and veteran rows every run came out identical, so no weapon pick changed there. Read it as "no worse". The 20-hour run was not repeated, and no other class's Keys were tried.

**Not covered:** the Treasure and Mythic effects of the other slots still count as a flat 25 to 37.5, and were not measured. "Stronger stats, lower iLvl" on the folded loot line can mean an effect.

Checks: tests/equip-best-effect-5zzzw.test.ts; `npx vite build && node tools/equipbest5zzzw.cjs <out> <hero-key-3fx.json>` (430, and 320 with Large text; main fails).

## 35. Twenty hours again (batch 17 step 12, 23 Dec 2026)

`MINUTES=1200 DELVES=1200 WARP=60 node tools/firsthour.cjs`, average bot (Emberwright), seeds 7, 8 and 10, on main 072a5d9 (#1620 in; #1621 to #1626 landed while it ran and are not). None of section 29's runs could stand in: about 20 changes to the sim have merged since. **Bar not met**: no number was changed here; the rows are 12a-12c.

| | Bar | Seed 7 | Seed 8 | Seed 10 | Section 29 (7 / 8 / 10) |
|---|---|---|---|---|---|
| Key wins, hours 14-20 | 55-75% | 59 of 89, 66% | **49 of 90, 54%** | 57 of 76, 75% | 73 / 71 / 74% |
| Three delves with nothing visibly better | 0 | **4** | **1** | **1** | 5 / 1 / 0 |
| A first in every hour | hours 1-10 | every hour to 20 | every hour to 20 | every hour to 20 | none in hour 14 on seed 7 |
| Most new things on one screen | 2 | 2 | 2 | 2 | |
| Empty loss screens, page errors | 0 | 0 | 0 | 0 | |
| Top Key won | | +61 | +71 | +68 | +76 / +88 / +99 |
| Gear score at hour 20 | | 100.5 | 99.5 | 98.7 | |
| Delves (won) | | 515 (85%) | 509 (81%) | 468 (85%) | 541 (87%) / 541 (88%) / 524 (88%) |

**Keys did not get easier.** #1617 and #1620 read as easier on a few saves (275 to 307 of 360 Key runs). Over a whole save the ladder takes that back: all three seeds together win 165 of 255 (65%, was 195 of 269, 72%), the middle of the band, and climb less high. Seed 8 is one win under the floor and one seed swings about 10 points, so this is no reason to change Key foes for everyone.

**The Foundry is the hard Key.** After hour 10, at a Key below the save's best (the Foundry was never the top Key):

| Key place | Wins now | Section 29 |
|---|---|---|
| Foundry | **12 of 40** | **19 of 44** |
| Kiln | 42 of 60 | 38 of 46 |
| Wrackline | 27 of 39 | 48 of 69 |
| Coldmarrow | 41 of 56 | 34 of 36 |
| Glarewell | 28 of 36 | 28 of 39 |

17 of the 28 Foundry losses name the Glass Warden's Mirror Ward as the last blow (12 of 25 before), so it is older than today's changes. The Ward sends back a share of your own hit (`FOUNDRY.mirrorReflect`), so it probably grows with your gear faster than your health does; that was not measured, nor whether a person stops hitting in time. In hours 14-20 the Foundry won 7 of 27, and seed 8's share of that is 2 of 11.

**The six stretches.** Each has a lost Key in it, and in none did the Forge have enough for a raise. A raise past the caps cost 620 to 1,190 embers there, and a plain win paid about 180 to 245 plus 30. Four of the six are in seed 7's last hour, when it won 8 of 16 Keys.

**Hour 2 is a harder climb.** The three seeds won 16 of 39 delves in hour 2 (31 of 44 in section 29) and 2 of 14 at Wrackline tier 14, and tier 14 fell at hour 2.3 (about 1.5 before). The three runs share dungeon seeds (a delve's seed is the run's plus its number), so they are not three separate tries. Checked apart: the 31 saves those delves started from, 8 new seeds each, 248 runs a build, average bot:

| Build | Wins of 248 |
|---|---|
| 7088d1f (section 29's step) | 155 |
| 0cf26c5 (just before #1602) | 141 |
| 7ca5d1f (#1602, two Sparks from one screen) | 121 |
| 072a5d9 (this run's build) | 124 |

The whole drop, 63% to 50%, is more than chance. No single step in the table is: #1602 is the biggest, not proven. The saves come from today's runs and lean to the tier they were stuck on. These are level 7-11 heroes at tiers 11-14, a place where stepping down a tier is a fair answer, so whether hour 2 should be this steep is a design call (12b).

**Not measured:** casual hands, other classes, Cousin Fork as she is since #1621, and Equip best as it is since #1625 (section 34: Key wins 163 to 172 of 240), which should push Key wins up a little.

**The driver needed a fix first.** Since #1615 a worn piece's sheet prints the bare gear score, and `tools/firsthour.cjs` looked for "Gear score 16.8", so no Forge raise counted as an upgrade. That would have shown as stretches that aren't there. It reads both now.

Files: project files horders/design/batch17-step12/ (logs, reports, the hour-20 heroes, `sum.py`; `replay.ts` for the hour-2 table, copy to tools/pt/).

## 36. The hour-two climb (batch 17 step 12b, 23 Dec 2026)

**The call (design, Steve may veto).** A level 7-11 hero should not stand at one tier for most of an hour. On the climb the average bot should win about 60-85% at its own top tier, and a fight that is lost should be lost in a couple of minutes, not after five. Being sent up is fine: the hub keeps opening the next tier, and "Try tier N" stays the answer to two losses. What was wrong was the fight.

**The cause.** Aunt Ebb's health at tiers 11-14 was fitted to test heroes nobody is at that point. The Emberwright's hero-t13 file is level 19 with gear score 28; the saves of three played runs at tier 13 are level 9-11 with gear score 17 to 18. So she lasted 100-190 s against the 60-90 s she should, and Spring Tide takes a share of health every 21 s (10% in the ring, 30% out of it), so a fight twice as long costs twice as much. Spring Tide was the biggest source of damage in 43 of the 59 losses to her. The same fault was fixed for tiers 7-9 on 22 Dec (balance.md).

**The saves.** Section 35's 31 saves were not kept and the runs do not repeat exactly, so these are new ones: the same build (072a5d9), seeds 7, 8 and 10, 145 minutes. They gave 27 Wrackline saves at tiers 11-14. On main they win 120 of 216 (56%), against 124 of 248 (50%) in section 35.

**The change.** Her health for a lone hero at Wrackline tiers 11-14 (`SOLO_TIER_SHARE`, and tier 13's class shares in `ENTRY_BOSS`). The four other classes lost in the rooms, not to her (68 of 71 losses), so they also take 15-25% softer hits there (`HARDER.early`). Parties, Keys (tier 15) and tiers 5-10 are unchanged.

Emberwright, 27 played saves, 8 dungeons each, average bot (`tools/firsthour.cjs`'s player). FRESH = other dungeons:

| Tier | Main | Now | Main, FRESH | Now, FRESH | Her fight in wins, main | now |
|---|---|---|---|---|---|---|
| 11 | 36 of 48 | 40 | 30 of 48 | 37 | 99 / 119 s | 77 / 84 s |
| 12 | 30 of 48 | 35 | 37 of 48 | 40 | 140 / 129 s | 77 / 75 s |
| 13 | 28 of 56 | 44 | 22 of 56 | 42 | 190 / 188 s | 98 / 128 s |
| 14 | 26 of 64 | 38 | 19 of 64 | 43 | 166 / 144 s | 84 / 102 s |
| All | **120 of 216, 56%** | **157, 73%** | **108 of 216, 50%** | **162, 75%** | | |

Tier 14 alone is 81 of 128 (63%, was 45, 35%). Tier 13 still runs longer than 90 s on these saves. It is 63 s in the fight check, which plays without the hub's Heat and Grit; a lower share put the check under its 60 s floor and won no more runs.

The other classes, a second character of level 8-10 (`tools/progression.ts`), 12 dungeons a cell: 121 -> 147 of 192 (63% -> 77%), no class under 7 of 12 at any tier. Her fight ran 65-271 s and now runs 61-102 s.

**The fight checks.** The gate's Wrackline row and the tier sweep's Wrackline tiers 11-14 now play `climb-t11` to `climb-t14` (tools/heroes/matrix), a hero a player has there. The five Wrackline cells of `matrix-baseline.json` are re-made with them. Lumen's named fight reads 64 s there (54 with the old file); on main the new file reads 73, so that is the hero, not the change.

**Not fixed.**
- One named pack, "Bollards in the Shoals", still ends some of these runs early: 20 of the 37 room losses on main, and the Emberwright's rooms did not change.
- The other four solo places are fitted to the same over-levelled heroes at tiers 11-14. With fair ones, all classes, 4 dungeons a cell, they win 223 of 320 (70%), but the Kiln at tiers 13-14 wins 17 of 40 and many bosses run 100-150 s. That is new row 12d.
- Not measured: a casual player, and a fresh two-hour run with the change in.

Files: project files horders/design/batch17-step12b/ (`saves/`, `hour2.ts`, `run.sh`, results).

## 37. Mirror Ward at late Foundry Keys (batch 17 step 12a, 23 Dec 2026)

**Built (design call, open to Steve's veto): one Mirror Ward sends a hero back at most a fifth of their max health** (`FOUNDRY.mirrorCap` 0.2, sim/world.ts). The share of each hit that comes back is unchanged, the next Ward counts afresh, and a hero already under a fifth can still fall to it. It holds at every tier, for every class, and for the foes that share the Ward (Fire Screen, Crier).

**What was wrong.** Not one big hit. The hour-20 Emberwrights of section 35 (seeds 7, 8, 10) at their own Foundry Key, +58 / +68 / +65, average bot: nine in ten reflected hits took 2% of their health or less, but one Ward's three seconds added up to 15-29% in the middle case and 65-74% in the worst tenth. So a cap on one reflection, the row's example, does nothing (10% a hit: 19 of 72 wins, was 18). Damage grows with gear past the caps and health barely does. No bot stops hitting: none of the models knows the Ward, so what a person who steps away loses is still not measured.

| Same three heroes, own Key, 24 seeds each | Wins |
|---|---|
| Main | 18 of 72 |
| Cap 35% of health a Ward | 29 of 72 |
| Cap 25% | 34 of 72 |
| **Cap 20% (built)** | **34 of 72** |
| Cap 15% | 38 of 72 |
| Ward sends nothing back | 49 of 72 |

On 24 more seeds each the built cap wins 41 of 72 (main 27), so 75 of 144 together, 52%, against 45. Two of the heroes win 63% and 71%. The third (+68, 11 of 48) mostly falls to the Dowager herself, and even with no Ward at all it won 11 of 24. Below 20% there was little left to win and the Ward would hardly matter. The same heroes win 75-100% at the Kiln, Glarewell and Coldmarrow.

Other classes, hero-t13 files at Key +5, 16 runs each: Slagbinder 6 -> 12 (one shot could return 64% of its health), Cutwick 7 -> 8, Lumen 11 -> 11, Bulwark 0 -> 0 (that file is too weak for this Key either way).

**Twenty hours again**, as section 35 but with #1621 to #1627 in as well, so not all of the change is the cap. Seeds 7, 8 and 1007 (far from the others: seeds 7 and 8 share most dungeons):

| | Bar | Seed 7 | Seed 8 | Seed 1007 |
|---|---|---|---|---|
| Foundry Keys won after hour 10 | 55% | 9 of 11 | 28 of 46 | 9 of 13 |
| Key wins, hours 14-20 | 55-75% | **79 of 94, 84%** | 67 of 94, 71% | **72 of 95, 76%** |
| Three delves with nothing visibly better | 0 | **2** | **2** | 0 |
| A first in every hour | hours 1-10 | every hour to 20 | none in hour 16 | every hour to 20 |
| Top Key won | | +90 | +82 | +96 |

- **Foundry Keys: 46 of 70, 66% (was 12 of 40): met.** The Ward is named in 6 of the 24 losses (was 17 of 28). On seed 8 the Foundry was the top Key for part of the run, which it never was before.
- **Key wins in hours 14-20: not met, now too easy.** 218 of 283, 77%, over the 75% ceiling (section 35: 65%). No Key number was changed here: step 5zzzz is changing rooms and bosses at Keys, so the Key foes should be set once after it (row 12e).
- **Row 12c:** four stretches, at hours 5 (two), 12 and 13, and none after hour 13. The two late ones hold three lost Keys between them.

These runs were on main 8fb88ff plus the cap. #1630 (Aunt Ebb at tiers 11-14) and later merges are not in them.

Checks: tests/mirror-plant.test.ts ("Mirror Ward cap"); the fight gate passes for the Foundry, Ashvents and Hammerdeep, no baseline change. Files: project files horders/design/batch17-step12a/ (`ward.ts`, copy to tools/pt/, with `MCAP=99` for no cap; logs, reports and hour-20 heroes).

## 38. The other four places on the climb (batch 17 step 12d, 23 Dec 2026)

Section 36's fault, in the Kiln, Foundry, Glarewell and Coldmarrow: at tiers 11-14 their bosses were fitted to hero-t10 and hero-t13 (up to level 19), and a player climbing is level 7-12 there. Same call as section 36 (open to Steve's veto): a hero should win about 60-85% at its own top tier.

**The change (a lone hero, tiers 11-14 only).**
- Boss health re-fitted per class and tier (`SOLO_TIER_SHARE`) to the climb files. Most came down; a few Foundry, Glarewell and Coldmarrow bosses that fell in about 50-60 s went up.
- Softer hits (`HARDER.early`): Kiln Emberwright x0.6, Bulwark and Lumen x0.85, Slagbinder x0.9; Glarewell Emberwright x0.85; Coldmarrow Emberwright and Slagbinder x0.85, Lumen x0.75. The Foundry needed none.
- The tier sweep plays climb-t11 to climb-t14 at these tiers in all five solo places. The gate's own rows in these four places are at other tiers, so its baseline is unchanged.
- Parties, Keys and tiers 1-10 are unchanged.

**The climb files** (average bot; median boss fight in wins, seconds, main → now; main on seeds 1-12, now on seeds 1-24, all of which were used to trim numbers):

| Place, tier | Emberwright | Cutwick | Bulwark | Lumen | Slagbinder | Wins of 60, main | Wins of 120, now |
|---|---|---|---|---|---|---|---|
| Kiln 11 | 66 → 66 | 74 → 68 | 89 → 77 | 78 → 78 | 95 → 66 | 48 | 115 |
| Kiln 12 | 74 → 73 | 77 → 77 | 83 → 81 | 79 → 65 | 69 → 68 | 50 | 107 |
| Kiln 13 | 69 → 64 | 90 → 64 | 116 → 73 | 93 → 71 | 119 → 75 | 35 | 108 |
| Kiln 14 | 103 → 75 | 82 → 82 | 126 → 67 | 102 → 65 | 116 → 74 | 33 | 108 |
| Foundry 11 | 70 → 74 | 73 → 76 | 95 → 82 | 68 → 68 | 58 → 76 | 58 | 115 |
| Foundry 12 | 60 → 78 | 59 → 78 | 81 → 82 | 51 → 80 | 84 → 80 | 56 | 108 |
| Foundry 13 | 93 → 73 | 80 → 88 | 116 → 77 | 80 → 83 | 101 → 76 | 53 | 107 |
| Foundry 14 | 83 → 61 | 102 → 83 | 96 → 76 | 66 → 75 | 102 → 78 | 55 | 111 |
| Glarewell 11 | 110 → 79 | 63 → 65 | 92 → 80 | 65 → 71 | 94 → 70 | 53 | 112 |
| Glarewell 12 | 99 → 68 | 63 → 71 | 86 → 74 | 61 → 77 | 80 → 73 | 51 | 107 |
| Glarewell 13 | 117 → 62 | 76 → 79 | 90 → 74 | 88 → 76 | 153 → 69 | 49 | 110 |
| Glarewell 14 | 123 → 65 | 80 → 71 | 100 → 80 | 82 → 83 | 142 → 75 | 50 | 108 |
| Coldmarrow 11 | 87 → 62 | 63 → 70 | 95 → 69 | 48 → 68 | 70 → 72 | 53 | 108 |
| Coldmarrow 12 | 78 → 67 | 70 → 66 | 85 → 84 | 59 → 67 | 62 → 73 | 52 | 109 |
| Coldmarrow 13 | 106 → 74 | 101 → 80 | 101 → 75 | 96 → 81 | 94 → 84 | 52 | 111 |
| Coldmarrow 14 | 86 → 70 | 92 → 83 | 82 → 80 | 72 → 70 | 95 → 88 | 46 | 105 |

Boss fights inside 60-90 s: 42 of 80 → 80 of 80. Wins 794 of 960 (82%) → 1,749 of 1,920 (91%). No class is under the 60% floor (lowest: Emberwright at Kiln 13, 17 of 24); on main ten class-and-tier cells were, eight at the Kiln and two at Glarewell. These files play without the hub's Heat and Grit, so the next table is the fairer one.

**Played saves**, as the hub starts them (Heat, Grit, first clear). 22 Emberwright saves from section 36's runs and its 16 second characters, each at its own top tier in all four places, 2 dungeons each, on seeds the numbers were not fitted on (looked at once before the last trim):

| | Main | Now |
|---|---|---|
| Emberwright, Kiln | 21 of 44 | 34 of 44 |
| Emberwright, Foundry | 37 of 44 | 37 of 44 |
| Emberwright, Glarewell | 23 of 44 | 32 of 44 |
| Emberwright, Coldmarrow | 25 of 44 | 33 of 44 |
| Other four classes, all places | 100 of 128 | 107 of 128 |
| **All** | **206 of 304, 68%** | **243 of 304, 80%** |

Boss fights run a little longer there: most cells' medians are 70-95 s, with a few of 4-11 wins at 52-56 s and 107-108 s.

**Tier 15 has the same fault, and stays as it is.** A climb hero (level 10-12) at tier 15 in the five solo places wins 226 of 300 (75%), and 12 of 25 boss fights are outside 60-90 s. Aunt Ebb is the worst, 107-131 s for three classes. But a hero passes tiers 11-14 once and plays 15 for good, up to gear score 100, so bosses sized for the first visit would fall in seconds later. Fitting tier 15 needs a rule that follows the hero, not a new number.

**Not fixed, not measured.**
- Emberwright at Coldmarrow 14 still wins 7 of 12 on the played saves (main 4), five losses to the Banked Queen.
- What is left is mostly rooms: the Bulwark and Cutwick lose 2-6 of 24 in many cells before the boss.
- A casual player, and a fresh two-hour run.

Checks: the gate passes for the five solo places and the Hammerdeep; tiers 11-14 of the sweep on seeds 1-6 are inside its 50-100 s band in all five. Files: project files horders/design/batch17-step12d/.

## 39. Step 5zzzzl (23 Dec 2026): something to decide on a won Key, options for Steve

Both of the 5zzzzg panel's veterans put Keep at 6 because a won Key is applied for them. Steve's 22 Dec pick, "Effects to collect" (sections 23 and 29), gave today's prize: every won own Key lifts one worn piece 1 iLvl, and 1 in 5 also adds or raises one of four named effects, at random. **Steve picked option 1 (23 Dec 15:30Z); it is built, see the end of this section.**

**What one item level is worth** on the panel's save (`hero-key-3fx.json`, worn iLvl 53-54): 0.30% to 0.52% damage by slot, and 0 to 3 health. So a choice between two pieces decides very little.

**What each option does to power.** Each save after 20 own-Key wins under each rule (`climb.ts`, 4 climbs, Key held still, no Forge spending), then the Kiln at one fixed Key with the average bot, 12 seeds a climb. 48 runs are about +-14 points, so only the bold number is clearly different.

| Rule | Hour-10 save, Key +34 | Panel's save, Key +40 |
|---|---|---|
| No new wins | not run | 23/48 |
| Today | 19/48 | 31/48 |
| Same prizes, the player picks which effect | 20/48 | 31/48 |
| Gear or effect: always gear | 18/48 | 29/48 |
| Gear or effect: always the effect | **3/48** | 23/48 |

**The options on the card**

1. **Steer the effects (recommended).** The piece still goes up by itself. Every own-Key win also offers two of the effects; the one picked gets 1 of the 5 wins it needs for its next rank. Same pace as today's 1 in 5, no added power seen. It changes the 22 Dec pick in one way: the lucky find becomes a sure one you steer.
2. **Pick 1 of 2.** The veteran's own wish: two worn pieces to choose from, and on 1 win in 5 two effects. Keeps the lucky find; the piece is no longer chosen for you. No added power seen. Four picks in five are between two gains of under 1% damage.
3. **Gear or effect.** Each win is the piece or a step toward an effect, not both. The biggest choice, and never more power than today, but always taking the effect is a trap on the hour-10 save, so it would need its own balancing.
4. **Keep it as it is.**

**None adds power late on**, so row 12e's retune does not depend on the pick. Effects are the same four with three ranks. The 20-hour bots held them all by about hour 10 (section 29), and options 1 and 3 stop offering an effect then; making them last longer means new effects, which would add power.

**Not measured:** a casual player, other classes or places, a 20-hour run, or whether any option lifts a tester's Keep. For option 1 the test finished every rank on time and chose damage first; two half-filled effects would be slower.

**If option 1 is picked:** leaving without picking should take the marked card, so the screen never traps anyone. In the mock at 320x568 its cards push the last row 13 px off the screen, so the chest art has to shrink there. A lower picked Key should fill a step less often, as its prizes do now (`keyPieceShare`).

Files: project files horders/design/batch16-step5zzzzl/ (`key-prize-options.png`, `mock-320.png`, `mock.cjs`, `climb.ts`).

### Built (23 Dec 2026)

- **Every won own Key past the caps offers two effects** (`offerKeyFx`, sim/keyfx.ts), drawn from those that can still go up. The win goes to one of them; 5 wins (`KEYS.fxWins`) add it or raise it a rank. It replaces `fxShare`, the 1 in 5 at random. With one effect left, one card shows.
- **The card nearest its rank is marked and has the win already**, so leaving without a tap, or the app closing, loses nothing. A tap on the other card moves the win there, also when it had just finished a rank, until you leave the screen. Bots take the marked one.
- A lower picked Key offers less often (`keyPieceShare`). Wins under way are kept per class (`fxWork`) and stay when you work on another effect.
- **Words:** cards on the chest screen (name, what it does now and next, five pips), the end screen's short line ("First Score: 4 of 5 to rank 2"), its More line, and the Key sheet ("Every win: pick an effect to work on. 5 wins add it or raise it.", then where each stands).
- **On short and landscape phones** the cards take the room of the piece's kind and flavour line, the other piece that went up and the rest of the chest; those wait under More. On every phone the run's time, kills and damage do too.
- Design calls open to Steve's veto: the marked card, two cards rather than all four, and the words.

Checks: `tools/keyfxcheck.cjs` (eight phone and text sizes: cards on screen and uncut, a tap moves the win and is saved), tests/key-effects-5zzp.test.ts. The pace is the old one (60 wins for all four at rank 3), so Key foes were left alone; no 20-hour run was made after the build.

## 40. Step 5zzzz (23 Dec 2026): a Key's boss lasts longer than its rooms

The 5zzzt veteran took 77 s over Crock's room at Kiln Key +19 and 36 s over the Kiln Mother. The aim is 15-45 s for a room and 60-90 s for a boss.

**Measured first** (`tools/keyfights.ts`, average player, 8 seeds a cell; four Emberwright saves, their own Keys +19 to +77, and Keys +10 to +25). The rooms are fine: 7 to 26 s in the median. The tester's 77 s was that tester's orders. The bosses were the fault, and worse than the panel saw. Outside the Kiln they died in 3 to 26 s; the Kiln Mother in 19 to 32 s, held up only by her kiln stage. At a hero's own Key 2 of 160 runs were lost to a boss.

**Why.** On 18 Dec (#1374) Keys were taken off the tier's boss health curve, because with it the ladder stalled at +2 to +3. That left a Key boss smaller than the plain tier-15 boss of the same place, while Key gear kept growing.

**Built (design calls, open to Steve's veto):**

1. **A Key boss past the tier cap has the plain tier-15 boss's health share again**, and grows from there. It comes in over the first 20 Key levels (`KEYS.bossFull`), so a first Key is no wall. Keys below tier 15 are unchanged: heroes there wear tier gear and those bosses already ran 21 to 66 s.
2. **Her hits are softer** (`KEYS.bossHit` 0.65, on top of the curve's own), so a longer fight costs about the same runs.
3. **A share by class** (`KEYS.bossBy`) for the Emberwright, the Lumen and the Slagbinder.
4. **Par is 60 s longer everywhere**, the time the fight takes. Without it wins ran over par and Keys stood still.
5. **Foes grow 22% health and 11% damage a Key level** (were 21.5% and 10.75%), set together with the Mirror Ward cap (section 37), which made Keys easier.

**Boss seconds at a hero's own Key, before and after** (median of won runs; average player, seeds 1-8):

| Hero | Keys | Kiln | Foundry | Glarewell | Coldmarrow | Wrackline | Wins of 40 |
|---|---|---|---|---|---|---|---|
| Emberwright, 178 delves | +19 to +23 | 22 → 70 | 12 → 50 | 10 → 68 | 10 → 68 | 15 → 66 | 37 → 38 |
| Emberwright, hour 10 | +25 to +29 | 26 → 51 | 11 → 81 | 11 → 78 | 10 → 78 | 21 → 98 | 34 → 29 |
| Emberwright, hour 15 | +46 to +49 | 23 → 76 | 13 → 88 | 9 → 71 | 11 → 77 | 17 → 83 | 30 → 24 |
| Emberwright, hour 20 | +73 to +77 | 30 → 64 | 12 → 49 | 13 → 58 | 10 → 60 | 17 → 75 | 34 → 30 |
| Bulwark | +21 to +24 | 44 → 71 | 37 → 65 | 39 → 62 | 24 → 62 | 38 → 73 | 39 → 39 |
| Cutwick | +29 to +33 | 35 → 68 | 26 → 73 | 30 → 87 | 35 → 64 | 38 → 71 | 25 → 22 |
| Lumen | +33 to +37 | 36 → 71 | 17 → 70 | 14 → 75 | 11 → 78 | 20 → 91 | 28 → 29 |
| Slagbinder | +15 to +19 | 40 → 68 | 53 → 67 | 59 → 63 | 52 → 76 | 49 → 66 | 34 → 37 |

Wins over those cells: 248 of 320 now, 261 before (Emberwright 135 → 121 of 160, the other classes 126 → 127). The Emberwright now loses 20 of 160 to a boss, 2 before. The medians sit between 49 and 98 s, 34 of 40 inside 60-90 s; rooms last 17 to 44 s. The four other classes' heroes are made by `tools/pastcaps.ts` (60 delves past the caps from a level 19 hero), not taken from played runs.

**A slower player** (`WHO=casual`, two saves at Keys +10 and +20, 160 runs): 121 wins before, 124 after. A Key well under your own is still quick: on the hour-15 save the boss at +10 lasts 7 to 22 s.

**Twenty hours** (`tools/firsthour.cjs`, average bot, Emberwright, seeds 7 / 8 / 1007, at the shipped numbers with the Mirror Ward cap in): Key wins in hours 14-20 are 43 of 62, 50 of 65 and 46 of 72, 70% together (band 55-75%; seed 8 alone is 77%). Main read 77% together with the cap in (section 37). Foundry Keys in those hours: 14 of 21. Top Key +62 / +55 / +56, one dry stretch on seeds 7 and 8, none on 1007. Tried on the way: the full share by Key +10 at the old par, stopped at hour 8 with Keys 6 to 14 levels behind; and 20.5% a level before the cap, 69% / 77% / 75% on seeds 7, 8, 10. Bosses at tiers 11-14 (section 38) and the Kiln Mother's open bellows (#1637) landed later and are not in these runs.

**Found on the way:** `tools/firsthour.cjs` had stopped counting Forge upgrades since #1615 changed the item sheet's words, so it reported dry stretches that were not there (fixed on main by section 35's run).

**Not covered:** Keys below tier 15 at +6 and up are hard for heroes in tier-10 gear (0 to 4 wins of 8, before and after). The 20-hour runs play only the Emberwright.

## 41. A first visit to tier 15 (batch 17 step 12f, 23 Dec 2026)

**The call (design, Steve may veto).** The last tier's boss eases for a hero who has not won there yet. The first visit is the last step of the climb, so it keeps the climb's aim (section 36: win about 60-85%, a boss fight of 60-90 s). Two or three tries would be fine if they were short, but the fights that went wrong were long ones: on played saves the boss ran 100-200 s in many of them.

**The rule** (`FIRST_TOP`, sim/world.ts). At tier 15 in a solo place, while that place still pays its first win (`firstClear`), a lone hero up to level 12:
- meets a boss with a share of her health, by place and class (0.6 to 0.95; eight of the 25 stay at 1);
- takes tier 14's softer hits (`HARDER.early`).

It ends with the first win there, or at level 13. The level is there because a place can wait: a level 19 hero visiting an old place for the first time at tier 15 needs no help. In the seed 7 run (section 40) all five places were won between level 10 and 13. Keys, parties, the Quick Delve, Boss Rush and every later delve at tier 15 are unchanged: the sweep's 25 tier 15 cells read the same as main, number for number (seeds 1-2).

**The hero.** `climb-t15` (tools/heroes/matrix), a hero who has just opened tier 15: the Emberwright is seed 8's save go-33 (level 11, gear score 19), the others are section 36's second characters (level 10-12, gear score 21-23). `FIRST=1 SWEEP=1 npx tsx tools/matrix.ts` plays the visit.

Average bot, median boss fight in wins, seconds, main → now. Main is seeds 1-12, now is seeds 1-18 (1-24 for the two cells marked *, trimmed last):

| Place | Emberwright | Cutwick | Bulwark | Lumen | Slagbinder |
|---|---|---|---|---|---|
| Kiln | 81 → 67 | 92 → 70 | 82 → 89 | 92 → 71 | 90 → 69 |
| Foundry | 75 → 55* | 122 → 85 | 79 → 85 | 65 → 63 | 74 → 74 |
| Glarewell | 94 → 65 | 120 → 74 | 90 → 78 | 72 → 72 | 98 → 63 |
| Coldmarrow | 79 → 83* | 121 → 73 | 79 → 75 | 80 → 81 | 82 → 78 |
| Wrackline | 131 → 76 | 117 → 74 | 107 → 67 | 79 → 76 | 82 → 85 |

Inside 60-90 s: 13 of 25 → 24 of 25 (two of main's read 90.1 s). Wins 228 of 300 (76%) → 395 of 462 (85%). The one outside, the Foundry Emberwright, has no share and no softer hits: its boss is main's, and the change is the seeds (on played saves the fight runs 65-76 s).

**Played saves**, as the hub starts them (Heat, Grit, first clear), on seeds the numbers were not fitted on. Four Emberwright saves of level 11-12 and the four second characters, 2 dungeons in each place not yet won:

| | Main | Now |
|---|---|---|
| Wins | 45 of 78, 58% | 59 of 78, 76% |
| Won boss fights over 90 s | 27 of 45 | 19 of 59 |

A level 13 save plays exactly as before (6 of 6).

**Not fixed, not measured.**
- The Emberwright at Coldmarrow still wins only 4 of 8 on those saves (main 3), three losses to the Banked Queen.
- Most of what is left is lost in the rooms.
- A hero who wins a place at level 10-12 and goes straight back to the same place at plain tier 15 meets the full boss again. By then Keys are open and each other place still has its own first win.
- A casual player, and a fresh two-hour run.

Checks: the gate passes for the five solo places, baseline unchanged. Files: project files horders/design/batch17-step12f/.

## 42. A lost Key past hour 13 (batch 17 step 12c, 23 Dec 2026)

**The call (design, Steve may veto): nothing changes, and one stretch now and then after hour 13 is allowed.** Counted on main f59facc, which has the longer Key bosses (section 40) and the effects a won Key lets you steer (section 39). Average bot, Emberwright, 20 hours each:

| | Bar | Seed 7 | Seed 8 | Seed 1007 |
|---|---|---|---|---|
| Three delves with nothing visibly better, after hour 13 | 0 | **0** | **0** | 1 (hour 18.6) |
| The same, before hour 13 | 0 | 0 | **3** (hours 4.7 to 5.3) | 1 (hour 12.3) |
| Key wins, hours 14-20 | 55-75% | 47 of 68, 69% | 46 of 62, 74% | 51 of 73, 70% |
| A first in every hour | hours 1-10 | none in hour 16 | **none in hour 9** | **none in hour 10** |
| Top Key won | | +57 | +66 | +57 |

Key wins are 144 of 203 together, 71%. The row's bar (none late on seeds 7 and 8, Key wins in the band) is met. Section 40's runs, one build earlier, had one late stretch on seed 7 and one on seed 8, so this is few, not never: 3 in six runs.

**Why one is allowed.**
- **A lost Key is not empty.** All 62 lost Keys after hour 13 said how near the next Forge raise is or that it is ready ("Amulet iLvl 90: 769 of 1100 embers"), and 42 of the 62 had something better by the time the next delve began. The stretch at hour 18.6 ended 19 embers short of a raise, and the next delve gave one.
- **Paying more for a loss is the wrong fix.** A lost Key pays half a win's Key embers however soon you fall: falls at 0:17 and 0:27 in section 40's seed 7 run paid 213 embers each, a 40 s plain win 250 to 300. At a full share, running in to die would be the fastest pay in the game.

**Watch:** on a short phone the Forge line is the kind that gives way when a loss has more to say (`KEEP_LINES`, client/lossflow.ts). Not looked at on a screen here.

**Found: the Forge is shut between the first tier 15 win and level 20 (row 12g).** That is what seed 8's three stretches are, not lost Keys. Its hero won tier 15 at 1.5 hours and reached level 20 at 5.3. All six worn pieces sat at the Forge cap and Refire waits for level 20 (`refireOpen`), so embers piled up with nothing to buy: 1,663 held at the end, seed 1007's hero held up to 772, seed 7's 248. Of the delves in that window 28 of 79 showed nothing better on seed 8, 15 of 77 on 1007, 10 of 60 on 7. Section 37's seed 8 has its two hour-5 stretches at the same point.

**Found: an hour without a first inside the first ten (row 12h)**, on two seeds of three. After hour 8 the firsts are almost only a new best Key or Boss Rush time, so an hour of holding a Key level has none.

**Not measured:** other classes, a casual player, and #1657 (fewer words on the loss screen), which merged after the build; the Forge line is still chosen there.

Files: project files horders/design/batch17-step12c/ (logs, reports, hour-20 heroes, four saves from the shut window; `ledger.py` lists every stretch with its embers).

## 43. Refire from the first tier 15 win (batch 17 step 12g, 23 Dec 2026)

**The call (design, Steve may veto): Refire opens with the first tier 15 win, at any level.** It waited for level 20 as well, 3 to 4 hours later, while every worn piece sat at the Forge cap. Nothing else moves with it. These still wait for level 20 (`pastCaps`, sim/forge.ts):

- **The sure Key piece and the Key effects.** Levels, new Treasures and Blueprints still come in those hours, so they keep something for later.
- **A plain win's Forge pay.** Embers were what there was too much of.

Prices are unchanged (`REFIRE.step`). A level lifts the Forge cap by one, so each level makes the next Refire cheaper again: about 115 embers for a Mythic just over the cap at level 12, about what a delve there pays. The win screen's Forge line and the Forge plate's "Refire ready" now show from the same win.

Same three runs as section 42, before and after (average bot, Emberwright, 20 hours, before = main f59facc):

| | Bar | Seed 7 | Seed 8 | Seed 1007 |
|---|---|---|---|---|
| Three delves with nothing better, hours 2-6 | 0 | 0 -> **0** | 3 -> **0** | 0 -> **0** |
| Most embers held, hours 1.4-5.5 | | 248 -> 136 | 1,663 -> 119 | 772 -> 208 |
| Delves with nothing better, same hours | | 12 of 88 -> 3 of 84 | 28 of 82 -> 7 of 86 | 18 of 91 -> 8 of 92 |
| Key wins, hours 14-20 | 55-75% together | 69% -> 60 of 79, 76% | 74% -> 50 of 68, 74% | 70% -> 63 of 85, 74% |
| A first in every hour to 10 | all | yes -> yes | none in hour 9 -> **yes** | none in hour 10 -> **yes** |
| Three delves with nothing better, after hour 6 | few | 0 -> 0 | 0 -> **3** (hours 13.6, 14.1, 19.4) | 2 -> 0 |
| Top Key won | | +57 -> +84 | +66 -> +59 | +57 -> +91 |

**Met:** the row's bar, and row 12h's (a first in every hour to 10) on the same runs.

**Watch:**
- **Late Keys are at the top of the band:** 173 of 232 together, 74.6% (was 71%, 144 of 203). That is within the spread between runs, but the next thing that adds power past the caps needs Key foes re-checked.
- **Two of the three heroes climbed further.** Not shown to be this change: seed 8 climbed less, older runs of the same length ended anywhere from +49 to +99, and at level 20 a hero who had saved the embers could spend them all at once.
- **Seed 8 has three late stretches**, more than section 42's "now and then". Its Refires cost about 700 embers while a plain win pays about 240 and a lost Key about 190. Row 12i.

**Not measured:** other classes, a casual player.

Files: project files horders/design/batch17-step12g/ (logs, reports, hour-20 heroes; `window.py` compares the two sets of runs).

## 44. Late stretches on a slow climber (batch 17 step 12i, 23 Dec 2026)

**The call (design, Steve may veto): inside section 42's call, so no game number changes.** Counted from the saved logs of sections 42 and 43; no new runs were played.

**One of seed 8's three was a counting error.** Delve 297 won a Key and its end screen said "Your Dowager's Shawl: iLvl 68 to 69", a worn piece raised. `tools/firsthour.cjs` only counted a new piece put on, a new Treasure rank, an effect or a Forge raise. It counts a raised worn Treasure from now on. Recounted, stretches after hour 13:

| | Seed 7 | Seed 8 | Seed 1007 |
|---|---|---|---|
| Section 42's runs | 0 | 0 | 1 |
| Section 43's runs | 0 | 3 -> **2** (hours 13.6 and 19.4) | 0 |

**Why two on one run is allowed.**
- **The rate is the one already allowed.** Section 43 changed nothing for a hero past level 20, so the six runs play by the same late rules: 3 stretches in six runs. Section 42 allowed one now and then on 3 in six (its own three runs and section 40's).
- **Both were near misses.** They ended 81 and 76 embers short of a raise, the screens on the way said how near it was ("Weapon iLvl 67: 537 of 618 embers"), and the next delve gave one. One of the two counts a Boss Rush, which pays 12 embers and is played for its time.
- **A fix costs more than it mends.** Cheaper Refires or more embers are more power, and late Key wins are at 74.6% of a 55-75% band.

**Not met by the letter:** the row asked for at most one stretch on each seed, and seed 8 has two. Three runs a set are too few to tell 0 from 2.

**Look again if** a later 20-hour set has more than one late stretch a run on average, or any late stretch of four delves or more.

**Not measured:** other classes, a casual player. Stretch counts in the sections before this one used the old count, so a few may be one too high. The recounts of sections 35, 37 and 42 came out the same.

## 45. Step 5zzzzx (24 Dec 2026): a Key prize that changes a skill, options for Steve

Both of the 5zzzzt panel's veterans understood the choice section 39 built and called it small ("13% to 16%"); their pull to go again was 6 and 5 of 10. Both asked for effects that change how a button plays, as Wanderer's Wake does. **Steve picked option 1 (24 Dec 07:27Z); it is built, see the end of this section.**

**What the game already has.** Each class has two Treasure powers that change a skill, and the panel's save already wears both of the Emberwright's, so handing those out would give that hero nothing new. Each class also has two Fusions ([fusions.md](fusions.md)). A Fusion's own effect always changes a pressed skill, and today it only turns up inside a run.

**What each prize does to wins.** Kiln, average bot, one save a class, one fixed Key each, 36 seeds a cell. "Effect" is the Fusion's own effect alone from the start; "whole" is the effect with both its Sparks.

| Save, Key | As it is | Effect 1 | Effect 2 | Whole 1 | Whole 2 |
|---|---|---|---|---|---|
| Emberwright +30 (Brush Fire, Poker Step) | 14 | 13 | 12 | 8 | 31 |
| Cutwick +33 (Red Spill, Shear Spin) | 28 | 27 | 29 | 27 | 31 |
| Bulwark +24 (Rim Rush, Spike Bloom) | 35 | 34 | 35 | 36 | 34 |
| Lumen +37 (Noon Flash, Lamp Walk) | 32 | 32 | 32 | 32 | 31 |
| Slagbinder +19 (Crack Line, Hot Coat) | 28 | 33 | 32 | 36 | 36 |

36 seeds is about +-16 points at even odds, so no effect alone is clearly stronger than today. The whole Fusions are uneven: Poker Step more than doubles the Emberwright's wins, and Lamp Walk makes the Lumen's median runs about 5 minutes (about 3.5 today).

**The options on the card**

1. **Change how a skill plays (recommended).** 5 wins teach one of the class's two Fusion effects for good. You wear one at a time and swap in town. Today's four effects are offered after them. The effects exist; the prize, the place to wear one and the words are new. It is 10 wins of content a class.
2. **Write new tricks with a trade-off.** About six a class, each giving something up. It lasts far longer, and each one needs its own names, checks and balance.
3. **Start each Key with a full Fusion.** The biggest jump, but it settles the delve's one play-changing Spark at the door, and Key foes need setting again.
4. **Keep today's prize.**

**If option 1 is picked:**
- Settle what the draft shows when the worn effect's Fusion comes up; its card would add nothing.
- Brush Fire's burn and Spike Bloom's extra damage grow with a Spark's rank, so alone they do less. Check that each still reads as a change on screen.
- The Slagbinder rose 4 and 5 wins of 36, the most of any class. Look there first.
- Key wins sit at 74.6% of a 55-75% band (section 43), so run the 20-hour check after it.

**Not measured:** a person playing any of these, other places, a casual player, long runs, or whether any option lifts a tester's Keep. The Bulwark and Lumen Keys were nearly always won, so they would not show a gain.

Files: project files horders/design/batch16-step5zzzzx/ (`twist.ts`: copy into tools/ to run; `out-*.txt`).

### Built (24 Dec 2026)

- **A won own Key past the caps teaches the class's two skill tricks first** (`offerKeyFx`, sim/keyfx.ts; words and rules in sim/content/tricks.ts). 5 wins (`KEYS.fxWins`) teach one. With one learned, its card gives way to an effect; with both, two effects as before. The marked card, the tap that moves the win and the rarer offer on a lower Key all work as in section 39.
- **You wear one at a time.** The first one learned is worn at once. The Trade Hall shows a "Skill trick" row under the class's skills once there is one, and a tap swaps. Tricks are kept per class (`hero.tricks`).
- **It plays in every run**, not only Keys, and in co-op each hero brings their own. In the sim it is that Fusion at rank 1 (`World.rank`) without counting as a Spark, so nothing about drafts or Maxed Sparks changes.
- **The worn trick's Fusion card stays out of the draft**, as it would add nothing; an ordinary Spark takes its place. The class's other Fusion still comes up.
- **A trick needs its skill.** With that skill swapped for an ability option the trick does nothing, the row says "Needs Blink", and its Fusion is drafted as usual.
- **Only the picked card counts this win now** (effects too). 5zzzzt's veteran read "1 of 5 wins" on both as already held. *Changed by step 5zzzzza, below.*
- Design calls open to Steve's veto: the name "skill trick", tricks playing outside Keys, an effect on the second card once one trick is learned, and the words.

**Keys stay about as hard.** Each save after 10 more won Keys under the old rule and the new one, same places and Keys as the table above, 36 seeds (`after10.ts`):

| Save | Old rule | Wearing trick 1 | Wearing trick 2 |
|---|---|---|---|
| Emberwright | 15 | 18 (Brush Fire) | 12 (Poker Step) |
| Cutwick | 28 | 25 (Red Spill) | 30 (Shear Spin) |
| Bulwark | 34 | 35 (Rim Rush) | 35 (Spike Bloom) |
| Lumen | 29 | 30 (Noon Flash) | 30 (Lamp Walk) |
| Slagbinder | 29 | 35 (Crack Line) | 32 (Hot Coat) |
| All (of 180) | 135 | 143 | 139 |

So Key foes were left alone. The Slagbinder gained the most again.

**Run later the same day (section 46):** late Keys were 91% won, because of the Emberwright's Coldmarrow Keys, not the tricks. What this said before: the ten wins the tricks take delay the effects, and late Key wins were at 74.6% of a 55-75% band, so run it (seeds 7, 8 and 1007) before any more power goes in. No person has played a trick outside its Fusion.

### Seen in a fight (batch 16 step 5zzzzz, 24 Dec 2026)

Two veterans wore Brush Fire in a Key and neither noticed it (panel 5zzzzy). Two causes, neither of them the player's:

- **The 3D view never drew it.** Brush Fire, Red Spill and Spike Bloom showed only as the common burst, which lives on the 2D effects layer the 3D view doesn't carry, so they drew nothing at all. The others leaned on marks the plain skill or a Spark shares.
- **Shear Spin did nothing as a trick.** The spin was read off Whirling Dusk, a Spark a trick doesn't bring: 23 dashes, no spin, the same swings as without it. The swing after Rending Dash now spins by itself, once a dash, as the card says (`Player.spinNext`). Its numbers are the spin's own. The table above measured it as nothing, so its 30 of 36 is the Cutwick without a trick.

Every Fusion, worn as a trick or drafted, now sends a `trick` event on its skill's own beat, and has a look (`TRICK_LOOKS`, client/hd2d/smears.ts) and a short sound (`TRICK_SOUND`, client/audio/cues.ts) of its own. No words, no new numbers, and no draw of their own: they are drawn with the blows' light.

| Trick | What you see |
|---|---|
| Brush Fire | flames run out over the ground through the wave; a foe already burning goes up in its own ring of fire |
| Poker Step | an iron poker, white hot at the head, thrust down the path of the Blink |
| Red Spill | rose drops thrown out of the target in all directions |
| Shear Spin | the blade's light goes all the way round |
| Rim Rush | a ring closes on you as Charge lands; the smash rings out in two bright rims |
| Spike Bloom | a star of iron spikes |
| Noon Flash | a broad beam of sun |
| Lamp Walk | light carried from the old spot, and a ring closing on you |
| Crack Line | a jagged split runs out along the shot |
| Hot Coat | slag flares off the plates and a molten bolt leaves the cannon |

None is a foe's red. The look was judged by eye, trick against plain skill at the same tick, by the thread that built it; no tester has seen it yet.

Checks: tests/trick-look-5zzzzz.test.ts, `tools/tricklook5zzzzz.cjs` (a sheet a trick, draws, and that the old build fails), tests/skill-tricks-5zzzzx.test.ts, `tools/keyfxcheck.cjs` (chest, end screen and Key sheet at eight sizes), `tools/tricks5zzzzx.cjs` (Trade Hall for all five classes, then a run).

### Not learned until you leave it there (batch 16 step 5zzzzza, 24 Dec 2026)

Both 5zzzzy veterans met a card already ticked, all pips lit, saying "Learned". One took the trick as banked, tapped the other card as a second prize and went home without it.

- **Both cards say what this win would make of them**, in the same words: "Would be learned", "Would be rank 2", "Would be 3 of 5". The pip this win would fill is a gold outline on both.
- **The tick and the filled pip come with a tap**, on whichever card is tapped, the marked one included. "Learned" is said only on the end screen, once the chest is left.
- **The heading is "Put this win on one"** for tricks and effects alike, in place of three headings.
- The rule is as it was: the win waits on the gold-edged card, so leaving without a tap loses nothing. A lone last card has nowhere else to go, so it is ticked and says "Learned" at once.
- Design calls open to Steve's veto: the words, and keeping the gold edge on the waiting card before a tap.

Not checked: fresh testers, and the lone card in a browser. Check: `tools/keyfxcheck.cjs` (ten set-ups, two with both tricks at 4 of 5).

## 46. The 20-hour Key check after the skill tricks (24 Dec 2026)

**The call (design, Steve may veto): Key foes at the Coldmarrow grow 1.3 times as fast in health and 2 times as fast in damage for a solo Emberwright (`KEYS.growBy`).** Nothing else moves: other classes, other places, parties and every delve without a Key are as they were. The Key sheet shows the place's own numbers.

Average bot, Emberwright, seeds 7 / 8 / 1007, main 1a14a91 (with #1689's tricks):

| Key wins, hours 14-20 | Seed 7 | Seed 8 | Seed 1007 | Together (band 55-75%) |
|---|---|---|---|---|
| Section 43, before the tricks | 60 of 79, 76% | 50 of 68, 74% | 63 of 85, 74% | 74.6% |
| With the tricks | 56 of 66, 85% | 75 of 81, 93% | 81 of 85, 95% | **91.4%** (212 of 232) |
| With the tricks and this change | 53 of 73, 73% | 58 of 82, 71% | 62 of 87, 71% | **71.5%** (173 of 242) |
| Top Key, row by row | +84, +65, +65 | +59, +99, +90 | +91, +99, +94 | |

**Where the wins were.** Same hours, by place:

| | Coldmarrow | Foundry | Glarewell | Kiln | Wrackline |
|---|---|---|---|---|---|
| Section 43 | 50 of 54 | 18 of 22 | 16 of 28 | 13 of 18 | 76 of 110 |
| With the tricks | **129 of 129** | 19 of 20 | 13 of 19 | 16 of 22 | 35 of 42 |
| With this change | 17 of 24 | 59 of 74 | 15 of 24 | 13 of 20 | 69 of 100 |

- **Coldmarrow was already soft.** The player pushes the place where its Key is highest, so a place that never loses becomes the ladder. Before the tricks one of three runs settled there; this time two did, reached +99 and stayed. Whether a run settles there is partly luck, so section 43's 74.6% was partly luck too.
- **Why it was soft: only for the Emberwright, a likely cause.** `HARDER.byClass` gives that class 0.6 of the hits at the Coldmarrow, made for tiers 4-6 in light gear, and it still counts in Keys. The other four classes won 14 of 32 there at +40, about as in the other places (52 of 128). The bot's Coldmarrow footwork is not it: with it off, 45 of 48.
- **Not the tricks, as far as a fixed Key shows.** One hour-14 hero at +90 won 45 of 64 with Brush Fire and 45 of 64 without, 37 of 64 with Poker Step. Brush Fire did make bosses about a quarter shorter.

**Fitting** (`tools/keyfights.ts GROW=`, three hour-14 heroes at hard Keys, +60 to +99): health alone at 1.4 left 43 of 48 won. At 1.2 health, damage x1.5 / x2 / x2.6 gave 40 / 35 / 26 of 48; the other places on those heroes gave 65 of 96, 68%. At their own Keys in hours 8-11 a row of 1.3 / 2.2 won 85 of 96, where the other places won 88%.

**Watch:**
- **The Foundry is the next softest place**, 59 of 74 (80%). If late Keys go over the band again, look there first.
- **Hours 11-14 are still easy:** 98 of 117, 84%.
- One three-delve dry stretch in the three runs, seed 7 at hour 17.6 (section 42's "now and then").
- **The first Fusion came late in the runs from a fresh save:** 54 minutes on seed 8 and 210 on seed 1007 (target 45). Not looked into.

**How the last row was run.** The heroes of the second row, saved at hour 4, played on from there on the changed build, so hours 0-4 are shared. Main merged #1690-#1697 meanwhile; the same 150 Key runs won 95 before that merge and 97 after.

**Not measured:** long runs with another class, Poker Step worn for a whole run, a person playing. Shear Spin did nothing until #1691, so section 45's Cutwick numbers for it are without the trick.

Files: project files horders/design/key-check-24dec/ (logs, reports, nine saved heroes, probe tables, `firsthour-resume.cjs`).

## 47. Step 5zzzzzg (24 Dec 2026): worn gear never gets worse unasked

The 5zzzzze panel, the third in a row on this: a weapon "goes up: iLvl 54 to 55" with -9.4% attack speed and -33 health, and pieces that put themselves on took 21 and 18 health off both small phones.

**Measured first** (`tools/gearfalls.ts`: careers from a new hero, average bot, Equip best and the Forge between delves; then an hour each from the hour-10, hour-15 and panel veteran's Key saves, two seeds a save). "Worse" is less max health or less damage (power, attack speed and crit together). Hours count 60 s of menus a delve, and this bot climbs faster than most people.

| | Put on mid-run over another piece | Worse | A copy changed a worn Treasure | Worse |
|---|---|---|---|---|
| Hour 1, five classes | 48 | 23 (48%) | 28 | 9 |
| Hour 2, five classes | 7 | 3 | 9 | 4 |
| Key hours, three Emberwright saves | 0 | 0 | 46 | 4 |
| **After the change, all of it** | 32 | **0** | 76 | **0** |

- **The bigger cause was not the one the row named.** 13 of the 17 worse copies were **rarer** ones, which brought their own stats, and even a lower item level, with no check at all. `readsBetter` let the panel's weapon through, and only a few others.
- Earlier steps found these swaps fight as well after as before (section 32), so this is about what a player sees, not strength.

**Built (design call, open to Steve's veto):**

1. **A copy only ever adds to a worn Treasure** (`mergedStats`, `takeCopy`, sim/hero.ts). It keeps its roll, raised to the higher of the two item levels. A rarer copy adds its rarity and the bonus stats that rarity has more of; a strong ring adds its share. The copy's own roll is taken only when it scores higher and lowers nothing. The piece also stays in its slot (a copy could move it over what was worn there).
2. **A run never puts on a piece that costs max health or damage** (`swapCost`, World.pickUp). It goes to the bags. An empty slot is always filled.
3. **The chest asks, with the price:** "Better than your worn helm: iLvl 17 to 20, but -21 health", then Wear it. The same on the "Better than yours" line.
4. A rarer copy at no higher level now has a line: "Your weapon goes up: Epic to Mythic". It said only "broke down for embers" before.

**Strength is flat.** Careers won 134 of 140 delves in the first two hours (135 of 139 before) and end on the same gear score. `pastcaps` (AVG=1 MIX=1, hour-10 save, three seeds of 16) won 32 of 48 Key-and-plain runs before and after. The fast gate passes on the Kiln, Foundry and Glarewell.

**What it costs.** A better roll of a worn Treasure at the same rarity and level is now very rare: 400 made-up copies of the veteran's weapon gave none. It was 18 in 1,500 won Keys before. Those copies pay embers. About half the early finds wait for a tap.

**Turned down:** asking on the chest before each copy (one more choice after most wins, for a change that can simply be a gain); refusing any fall mid-run, move speed included (bonus stats are random, so most finds would be left behind).

**Left as it was:** move speed and pickup range can still fall on a mid-run swap; "and 1 more" on the chest doesn't give the third piece's price; Equip best in the Bags still goes by score (it is a tap, and the item card shows the numbers). `wornHp` and its chest line stay as a guard, but nothing should set it now. Not checked: fresh testers, a real phone, the 20-hour Key check.

Checks: tests/better-roll-5zzzo.test.ts, tests/treasures.test.ts; `npx vite build`, then `PRICE=1 node tools/gearstory5zzzn.cjs <out> <hero.json>` (the price on three phone sizes, two with Large text); `CLS=lumen HOURS=1 CASES=20 npx vite-node tools/gearfalls.ts` (about 30 s an hour of play).

## 48. Late Keys for all five classes (25 Dec 2026)

**The call (design, Steve may veto): a solo Bulwark's Key foes grow 0.6 times as fast in health and 1.5 times as fast in damage, in every place (`KEYS.growBy`).** The other four classes stay as they are.

Every 20-hour check so far played only the Emberwright. This one plays all five, three careers each (seeds 7, 1007, 2007), hours 3.5 to 20, with `tools/keycareer.ts`: the rules, the average bot and the order of play of `tools/firsthour.cjs`, without the browser (about 8 minutes a career). Each starts from the class's `hero-l18` file. Main 46a4cab with #1705 (Fusions on the spot).

| Key wins, hours 14-20 | Seeds 7 / 1007 / 2007 | Together | Wins over par | Top Key played |
|---|---|---|---|---|
| Emberwright (the control) | 83 / 73 / 75% | 149 of 194, 77% | 21 of 149 | +61 to +68 |
| Cutwick | 70 / 59 / 70% | 138 of 210, 66% | 15 of 138 | +50 to +54 |
| Lumen | 66 / 80 / 86% | 161 of 209, 77% | 9 of 161 | +67 to +77 |
| Slagbinder | 75 / 68 / 72% | 143 of 200, 72% | 18 of 143 | +37 to +61 |
| Bulwark, before | 96 / 84 / 94% | **144 of 159, 91%** | **50 of 144** | +43 to +53 |
| Bulwark, 0.6 / 2 (not taken) | 58 to 62% | 147 of 248, 59% | 0 of 147 | +40 to +63 |
| **Bulwark, 0.6 / 1.5 (built)** | 73 / 65 / 66% | **165 of 242, 68%** | 3 of 165 | +58 to +65 |

**How to read it.** The Emberwright reads 77% here and 71.5% in section 46's browser runs, so this tool may read about 5 points easy (those runs were without #1705, so part of the gap may be that). Judge a class against the control as well as the 55-75% band. The Lumen reads the same as the control, so it was left alone; the Cutwick and Slagbinder are inside the band.

**What was wrong with the Bulwark.** Danger did not hold its Keys back, the clock did. A third of its wins ran over par and left the Key where it was, so it won 9 in 10 and still climbed slowest. Late Wrackline Keys took 282 s in the median, and its boss alone 132 to 182 s (the aim is 60-90 s).

**Same heroes, own Keys** (three Bulwark saves from hours 8, 11 and 14, +16 to +37, average player, 6 fresh seeds a cell; range of the three medians):

| Boss seconds | Kiln | Foundry | Glarewell | Coldmarrow | Wrackline | Wins of 90 |
|---|---|---|---|---|---|---|
| Before | 86-104 | 74-106 | 79-98 | 96-147 | 132-182 | 87 |
| After | 58-70 | 59-68 | 52-53 | 50-70 | 54-71 | 87 |

At the same Key it wins as often and faster; the ladder then takes it to Keys that can beat it.

**A slower player** (`WHO=casual`, two of those saves, at their own Keys and at about three quarters of them): 35 of 160 before, 24 of 160 after. Nearly all of the drop is the Glarewell, 19 to 9 of 32. These saves were built by the average player, so their Keys are too high for a casual one either way.

**The Foundry** (section 46's next softest place): 79 of 93 (85%) over the five classes before the change, but few Keys are played there and no class's ladder settled there. Nothing changed.

**Watch:** Bulwark bosses at the Glarewell and early Coldmarrow end a little under 60 s. The Lumen's seeds spread from 66 to 86%.

**Not measured:** the browser's own 20-hour run with these classes, a person playing, parties (unchanged by the rule), Bulwark Keys below tier 15 after the change.

Files: project files horders/design/key-classes-25dec/ (one log a career, saved heroes, `ks.py` for the tables).

## 49. Step 5zzzzzm (25 Dec 2026): one honest answer on a new piece

The 5zzzzzl panel, the fourth in a row on this: "Better than your worn ring: iLvl 5 to 9, but -17 health". It names the cost and never the gain. One tester trusted it and went from 266 to 232 health. For one helm the chest said -6.1% damage and the bag -14.8%.

**Why the earlier fixes didn't settle it.** "Better" is a sum over six stats and an effect (`heroScore`). Sections 24 to 47 made that sum right for the hero, or named what falls. None said what the sum was for, so every honest cost read as a contradiction. The chest's damage counted power, attack speed and crit together; the bag listed each alone under the same word.

**Measured first** (`tools/betterworth.ts`: 20 careers, five classes, two hours each, average bot). Each piece called better over a worn one, alone, as it would be worn. Then the same delves in the gear before and after.

| Of 303 pieces called better | |
|---|---|
| Nothing falls | 202 |
| One of health and damage rises, the other falls | 86 |
| One falls, neither rises (paid in move speed or an effect) | 15 |

| Delves won | Old piece | New piece | Of |
|---|---|---|---|
| 91 of the 101 that cost something, one tier up | 677 | 693 | 728 |
| The worst of them and of the lower-iLvl ones (47 pieces whose damage plus half their health falls), four tiers up | 414 | 424 | 564 |

- So the choice is sound: a third of "better" pieces cost something, and they fight about as well as the old piece, no worse. Both gaps are inside chance. Even the worst ones hold, mostly on move speed.
- But as well is not better. The word was wrong, not the pick.

**Built (design call, open to Steve's veto):**

1. **"Better" only when it takes nothing.** A piece that takes health, damage, move speed (since step 5zzzzzo) or an effect is "A trade": "A trade for your worn ring: +9.7% damage, -17 health". A fall under 1% is said but makes no trade (`TRADE_FROM`; since section 50 any fall it says makes one).
2. **The same numbers everywhere, gains first** (`wearMoves`, `wearWords`, sim/hero.ts): max health, damage (power, attack speed and crit together) and move speed. The chest, the item card, Equip best and the end screens all use them. The chest no longer says "iLvl 17 to 20"; the card does.
3. (Changed in section 50: it leaves trades.) **Equip best says what it does before the tap**: "+20.1% damage, -34 health", in place of "2 upgrades". It still puts trades on: they win as often, and refusing them would leave a hero in old gear.
4. "Better gear to wear" in town lights only for a piece that takes nothing. A trade turned down is not nagged about.

**Left out of the numbers:** pickup range (it scores 0, section 27) and set bonuses, which Equip best has never weighed.

**Turned down:** having Equip best refuse trades, or the worst of them (the second table); asking on each piece (one more choice after most wins).

**Not measured:** Keys (these careers end near tier 15), parties, a person playing.

Checks: tests/honest-gear-5zzzzzm.test.ts; `npx vite build && node tools/honest5zzzzzm.cjs <out>` (chest, card and Equip best agree on three phone sizes); `PRICE=1 node tools/gearstory5zzzn.cjs <out> <hero.json>`.

## 50. Step 5zzzzzs (25 Dec 2026): "best" never costs

The 5zzzzzq panel: section 49's words were read right by everyone who met them, but "Equip best" still put trades on: "+11.0% move speed, -36 health, -2.0% damage". This turns round section 49's point 3.

**Built (design calls, open to Steve's veto):**

1. **Every green button wears only what takes nothing** (`freeUpgrades`, `betterGear`, sim/hero.ts): Equip best, the chest's Wear, the end screen's Equip upgrade, the loss screen's Wear. No health, damage, move speed or effect falls, piece by piece or together. If a slot has a small free gain and a bigger trade, it takes the free one.
2. **Any fall it prints makes a trade**, down to -1 health. The 1% allowance is gone.
3. **One card, one piece.** When a chest holds a Treasure you wouldn't wear and a better piece for the same slot, the better one is shown and the Treasure is named under it. "Wear both" says its total.
4. **A trade is one tap of its own.** With nothing better in the run, the chest shows the trade with a plain dark "Make the trade". In the Bags it is put on from its card; better pieces are listed before trades.
5. The Hero tab's "Damage" is now "Damage per hit": a gear verdict's damage counts attack speed and crit too.

**Does a hero fall behind?** `tools/freecareer.ts`: five classes, two seeds each, four hours, average bot, all spares broken down after each delve. Averages of ten careers:

| What the hero puts on | Delves won | Best Key | Damage | Gear score |
|---|---|---|---|---|
| Old Equip best (trades too) | 59.1 of 63.8 | +14.8 | x13.0 | 41.8 |
| Falls under 1% let through | 55.3 of 60.1 | +11.3 | x10.7 | 38.7 |
| Only the new button | 54.8 of 61.0 | +10.6 | x11.0 | 38.6 |
| The new button, and one trade a delve by hand when nothing is better | 57.2 of 62.2 | +12.8 | x12.2 | 40.4 |

- Section 49 found one trade wins as often as the old piece, and the roadmap row took that to mean nothing is lost by leaving them. **Over four hours that isn't so**: never taking one costs about four Key levels. All reach tier 16, and the share of delves won is 90% against 93%.
- Taking the offered trades wins back about half. That is why the chest offers a trade by itself and doesn't only leave it in the Bags. Ten careers a row, so differences of a Key or two may be chance.
- Bots and sims use `equipBest` in four tools (betterworth, gearfalls, keycareer, pastcaps): their careers now run a little behind older numbers. To compare with an old run, wear `lootUpgrades` instead.

**Picture test.** Six testers, five new screens each: all 30 answers named the right pieces and the right numbers, and all took Equip best. All six turned the lone trade down (-36 health). Two testers on the old screens: both refused Equip best, both were unsure which helm "Wear the helm" meant. Left over: the chest doesn't say how the second helm compares (four of six wondered).

**Not measured:** a person playing, Key wins at a fixed Key, parties.

Checks: tests/best-never-costs-5zzzzzs.test.ts; `npx vite build && node tools/bestcosts5zzzzzs.cjs <out>` (Bags, four chests and the Hero tab on three phone sizes).

## 51. Batch 19 step 6 (25 Dec 2026): drops for a hero who has it all

Both veterans of the 5zzzzzv panel held Keep under 7 for one reason: "drops at iLvl 42, 46 and 46 against my 54s", "dead on arrival". Both asked for the same thing: fewer drops, each a real question against what they wear.

**Measured first** (`DROPS=1 tools/keycareer.ts`: ten careers, five classes, two seeds, average bot, hours 10 to 20, 2,349 delves). A *real look* is a delve with a piece called better or a trade, a new Treasure, or a worn piece that gained a rarity, a roll or more than one item level.

| Before | |
|---|---|
| Item level under the worn piece, median of each career | Key wins 19 to 22, plain wins 41 to 51 |
| Loose pieces that were better or a trade | 54 of 4,410 |
| Delves with a real look | 90 of 2,349 (4%) |
| Longest run of delves without one | 26 to 118 a career |
| Worn piece raised by its one sure level | nearly every Key win, never on a plain win |

**Item level was not the cause.** Put on, a drop takes the slot's Forge levels and stands level with the worn piece (median gap as worn: 0). It loses on rarity, roll and a rank 3 effect. A plain Mythic rolled at the worn level is better or a trade less than once in a hundred in most slots, so lifting drops to the worn level alone changes a number and nothing else.

**Built (design call, open to Steve's veto), past the caps only** (sim/rival.ts):

1. **A won chest holds one piece made to match what you wear** (any chest but a Wooden one, so every own-Key win and about half the plain wins). It comes at the worn level, and it is better or a trade that gives at least 2% damage, 2% health, 2 points of move speed or another effect. A Treasure you hold but don't wear is raised to your level first; else it is a plain Mythic. Rings only from Gilded and Hoard chests. A lower picked Key has it as often as its sure piece.
2. **It may sit up to 3% under the worn piece's score** and still read "A trade" (`RIVAL.near`). The first version asked for a higher score: a hero who took the trades soon wore the best rolls there are, and was back to a real look in 4% of delves.
3. **What is weaker than your gear breaks down on the spot** for its usual embers, and the chest says so. Treasures are always kept.
4. **The chest leads with the trade** when the only other news is a worn piece's one level, which is named under it. No button changes: a trade is still one plain tap, and Equip best never takes one.

| Hours 10 to 20, seed 7, five classes | Before | After, trades left | After, every trade taken |
|---|---|---|---|
| Delves with a real look | 54 of 1,173 (5%) | 780 of 1,197 (65%) | 626 of 1,281 (49%) |
| Longest run without one | 26 to 92 | 4 to 5 | 4 to 10 |
| Key wins, hours 14 to 20 | 252 of 355 (71%) | 250 of 366 (68%) | 268 of 388 (69%) |
| Top Key won | +56 to +68 | +47 to +78 | +54 to +83 |
| Gear score at hour 20 | 89 to 102 | 88 to 107 | 95 to 113 |

**The Slagbinder needed harder Key foes** (`KEYS.growBy`, their hits grow 1.3 times as fast in every place; also open to veto). Its trades are often 5 to 10% damage. Two seeds each, late Key wins: 90 of 121 (74%) before; with trades and no change 105 of 128 (82%); hits x1.15 99 of 125 (79%), and 90 of 131 (69%) taking none; **x1.3 83 of 132 (63%), and 80 of 132 (61%) taking none**. The table above is with x1.3.

**The Lumen sits at the top.** With trades, two seeds: 127 of 162 (78%), against 123 of 165 (75%) before. Left alone, as section 48 left it at 77%: watch it in the next browser run. The other three classes with trades, one seed each: 66 to 72%.

**Turned down:** lifting every drop to the worn level (see above); better drops without a price (gear would outgrow the Keys again, sections 16 to 20); a trade on every plain win (a plain win takes half a minute).

**Not measured:** a person playing, fresh testers, parties at Keys, the browser's 20-hour run. `keycareer.ts` read about 5 points easier than that run in section 48. Pieces already in the Bags stay there, and so does a trade you turned down.

Checks: tests/rival-19s6.test.ts; `npx vite build && node tools/rival19s6.cjs <out>` (the chest before and after on three phone sizes, about 20 s); `DROPS=1 WEAR=trade CLS=lumen SEED=7 HERO=<save> FROM=8 npx vite-node tools/keycareer.ts`. Logs: project files horders/design/batch19-step6/.

## 52. Salvage all keeps the best, not every Epic (25 Dec 2026)

Section 51 left this: old weak Epic and better pieces, and trades turned down, stay in the Bags for good, because Salvage all kept every Epic, Legendary and Mythic and every trade.

**Measured** (the 15 saved heroes of section 48, five classes, three seeds; these bots never break a spare down):

| Spares in the Bags | Hour 8 | Hour 17 |
|---|---|---|
| All | 161 to 233 | 491 to 693 |
| Left after the old Salvage all | 89 to 105 in the five of seed 7 | 278 to 346 in the five of seed 7 |
| Treasures among them (seed 7) | 12 to 13 | 20 to 22 |
| **Left after the new one** | **26 to 34** | **40 to 50** |

In the ten seed 7 saves, no plain spare was better than the worn piece or a trade for it: about two thirds were "Weaker" and a third "A poor trade". At hour 17 more than a fifth were Epic-or-better rings.

**Built (design call, open to Steve's veto): Salvage all takes every plain spare but the ones a player could still want** (`salvageAllPlan`, `bestSpares`, sim/hero.ts). It never takes:

1. what you wear, a Treasure, a set piece, a class weapon, a piece for an empty slot, or one that is stronger and takes nothing;
2. in each slot, of the Epic-or-better and stronger spares: the strongest, and the one that adds the most health, damage and move speed over the worn piece (as worn, Forge levels carried);
3. the best ring of each effect and the best amulet of each skill buff, unless the worn one does as much.

So a trade turned down stays while it is the best of its kind, and goes once a better one is held. Nothing breaks by itself: it is still the same button, the list of what goes and one confirm. The confirm's three lines of rules are now one: "Keeps your Treasures and the best spares for each slot."

**Embers.** The first tap pays a full bag at once: 9,100 to 12,500 at hour 17 against 1,300 to 1,900 before. Spent at the Forge that is about 1.5 to 2 more gear score than the old tap gave, once. After that it is a piece or so a delve.

**Keys don't move.** `SALVAGE=1 WEAR=trade tools/keycareer.ts`, hours 14 to 20 from the hour-14 saves, seed 7, a tap after every delve:

| | Late Key wins | Spares at hour 20 |
|---|---|---|
| No salvage | 273 of 369 (74%) | 404 to 559 |
| The new Salvage all | 273 of 370 (74%) | 35 to 39 |

By class the two are within 5 points. The Lumen won 89% and 84% here, above the 55-75% band with or without this: one seed, still the class to watch.

**Turned down:** breaking old pieces without a tap (a player could lose one they wanted); a lock on each piece (one more button on every card); hiding weak pieces (the bag would still be full of them).

**Left as it was:** Rare and lower spares go as they did, even when one adds the most of some number. A player who wants a second-best Epic for its look must leave Salvage all alone.

**Not measured:** a person playing, fresh testers, a real phone.

Checks: tests/salvage-all.test.ts; `npm run build && node tools/bagshand.cjs <out>`.

## 53. A Key's boss is the danger (batch 20 step 1, 25 Dec 2026)

Three of three veterans said a boss at their own Key was hardly a danger (polish.md N2).

**Why the rooms did the killing.** With Kindled Dead (every high Key has it), a tough foe leaves a Fire Circle. #1727 capped one circle at 15% of a lone hero's health, but not on a Key, where it kept growing with the level. At own Keys it was the rooms' biggest killer: up to half of the last health bar before a loss for the Bulwark, about a third for the Lumen, Slagbinder and Cutwick. The Emberwright's circles never got that big.

**Why the Bulwark took nothing from the boss.** Not Parry, and not Thornwall. All three late Bulwarks wear the Sled Board, whose sweeps on a big foe put up a small shield again and again. Her blows add up to about 0.9 of a health bar a fight; armour takes a third and that shield nearly all the rest (0.03 lands; 0.34 with the shield switched off). The weapon stays as it is: harder blows get through.

**Built (design calls, open to Steve's veto):**

1. **A Fire Circle costs a lone hero at most 15% of max health on a Key too** (`OMEN_TUNING.kindledShare`). Parties as before.
2. **Key bosses hit harder, by class** (`KEYS.bossHitBy`, in place of 0.65): Bulwark 1.8, Cutwick 3, Lumen 2, Slagbinder 1.4. The Emberwright keeps 0.65: since #1746 it already lost 21 of its 36 lost Keys to the boss.
3. **Boss health re-fitted for those four** (`KEYS.bossBy`), mostly down for the Cutwick (its fights ran 119 to 131 s) and up for the Bulwark.
4. The Lumen's Key foes grow their hits 1.1 times as fast, not 1.3 (`KEYS.growBy`).

**Hours 14 to 20** (`tools/keycareer.ts`, average bot, full careers from hour 3.5). Before: main e5e7858, seeds 7 and 1007. After: seeds 2007 and 3007, not used for fitting.

| Class | Keys won | Lost Keys that fell to the boss | Boss, won fights | Health she takes a fight |
|---|---|---|---|---|
| Bulwark | 106 of 165, 64% → 111 of 164, 67% | 1 of 59 → 15 of 53 | 74 → 65 s | 35 → 45% |
| Cutwick | 99 of 133, 74% → 102 of 146, 69% | 1 of 34 → 16 of 44 | 123 → 77 s | 69 → 118% |
| Lumen | 114 of 168, 67% → 104 of 148, 70% | 1 of 54 → 24 of 44 | 76 → 78 s | 85 → 222% |
| Slagbinder | 90 of 143, 62% → 84 of 145, 57% | 7 of 53 → 26 of 61 | 78 → 76 s | 39 → 112% |
| Emberwright (only the cap) | 95 of 131, 72% → 109 of 141, 77% | 21 of 36 → 23 of 32 | 85 → 78 s | 54 → 52% |

**The Emberwright reads 77%, a little over the 55-75% band.** The old game on the same two seeds: 106 of 147, 72%, 19 of 41 lost Keys to the boss. Five points is inside what a seed moves; look again at the next 20-hour check.

She takes more than a full bar from the Cutwick, Lumen and Slagbinder because they heal as they fight. The two seeds of a class differ by up to 24 points of wins (Bulwark 56 and 80%), as before.

**A casual player** (`WHO=casual`, hour 11, 14 and 17 heroes, five places, Keys at 0.6 of their own; wins of 60, before → after): Bulwark 15 → 35, Cutwick 6 → 15, Lumen 17 → 35, Slagbinder 11 → 20. At 0.35 of their own the four together win 92 → 107 of 120. The Emberwright: 28 → 28 of 30 at 0.6.

**Plain tier 15, looked at, not changed** (20 runs a class): from a hero in tier 13 gear she takes 37 to 61% of a bar in 62 to 77 s. A hero of Key gear walks through her (5 to 13%), and through the rooms.

**Left alone:** the Wrackline's rooms still take most Keys lost there. Some cells sit just over 90 s (Slagbinder Glarewell 98, Lumen Coldmarrow 94, Cutwick Coldmarrow 91; 7 to 36 won fights each).

**Not measured:** a person playing, the browser's 20-hour run, Keys below tier 15 (their bosses don't use these shares; their circles are capped now).

Files: project files horders/classes/key-boss-20-1/.

## 54. A late chest teaches a skill trick (batch 20 step 2, 25 Dec 2026)

Three of three veterans turned down every matched trade of section 51 and asked for an effect that changes how a button plays.

**Measured first**, on the hour 8, 11, 14 and 17 saves of all five classes. By hour 8 every hero knows both of its class's skill tricks and holds 17 or 18 Treasures (25 to 27 by hour 17). What is left to find is nearly all group-place Treasures, whose rules do nothing in a solo Key. So after about hour 8 no chest held anything new that changes a button.

**Built (names, numbers and words are design calls, open to Steve's veto), past the caps only:**

1. **Ten new skill tricks, each on one of the class's four skills** (sim/content/chesttricks.ts), 31 to 34 a class. Like every trick it is learned for good and one is worn at a time, so a find never costs a worn piece.

| Trick | What the skill also does |
|---|---|
| Indraught | pulls small foes in to where it lands |
| Kiln Thump | stuns the foes around it (0.8 s; big foes 0.3 s, never a boss) |
| Spilt Coals | leaves burning ground, 4 s |
| Slip Coat | shields you for 8% of your health |
| Wet Clay | slows the foes around it, 3 s |
| Lent Heat | your next other skill within 4 s costs nothing |
| Quick Draught | your other skills come back 1.5 s sooner |
| Fast Bellows | you attack 30% faster for 3 s |
| Live Wick | if it kills, it comes back in half the time |
| Spare Taper | the class's E holds a second charge |

2. **When** (`TRICK_FIND`, sim/rival.ts): once both class tricks are known, 15% of the chests that would hold a matched piece, and always the fifth without one. The first ten are ten different tricks. That chest holds no trade.
3. **The chest leads with it.** Its button is "Use this trick, in place of Brush Fire". When a better piece also waits, the button is the piece's and the trick waits on the Hero tab, where more than four tricks fold behind one tap.
4. **The matched piece brings an effect first**, a trade of numbers alone last. It is never the slot and Treasure the last chest offered, and never a group place's Treasure.
5. **A trade says what its new effect does** ("+45% damage to elites and bosses."), not "a new effect". A matched piece that is simply stronger has a button now; it had none.
6. **Key foes' hits grow faster for three classes** (`KEYS.growBy`, a multiplier on the growth per level): Emberwright 1.2 (was 1) and 2.8 at the Coldmarrow (was 2), Bulwark 1.8 (was 1.5), Lumen 1.6 at the Coldmarrow (was 1.1).

**Done-when 1, one chest in four in hours 10 to 20: NOT MET.** Ten bot careers from hour 8: 234 of 2,067 won chests (11%) taught a trick. It is about one in five until hour 14, then they run out: every trick is known by hour 17. One in four to hour 20 needs about 60 a class, so about 30 more (nine or ten more kinds). Trades hardly help: for a hero who takes every one, 0 to 2 chests a career offered a Treasure not worn since hour 8.

**Done-when 2, late Key wins 55 to 75%: met for all classes together, two class figures sit 1 and 2 points over.** Hours 14 to 20, `tools/keycareer.ts`, average bot, from hour-8 saves, seeds 7 and 1007 together:

| Class | Without the new tricks | Tricks worn as found, no trades | Tricks and every trade, first numbers | Tricks and every trade, shipped |
|---|---|---|---|---|
| Bulwark | 108 of 146, 74% | **109 of 154, 71%** | 126 of 156, 81% | **122 of 159, 77%** |
| Cutwick | 106 of 152, 70% | **113 of 158, 72%** | 110 of 163, 67% | same numbers |
| Lumen | 116 of 165, 70% | **122 of 173, 71%** | 139 of 167, 83% | **124 of 176, 70%** |
| Slagbinder | 82 of 129, 64% | **81 of 122, 66%** | 89 of 126, 71% | same numbers |
| Emberwright | 107 of 134, 80% | **100 of 132, 76%** | 122 of 153, 80% | **100 of 150, 67%** |
| Together | 519 of 726, 71% | **525 of 739, 71%** | 586 of 765, 77% | **545 of 774, 70%** |

Read it with care. The shipped numbers were chosen looking at both seeds' first runs and tried on seed 7 first. Seed 1007 alone gives those three classes 358 of 474, 76%. One figure can be 7 points off by chance. The Cutwick's and Slagbinder's no-trade runs are from before section 54's points 4 and 5 and #1752.

Each trick on its own (hour-14 heroes, Wrackline, own Key, 8 seeds): by kind 53 to 70% won against 62% with none. Cells this small can't rank them; they only show none is far out. A casual Emberwright at about 0.6 of her own Key went from 91 to 89 of 100 with hits at 1.2; casuals were not run again on the last Bulwark, Lumen and Coldmarrow numbers.

**Done-when 3, three fresh veterans, as it is: Keep 5, 6, 6** (5, 6, 5 before; Fun 7, 7, 7; Clarity 7, 7, 7). Read it as no change. Their saves were set one chest short of a sure trick. Two were offered one (Wet Clay, Lent Heat) and both kept what they wore; the third won only below its own Key and saw none. One called Wet Clay "a real choice"; one didn't know what "free" meant. Both offered a trade were stopped by "a new effect" (one was a group ring that did nothing for it). Points 4 (group Treasures), 5 and the words "costs no Heat" were built after their session, so **no tester has seen them**.

**Not measured:** a person playing, parties in Keys, the browser's 20-hour run, the ten looks and sounds with testers (the sounds are the older tricks').

Checks: tests/chest-tricks-20s2.test.ts, `tools/chesttricks20s2.cjs` (chest and Hero tab, four phone sizes), `tools/rival19s6.cjs`, `tools/tricklook5zzzzz.cjs`. Files: project files horders/design/batch20-step2/, testers playtesters/reports/2026-12-25-batch20-2/.
