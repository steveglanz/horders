# The Weekly Cache (1.0, Checkpoint 6)

*Design + build, 29 Nov 2026. Plan of record: [roadmap.md](roadmap.md) vision v2 ("one **Weekly Cache** filled by wins only") and [vision/vision.md](vision/vision.md) section 4 ("1 win opens one reward choice, 3 wins two, 6 wins three, and you pick one... Nothing like 'play Lumen 3 times'"). Word and place from [world.md](world.md) ("The Weekly Cache: Wick's shared store, filled by your wins that week", on the Notice Board). Trigger from [unlock-curve.md](unlock-curve.md).*

## What it is

One weekly store, shared by every class, that **only wins fill**. It replaces the three weekly quests, the party quest and the weekly title (the old [weekly-quests.md](weekly-quests.md)). No goal ever asks for a class, a place or a count of casts: any win anywhere counts.

| Wins this week | Opens |
|---|---|
| 1st | one pick |
| 3rd | a second pick |
| 6th | a third pick |
| 7th and on | nothing more this week |

A pick offers **up to three rewards, and you take one**:

| Reward | What you get |
|---|---|
| **Embers** | 40 + 8 x your best open tier (cap 15), the same as one old weekly quest (88 at tier 6). |
| **The next Blueprint** | The one you would find next on this class (`nextBlueprint`, the same Spark / Relic turn order as a boss drop). Left out once none is left. |
| **An item** | One Rare-or-better piece, rolled on the boss table at your best tier, from the deepest solo place open to you, at item level hero level + 2 + (tier - 1). An Epic+ piece from a place with Treasures becomes that Treasure (or ranks one up), the same as a drop. |

The item is seeded by how many picks you have taken (`cacheRng`), so a pick shows the same item until you take it; switching class changes the Blueprint and the item's class, which is fine (it is your pick).

**Weeks.** The week is the Omens' week (`weekOf`). When it turns, wins go back to 0. A pick you haven't taken **waits** (into later weeks too), up to 3 waiting, so missing a weekend costs nothing and stockpiling is capped.

**Economy.** Taking embers every time pays 3 x (40 + 8 x tier) a week, exactly what the three old quests paid. The old party quest (1.5x, real heroes only) and the weekly title are gone. Anyone who takes a Blueprint or an item trades embers for it, so ember income can only stay level or fall (`tools/economy.ts` takes embers every time).

**Season marks** (until seasons go off at launch, their own step): each pick a win opens pays `SEASON.weekly` (150) marks, in place of each weekly quest finished. The first-win-of-the-day bonus stays with the season track and goes when it goes.

## When it lights

**The first win after the Notice Board lit** (unlock-curve.md). The Notice Board is not built yet, so the code uses its trigger directly: a win counts only when the account had **3 finished delves before it** (`CACHE.boardRuns`, `savedRuns`). The chip and sheet show from the first counted win (`hero.cache` set). Before that nothing is drawn (unlock-curve rule: nothing locked is shown). The opening and the next two delves never fill it.

## Where it lives (step 1, built)

Until Wick has the Notice Board building, the Cache is **one prep chip** where the Weekly chip was: "Cache 2/6", or "Cache pick 1" (lit) with a pick waiting. It opens the shared sheet: three marks (1, 3, 6 wins), the rewards as full-width buttons when a pick waits, and one hint line. Tapping a reward takes it and redraws.

The first time the sheet opens, the Hearthkeeper's line sits on top: *"Wick keeps a store for those who come back winning. Take your share."* (12 words, world.md voice). Once per device (localStorage `horders.ui.cache`).

End screen: a win that opens a pick adds *"Weekly Cache opened (3 wins this week): pick your reward at home. Next at 6 wins"* and plays the `unlock` cue.

## Code

- `sim/content/cache.ts`: `CACHE` numbers, `CacheState { week, wins, pending, taken }`, `cacheState`, `cacheOpened`, `cacheEmbers`, `cachePlace`, `cacheLine`, `CACHE_FIRST_LINE`.
- `sim/hero.ts`: `HeroProfile.cache`; `applyCache` in `applyRun` (needs `s.week`, like the old quests); `cacheChoices(hero)` and `pickCache(hero, kind)`; `nextBlueprint` split out of `rollBlueprint` (same order, no behaviour change). `RunRewards.cacheOpened` / `cacheWins` replace `weeklyDone` / `weeklyEmbers` / `title`.
- `client/hub.ts`: `cacheLine` and `cacheChoice`, the chip in `prepChips`, `[data-cache]` buttons in `bindPrep`. CSS `.cache-*` in client/index.html.
- Removed: `sim/content/weekly.ts`, `tests/weekly.test.ts`. Old saves keep a `weekly` field that nothing reads; titles already earned stay.
- **No server or database change.** The Cache lives in the local save like the old quests. No World or balance change (the run sim is untouched), so no grid was needed.

## Next steps (in order)

1. **The Notice Board** (with Quick Delve, CP6): the chip moves to the building; `CACHE.boardRuns` stays its trigger.
2. **Event log**: add `cache_pick` (kind) so we can see what people take; if embers win almost always, make the item or Blueprint richer.
3. **Shots**: `tools/hubcardshots.cjs` and `tools/textshots.cjs` still open the old weekly sheet; point them at `data-prep="cache"`.
4. If a fourth reward is wanted later, a Treasure of the week's featured place is the natural one once every place has its Treasures.

## Checks

- `tests/cache.test.ts`: openings at 1/3/6 and none after, losses count nothing, dark before the Notice Board, week turn keeps waiting picks, cap 3, the three rewards and their removal when no Blueprint is left, a pick pays once, item ids, season marks, place choice, line length.
- (Replaced by `tools/boardshots.cjs` in the Notice Board PR, docs/design/quick-delve.md: the Cache now sits on the Notice Board.) Was `node tools/cacheshots.cjs <outDir>` after a build: on 320 x 568, iPhone 15 Pro Max and desktop, no chip before a counted win; "Cache pick 2" with two waiting; three rewards and the Hearthkeeper's line; taking embers pays 88 at tier 6 and leaves 1 waiting; the line is gone after; no sideways scroll, no page errors. 29 Nov: PASS on all three. Shot: docs/design/shots/cache-sheet-320.png.
- No new names: "Weekly Cache" is settled in world.md and rename-map.md.
