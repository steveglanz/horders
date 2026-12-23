# Delver's Keys (P3, Mythic+ style, 21 Nov 2026)

**What it is.** Once a hero has unlocked tier 6, every solo dungeon has a **Delver's Key** with a level, starting at +1. A key run plays that dungeon at the hero's best beaten tier, made harder by the key level. Beat it fast and the key goes up, lose and it goes down. The ladder never ends, so strong heroes have a reason to keep coming back, and key levels give a leaderboard something to rank.

All the numbers are in `KEYS` in `sim/content/keys.ts`. The hero side is `applyKey` in `sim/hero.ts`.

## The rules
- **Tier:** `keyTier(maxTier)` is the hero's best beaten tier (one below their highest unlocked tier).
- **Omens:** `keyOmens(tier, week, level)` gives the tier's usual weekly Omens, plus one more every 2 key levels, taken in the week's Omen order (`omenOrder`), up to all of them (five until CP5, eight from 29 Nov 2026, [omens.md](omens.md)).
- **Toughness:** each key level adds 12% to enemy health and 6% to enemy damage, on top of the tier (6% and 3% until batch 7 fix step 5a, then 8% and 4% until fix step 5d) (`keyScale`, applied in `spawn` and `tierDamage`).
- **Par time:** by place, for the whole delve (`KEYS.parBy`; 480 s where a place has none): Kiln 4:45, Foundry 4:00, Glarewell 4:00, Coldmarrow 4:15, Wrackline 5:00 since 23 Dec 2026, when Key bosses past the tier cap became a full fight again (loot-chase.md section 40).

  | Result | Key change |
  |---|---|
  | Win in 384 s or less (0.8 × par) | +2 back up to the best Key won in that place; +1 at or past it (batch 7 fix step 5a) |
  | Win inside par | +1 |
  | Win over par | stays the same |
  | Loss | −1 (never below +1) |
- **Rewards:** a key win pays 8 embers per key level, on top of the normal loot. Loot luck already grows with each Omen.
- **A lost Key (batch 7 fix step 5e, 16 Dec 2026):** pays half a win's Key embers (`KEYS.lossEmberShare`) and keeps its closest try at that Key level (`hero.bestTry`, key `<place>:k<level>`), so the end screen says "Your closest try here yet" when it got further than before; a Key win clears that place's tries at that level and below. Why: past the caps 33 of 34 lost Keys in hours 14-20 of the 20-hour re-run showed nothing. 20-hour run with this (seed 7): Key wins hours 14-20 70%, no 3-delve dry stretch in hours 10-20, a first every hour (roadmap fix step 5e).
- **Past the caps (batch 6 fix step 6a, 15 Dec 2026):** a key run's loot (drops and end chest) rolls half an item level higher per key level (`keyIlvl`, rounded down), and the best Key a hero has won in any place raises the Forge cap by the same amount (`keyForgeLead` in sim/forge.ts). The 10-hour run found nothing left to earn after level 20 and the Forge cap (40 delves with no visible upgrade, embers 61 -> 2420); this makes the Key ladder the way up. The cap is now +99 (was +30), the leaderboard's own limit. The Key sheet says it in one line, and a key win that raises the Forge cap says so on the end screen.
  - Check: `tools/pastcaps.ts` lifts a hero to the caps (level 20, tier 15 beaten, all worn at the Forge cap) and plays Key runs in a row with the bot, wearing the best drop and spending every ember at the Forge. Wrackline, 45 runs, `hero-t13` files: before, 29 of 30 runs showed no visible upgrade and embers piled to 4-5k; after, Emberwright 9 dry runs (longest 2 in a row), Bulwark 5 (longest 1), embers held under 100, best Key +50 / +40, gear 36 -> 54 / 55. At a full item level per key the climb fed itself (+70 and gear 100 in 45 runs), so it is half.
