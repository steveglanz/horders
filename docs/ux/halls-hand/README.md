# The Trade Hall, the Long Hall and Settings (batch 17 step 6e, 23 Dec 2026)

`client/hallshand.css` (look). Small changes in `client/hub.ts` (the reset ask's sheet) and `client/sealsheet.ts` (drawn tick and arrow).

- `before-after-trade.jpg`, `before-after-long.jpg`, `before-after-settings.jpg`: 393x690, main and this branch in pairs.
- `sizes.jpg`: 320x568 Large text and 568x320.

Check: `npm run build && node tools/hallshand.cjs <outDir>` (11 sizes, up to 14 screens each: fonts, cut words, small buttons, font-drawn marks, faint words; shared with `tools/bagshand.cjs` through `tools/handlook.cjs`).

Design calls, open to Steve's veto:

- Names and titles are in Wick's sign hand, the rest in its reading hand (`client/lettering.css`).
- Each class is a cloth in its own colour hung from a rod, as the pennants on the Trade Hall in the town. Three over two on phones, so "Emberwright" is whole (it was cut at 393).
- The class you play and the skills you picked are edged in gold.
- The Long Hall's party card has the hall's cobalt cloth across its top, and Quick join is the same blue, so gold is left for Delve and a reward to claim. Quick join and Host a party share a row.
- The party code is on a slip of paper. A free seat is a bare outline.
- Settings is a ledger: each choice is a gold key on a sunk rail, as the town's tiers. Resets are red.

The top bar (`client/townhand.css`): on narrow phones Wick's wider letters pushed the Settings button off the right edge. The class name now shrinks, then loses its end, so the button stays.

No words changed. Not changed: the hero's own card under the classes (#1496 changes it), a party hero's sheet, the First Seal's sheet and the sheets the chips open.
