# The town and the place chooser (batch 17 step 6, 23 Dec 2026)

`client/townhand.css` (look), `client/townicons.ts` (the drawn pictures), `client/town.ts` `drawTownWings` (the night and the square past the scene's edges).

- `before-after.jpg`: 393x690, the town and the chooser on main and on this branch.
- `sizes.jpg`: 390x844, 375x667, 320x568, 320x568 Large text, 568x320.
- `wide.jpg`: 1440x900, the lower half of the chooser.

Check: `npm run build && node tools/townhand.cjs <outDir>` (12 sizes, three saves: fonts, cut names, touching plates, scale).

Design calls, open to Steve's veto:

- The town fills the phone's width at 375 px and up (x3, as town.md asked; it had been x2 at 375 to 393), and its night sky runs up behind the top bar in place of the furnace arch.
- Each place has its own small drawn picture and one flat colour, in place of the soft gradients.
- The way back reads "Back to town", not "Wick".
- A door says "First win" and a line under the tiers says what it pays ("First win: a sure Legendary."); the old label was cut on every phone but the narrowest. "3 Treasures left" is now "3 to find".
- Delve is the win screen's big gold button, with the place beside it.

Not changed: Bags, the Forge, the Journal, the Trade Hall, the Long Hall and the sheets the chips open. The class, Omen and twist icons belong to step 5.
