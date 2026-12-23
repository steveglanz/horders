# The Journal (1.0, Checkpoint 6)

*Design + build, 29 Nov 2026. Plan of record: [roadmap.md](roadmap.md) vision v2 ("Collection, Achievements, Seen: merge into one Journal (from hour 2)") and [vision/vision.md](vision/vision.md) section 9, Checkpoint 6. Word and voice from [world.md](world.md) ("The Journal, kept by the Hearthkeeper: where each Treasure drops, foes met, titles earned. From hour 2"). Trigger from [unlock-curve.md](unlock-curve.md).*

## What it is

One book that holds what the account has met, found and done. It replaces three books that each had their own button or chip: the Seen log (delve prep chip), the Collection (hero card button) and the Achievements (hero card button). It is shared by every class, like the books it replaces.

Nothing about the data or rewards changes: `hero.seen`, `hero.collection`, `collectionPaid`, `deeds` and `achieved` are read as before, and collection and achievement rewards pay exactly as before. Only where the player reads them moves. No save change, no migration, no event-log field.

## When it lights

**The first kill of a second boss** (unlock-curve.md row; for most players the Foundry's, in hour 2). The code checks `journalOpen(hero)` in sim/journal.ts: at least `JOURNAL_BOSSES = 2` places with a boss win, counting `deeds.bosses` and `bpBosses` together (the opening's Kiln Mother counts). Until then none of the three books is drawn anywhere on the hub (unlock-curve rule: nothing locked is shown), and the end screen leaves out "new in your Journal".

This hides the Collection and Achievements from a save that has only ever beaten the Kiln, where before they showed after the first delve. Nothing is lost: everything keeps counting and paying, and the books show in full once the Journal lights.

## Where it lives (step 1, built)

Until the Wick hub has buildings (the Hearthkeeper's house), the Journal is **one button on the hero card** (Hero tab on phones), where the two book buttons were. It shows a gold **New** mark until it is first opened.

It opens the shared bottom sheet with three page tabs (44 px taps, full width at 320 px):

| Page | Holds | From |
|---|---|---|
| **Places** | What you have met in each place: boss versions, late boss moves, new foes, named-foe traits, delve twists. Only what a delve there can meet is listed (batch 17 step 11i, 23 Dec 2026: arena events, wave shapes and stirs came off, and so did Cousin Fork's late moves; a save that met one keeps it, met and counted). A row of place buttons picks the place; only places where you have met something or beaten the boss are listed (the boss half keeps an old save's backfilled kill, which lights the Journal, on the page; 30 Nov). It opens on the place picked for the next delve. | The Seen log |
| **Treasures** | Each Treasure by place: where it drops, who can find it, its rank; then the Collection rewards. | The Collection (called Finds until 29 Nov) |
| **Deeds** | Each deed with its progress, title and embers. | The Achievements |

The first time it opens, the Hearthkeeper's line sits above the tabs: *"I wrote down what you brought back. Read it when you like."* (12 words, no exclamation mark, world.md voice). It shows once per device (localStorage `horders.ui.journal`, the same as other one-time UI marks).

The unlock-curve check asks for "one line from the Hearthkeeper and one reward". The line is above. The reward: the Journal opens already full of the run history behind it, and its Treasures and Deeds keep paying embers and titles as before. It adds no new payout of its own (the economy stays as tuned).

End-screen words follow it: "N new in your Journal" (only once lit), "Deed done: X" (was "Achievement: X"), "X found +N embers" (was "Collection: X"), and a starred run-shape chip's tip reads "(new in your Journal)" once lit, "(new)" before.

## Next steps (in order)

1. **Treasures hand-off** (treasures.md build step 4). *Built 29 Nov 2026.* Finds became **Treasures**: `journalTreasures(hero, collection)` in sim/journal.ts, drawn by `Hub.treasuresLine` (client/hub.ts). The page opens with "N of 31 Treasures found", then one block per place the account has reached (met something in, beaten, or found a Treasure from; place order), each with a found count. One full-width row per Treasure (48 px tall): a found one shows its name, slot, class (or Any class), its current rank's number and three rank pips; tapping it opens its line, its rule text and the rank 1-3 ladder with the held rank lit. An unfound one shows "Not found yet" with its slot and class, so players know what to hunt and which class to bring. Found = held in any class's bags, or its rule's Collection entry (a set Treasure: the whole set page); rank = the best rank any class holds ("Not in your bags" when found but none held). The two group places carry a line: "Its foes also carry Treasures from every solo place." Places not reached are not drawn; one line counts the Treasures they hold. The Sets, Mythics and weapon-effect pages are gone; the Collection rewards stay under the list and pay exactly as before. The Places page gets a "Treasures here n/m" button that jumps to that place's block.
2. **Titles on Deeds**: wearing a title moves from the Season sheet to the Deeds page (seasons are off at launch, roadmap), so titles stay wearable. *Built 30 Nov 2026.* The Deeds page opens with a "Wear a title" row under the medal strip: one button per earned title (every source: deeds, Collection rewards, season levels; `hero.titles`), the worn one lit, "Tap again to take off" (`Hub.titleWears`, client/hub.ts; same `wearCosmetic` as before, no save change). Tapping one saves, redraws the hero card's worn title and keeps the Deeds page open. Once the Journal is lit the Season sheet's Wear section drops titles and keeps only its glows and trails; before the Journal is lit the Season sheet still lists titles, since it is then the only place to wear one. The old Deeds hint "Wear titles from the Season sheet." is gone. Check: `tools/journalshots.cjs` wears and takes off a title on all three sizes and checks the Season sheet lists none.
3. **The Journal building** in Wick, lit and cold states (visuals), when the hub becomes the town. The button moves there; the sheet stays.
4. **Event log**: once Checkpoint 6 data exists, check time-to-Journal against the hour-2 target and move `JOURNAL_BOSSES` only if it is far off.

## Checks

- `tests/journal.test.ts`: the trigger (one boss: dark; two: lit; first kills and deeds counted once per place), the place list, page names, the line's length.
- `node tools/journalshots.cjs <outDir>` after a build: on 320 x 568, iPhone 15 Pro Max and desktop, one boss down shows no Journal, Seen chip or book buttons; two down shows the button with New; all three pages open with no sideways scroll and no page errors; New and the first line are gone after opening. 29 Nov: PASS on all three. Shots in docs/design/shots/journal-*.png. It replaces tools/bookshots.cjs and tools/deedshots.cjs.
- `journalshots.cjs` also checks the Treasures page (step 1 above): 18 rows for a save that reached 3 places, every row at least 44 px, rank pips, an opened row's ladder, and the Places page's "Treasures here" button. Shots docs/design/shots/journal-treasures-*.png.
- No new names beyond "Journal" (settled in world.md and rename-map.md), "Places", "Treasures" and "Deeds" (plain words; "Finds" retired 29 Nov).
