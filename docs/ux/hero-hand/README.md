# The hero's own card (batch 17 step 6f, 24 Dec 2026)

`client/herohand.css` (look). Small changes in `client/hub.ts` and `client/inspect.ts` (each slot's picture, a drawn tick) and `client/main.ts`.

- `before-after-card.jpg`: the Hero tab's card, 393 px wide, main and this branch.
- `before-after-party.jpg`: a party hero's sheet, the same way.
- `sizes.jpg`: 320x568 Large text and 568x320.

Check: `npm run build && node tools/herohand.cjs <outDir>` (12 sizes; what it looks for is in `tools/handlook.cjs`). `tools/partyshots.cjs` covers the party sheet with Sparks after a delve.

Design calls, open to Steve's veto:

- Your trade's colour is a cloth across the card's top, as each class has in the Trade Hall. The Journal's button is its leather cover.
- Each gear slot shows the same picture as in the Bags, on a plate of its rarity; an empty slot is a grey shape. Two pieces to a row, one to a row on 320 px phones so names stay whole.
- Stats are a ledger: name, number, and what makes it up under them.
- A talent with points in it is an iron plate, one without is sunk, and one you can take is edged in gold.

No words changed. Not changed: the hero's picture (parked until Steve says), the First Seal's sheet, the pause menu's Settings.
