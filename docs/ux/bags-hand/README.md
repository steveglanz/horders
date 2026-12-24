# Bags, the Forge and the Journal (batch 17 step 6b, 23 Dec 2026)

`client/bagshand.css` (look), `client/hub.ts` (the rack, the Forge's plate, the item's picture, the Journal's page), `client/townicons.ts` (`anvil`, `close`, `gem`).

- `before-after-bags.jpg`, `before-after-forge.jpg`, `before-after-journal.jpg`: 393x690, the town's branch without this step, then with it.
- `sizes.jpg`: 320x568 Large text and 568x320.

Check: `npm run build && node tools/bagshand.cjs <outDir>` (11 sizes, two saves, eight screens: fonts, cut words, small buttons, font-drawn marks, faint words).

Design calls, open to Steve's veto:

- What you wear hangs on a timber rack of six pegs, always weapon, head, chest, hands, ring, amulet. A bare peg shows what goes there.
- Button colours: green puts a piece on, gold spends embers on the next raise, red breaks gear down. Salvage all's confirm was the same clay as Equip; now it is red.
- An item's card has its picture and its numbers in two columns. Equip, Salvage, Upgrade and Temper stay at the sheet's foot while the card scrolls.
- The Journal is a leather book with paper pages: what you met is on a dark plate, what you haven't is pencilled. Places are picked by their picture.
- Blueprints are slip-blue paper.
- Every sheet's close button is drawn now; the other sheets are otherwise as they were.

No words changed, except place names in the Journal's picker lose "The" (and "Drowned Foundry" is "Foundry", as in the chooser). Not changed: the Hero tab, Trade Hall, Long Hall, Settings and the sheets the chips open.