- **Every place's Key feeds the Forge (batch 6 fix step 6e, 16 Dec 2026):** on top of the best Key's lead, the best Keys won in the other places add one Forge level per 10 of their Key levels together (`KEYS.otherForgePerLevel` 0.1 in `keyForgeLead`). The 10-hour re-run after 6a-6c went 3 delves in a row with no visible upgrade twice and held 1,130 embers in hour 10: only the Glarewell's Key (the top one) moved the cap, while Key and built-up-fire wins in the other places paid 300-450 embers each into a capped Forge. A player of one place sees no change. A new best that crosses the next 10 says "New best Key: the Forge can now raise items one more level" as before; the Key sheet hint reads "A new best Key here lets the Forge go higher too."
  - Check: `tools/pastcaps.ts` gains `MIX=1` (a Key every other run in the top-Key place or the built-up fire's place, plain tier-15 delves between, like the hours driver), `KEYS_AT=glarewell:30,...` (start from the hour-9 Keys) and `OTHER=` (try another share). Emberwright hero-t13, 36 runs from the hour-9 Keys (Glarewell +30, the rest +10-15). Runs where the Forge took nothing: share 0 (6a alone) 10, with up to 585 embers held while capped; share 0.1 3, never two in a row, embers held at most 141 and the cap 3-4 levels over worn gear all the way; 0.125 similar; 0.25 put the cap 15 levels over the top Key's drops (runs away from loot), so 0.1. (pastcaps' own "no visible upgrade" count also catches runs where its equip-by-score swapped in a lower piece after a Forge visit; the hours driver counts the Forge's own gear score line.)
- **A ladder that gets hard before it ends (batch 7 fix step 5a, 16 Dec 2026):** the 20-hour run (project files horders/design/hours-10-20/) had the average bot win 85 of 87 Keys in hours 6-13, nearly all fast (+2), and reach +99 in the Coldmarrow at about minute 780; after that hours 14-20 had nothing to climb. Gear power grows faster than straight-line foe growth (Power, Haste and Precision multiply), so two changes: foes +8% health and +4% damage per level (were 6% and 3%), and a fast win only goes up two while climbing back to the best Key already won in that place (`KEYS.newGroundStep`); new ground is taken one level a win, so a Key past your best is won about half the time and the climb slows on skill. The Key sheet hides the "+2" line on new ground.
  - Check: `tools/pastcaps.ts` (new `AVG=1` average-skill bot as in the hours driver, `SEED=`, `HPL=`/`DMGL=`, `NEWGROUND=0`), Emberwright hero-t13, Coldmarrow from +10, `MIX=1`, 340 runs (about hours 6-20 of the driver, a Key every other delve), with Refire (5b) in. Old rules: +99 at about hour 13 (the 20-hour run's shape); with Refire still +99 by hour 13-14. New rules, two seeds: average bot +82 and +72 at about hour 19 and still climbing, Key wins in hours 14-19 40/72 and 38/72, longest pastcaps dry stretch 5 and 8; perfect bot +99 (hour 18) and +95. Tried: compounding growth 2.5-6% (stalls hard at +27 to +86, then nothing moves), straight 8-10% with the old step (stalls +50-60, Key wins under 40%, before Refire), 7% with the new step (+78/+81 before Refire, back to +99 by hour 18-19 with it), 9% (stalls +56-67), the new step alone (+99 at hour 18). Outputs: project files horders/classes/key-ladder-5a/.
- **Keys back in band after the TIER_BOSS fix (18 Dec 2026):** foes +13% health and +6.5% damage per Key level (were 12% and 6%) and a place's Key sits at most 3 levels under the best Key won anywhere (`KEYS.floorGap`, was 5). Why: once #1374 took Key runs off the TIER_BOSS curve, 20-hour runs on main read 84% (seed 7) and 88% (seed 8) Key wins in hours 14-20 (band 55-75%); the floored places won ~95% of their Keys, the top place ~80%. Floor 3 alone read 70%/75%; both changes read 72%/62%, top Key +41/+31 and gear 73/71 at hour 20 (one 3-delve dry stretch at hour 19 on seed 8; floor 3 alone also had one, on seed 7). One seed swings ~10 points, so Key % is judged on two seeds. Files project files horders/design/keys-easier-18dec/.
- **The lower Key picker (batch 16 step 5zzb, 22 Dec 2026; Steve's pick):** the Key sheet has a slider (and - / +) from +1 to the hero's own Key in that place (`keyLevelOf`). Why: the floor holds a place's Key within 3 of the best one, so a loss there gave no way down; on a fresh hour-15 save a casual hand player won 0 of 8 at the Key they were handed (+46) and 5 of 8 at +30 (loot-chase.md section 21).
  - **What a picked Key does** (`keyPlayed`, `pickKey`, `hero.keyPick`, per class and place): the pick is kept, and moves as a Key does (+1 or +2 on a win, -1 on a loss) until it reaches the own Key, where it is dropped. The own Key never moves for it, so stepping down costs no ground. The end button and the hub chip name the picked Key.
  - **It pays less:** embers, loot item levels and the chest's Key step already follow the Key level. The past-caps chest piece made over a worn one (L7b, `KEYS.lootOver`) did not: a +1 win would have given the same sure upgrade as a +46 win. On a lower Key it comes in picked / own of the wins (`keyPieceShare`: +23 of +46 is half), and the sheet says the share. Design call, open to Steve's veto.
  - **Bots and the band are untouched:** they never pick, a run at the own Key rolls the same loot as before (the share is rolled on its own stream), and no foe number changed, so the 20-hour Key check was not re-run.
  - Checks: `tests/key-pick-5zzb.test.ts`; `node tools/keypickcheck.cjs <outDir>` (390x844 and 320x568, normal and Large text).
- **Refire: embers past the caps (batch 7 fix step 5b, 16 Dec 2026):** a hero who has beaten tier 15 (at any level since batch 17 step 12g, 23 Dec 2026; it waited for level 20 before, [loot-chase.md](loot-chase.md) section 43) can Refire a piece at the Forge: one item level past the Forge cap. The Forge's own button turns from Upgrade to Refire on a piece at the cap, so the Forge plate's "Upgrade" pointer and the bag card work as before. Each level a piece sits over the cap costs a quarter Upgrade more than the last (`REFIRE.step` 0.25 in sim/forge.ts: 1.25 x Upgrade, then 1.5, 1.75 ...), and when a new best Key lifts the cap, the pieces under it are plain Upgrades again. Why: the 20-hour run (project files horders/design/hours-10-20/) held 109,310 embers by hour 20, because once the Key ladder stops the Forge cap stops and a +99 Key win still pays ~800 into nothing. Picked over Treasure ranks bought with embers (finite, and it undercuts finding copies) and over cutting Key pay (no visible upgrade). It does add power past the cap, slowly: about 2 gear score an hour at Key +99, so it should not unstick a Key ladder that stalls on skill (fix step 5a) by much more than a level every few hours.
  - Check: `tools/pastcaps.ts` (new `REFIRE=` env; `REFIRE=1e9` is main before 5b), hero-t13 files, Keys at Coldmarrow +99 and +95 elsewhere, `MIX=1`, 156 runs (about 6 player-hours). Before: 26 of 26 runs no visible upgrade, embers 61 -> 9,696 in 26 runs. After: Emberwright gear 123 -> 137, embers held at most 1,043, longest dry stretch 3; Bulwark 123 -> 138.3, at most 1,095, longest 4. Step 1 (each level a whole Upgrade dearer) and 0.5 also held embers under 1,400 but gave dry stretches of 5-6.
- **The chase past the caps (batch 14 fix 7c, 18 Dec 2026; design call, Steve may veto):** the batch 14 panel's veteran and min-maxer (hour-10 save, level 20) saw "N pieces, none better" on every win and both named it their one change. Measured with `tools/keyloot.ts` on that save (playtesters/reports/2026-12-18-batch14/heroes/h10-broken.json; Emberwright, Forge cap 46), one bot Key run per place x Key x seed, two seeds:

  | Place | Key +10 drops | Key +12 drops | Key +15 drops | Worn | Better than worn |
  |---|---|---|---|---|---|
  | Kiln | iLvl 38-42 | 39-43 | 40-44 | 47-48, all Epic or better | 0 |
  | Foundry | 38-42 | 39-43 | 40-44 | same | 0 |
  | Glarewell | 38-42 | 39-43 | 40-44 | same | 0 |
  | Coldmarrow | 38-42 | 39-43 | 40-44 | same | 0 |
  | Wrackline | 38-42 | 39-43 | 40-44 | same | 0 |

  30 runs, 28 won, 191 drops (Common to Rare), 0 better; Treasure copies did drop (45 in 30 runs), but every Treasure on the save is rank 3 at iLvl 47-48, so each broke down for 20-50 embers. So the gap is by the rules, not a bug: a Key run plays one tier under the Forge cap's tier (keyTier), the Forge cap adds its lead and the other places' Keys, and Refire takes worn pieces past it, while a Common or Rare of any level loses to a worn Mythic or Treasure.
  - **Call: no loot numbers change; the end screen names the chase.** Raising Key loot item levels or forcing Epic chests was looked at and dropped: Commons still can't beat a worn Mythic, and an Epic Key chest only added more rank-3 breakdowns (73 in the same 30 runs, 0 better), while any new power source past the caps moves the Key band (key-ladder notes). What does beat worn gear past the caps is already in the rules: a Treasure copy with a higher item level than the held one raises it (rule 3, `takeCopy`), and Key loot climbs half an item level a Key level. So:
    1. Past the caps, a loot fold with none better says where the next better drop is: **"Next: Key +22 here drops iLvl 48"** (`keyChase` / `keyChaseLine` in sim/progressline.ts): the lowest Key in that place (from its floored level) whose win can drop one item level past the lowest worn piece (`keyLootTop`: hero level + Key tier - 1 + keyIlvl + 3, the chest's +2 and the roll's +1). Nothing when this Key already drops that high, in a place with no Key, or below the caps.
    2. The Key sheet says **"Loot here: up to iLvl 42."** (was "Loot here is 5 item levels higher", which the min-maxer read as higher than his gear).
    3. A Treasure copy that raises the held one says so on its own line: **"Your Banked Queen's Quilt took a better copy: iLvl 47 to 48, +35 embers."** (`TreasureNote.ilvl`; it used to read only "is at its best, N embers instead" while the item level rose silently).
  - Shots: `tools/keychaseshots.cjs` (320x568 and 430x932). The 20-hour Key check isn't re-run: no number a run plays with changed. Words open to Steve's veto.
- **A side run, like the bounty:** a key run never moves the tier ladder or Grit, and it never counts as a first clear (so no guaranteed Epic).
- **Solo only:** key runs are for solo dungeons outside a party. Party keys need the host and guests to agree on a level, so they wait for the leaderboard work.
- **Per class:** `keys` and `keyBest` (the best level beaten in each dungeon) are stored per class, in `CHARACTER_KEYS`, because they measure that hero's power.

**Hub:**
- In tab mode, a "Key +N" chip for the picked dungeon opens a sheet. It shows the level, tier, Omen count, extra health, par time and best level, plus a "Start Key +N" button.
- **The Omens have names** (batch 16 step 5zzzl, last item, 23 Dec 2026; open to Steve's veto): the count and icons are one button, "8 Omens ›". A tap lists each Omen's icon, name and what to do about it, the pause menu's words. Eight names don't fit the sheet itself at 320 with Large text, so they wait for the tap. "Tier 15" is dropped from that line when the line under it says it. Check: `npm run build && node tools/omennames5zzzl.cjs <out>` (about 10 s; main fails).
- In full mode, the same box sits under the bounty.
- The end screen says "Delver's Key +a → +b" and lists the embers.
- "Delve again" repeats a key run.

## Tuning
All runs use `tools/keys.ts` with the skills team's heroes-r2 `hero-t8-0` (best beaten tier 7), on the Kiln, 20 seeds each, in week 2900.

| Key | Omens | Emberwright | Duskblade | Bulwark | Lumen |
|---|---|---|---|---|---|
| none (plain tier 7) | 2 | 12 wins, 11 inside par | 16, 16 | 16, 16 | 13, 11 |
| +1 | 2 | 8, 6 | 11, 11 | 13, 12 | 9, 6 |
| +2 | 3 | 11, 9 | 9, 9 | 8, 5 | 5, 2 |
| +4 | 4 | 2, 1 | 5, 4 | 3, 3 | 2, 0 |
| +6 | 5 | 3, 1 | 1, 1 | 2, 0 | 1, 0 |

A tier-8 hero's key settles around +2 to +3, and that wall rises as the hero gears up.

**How the numbers got here.** The first pass added an Omen at every key level, with a 330 s par:
- Key +3 already had all five Omens.
- No class's wins landed inside par, because plain tier 7 wins took 300 to 440 s on average.

So Omens now come every two levels, and par is 480 s.

**Watch items:**
- The Lumen's slow clears: 443 s on average at plain tier 7. It makes par less often than the others, which matches its long-fights watch item on the skills team's C5 list.
- The Duskblade clears fastest and will climb keys first.

## For engineering: the leaderboard
`hero.keyBest[dungeon]` is the best key level a hero has beaten in each solo dungeon. A per-dungeon leaderboard needs:
- A table such as `key_runs(user_id, dungeon, level, time, week)`.
- A `submit_key` RPC with a server-side clamp: the level can rise by at most 2 per run, and the time must be at least some floor.
- A read view for the top N per dungeon.

That's a Supabase migration, so it's engineering's call. The sim already reports `summary.keyLevel`, `summary.time` and `summary.dungeon`.

## For engineering: a board per season (21 Nov 2026)
Migration 0004 ranks all-time bests, so the top of each board fills once and then freezes, and a new player can never reach it. Phase 4 polish: the board the hub shows should start fresh each season (`season.md`, 6 weeks).

**What players see**
- The leaderboard box is titled "Season N leaderboard" and ranks the best key each hero has beaten **this season**.
- Your own row stays pinned under the top five. Under it is one muted line, "Your best ever: +L", from `hero.keyBest`, which is already stored locally.
- Keys themselves never reset. A +7 key is still +7 when the season turns. Only the board starts again, so a strong hero climbs back to the top within their first few runs, and everyone else gets a fresh shot at the top five.
- Show no all-time board in the hub. It would be the frozen list this fixes.

**What the server needs (engineering's call; a sketch, not a migration)**
- **Season rows.** Add a `season int` column to `key_bests` and make the primary key `(user_id, dungeon, season)`. Existing rows become season 0. Season 1 began on week 2968, so it is id 0 there, matching `seasonOf` in `sim/content/season.ts`.
- **Derive the season on the server.** `submit_key` should not trust the client's week. Compute `week = floor(extract(epoch from now()) / 604800)`, which is the same as the client's `weekOf` (whole weeks since 1 Jan 1970), then `season = floor((week - 2968) / 6)`.
- **Keep the clamp honest across seasons.** The +2-per-run clamp should measure against the hero's best in any season, not only this one. Otherwise a new season's first row could claim any level. That means `lvl := least(p_level, coalesce(max level for this user and dungeon over all seasons, 0) + 2, 99)`.
- **Pass the season to `top_keys` and `key_rank`.** They read the current season by default, with an optional `p_season` for a past season if a "last season" view is ever wanted.
- **The 60 s wait** can stay per user and dungeon across seasons.

**Not now:** season-end rewards for a top rank, such as a title. That needs the server to grant something, and cosmetics are local today, so it waits on a server-held cosmetic list.

`tools/hashcheck.ts` is identical to main: with no key, `keyScale` is exactly 1.
