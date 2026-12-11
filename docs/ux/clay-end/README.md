# Clay glaze UI, screen group 4: end screens, the wake screen and the 3D loading card

Follows groups 1-3 (`docs/ux/clay-hub` PR #1082, `docs/ux/clay-hud` PR #1083) and the art direction "fired clay, one hand" (teams/visuals.md item 9). Built on main after the phone playtest fixes (#1084), which reworked the lost-opening and Boss Rush end cards.

- Same file, `client/clay.css`, a new section at the end. The glaze ramps now reach `#end`, `#wake` and `#hd2dLoad`; the old tokens are re-pointed in `#end` and `#hd2dLoad` like the hub (so XP reads celadon and gold reads glaze gold, as in the hub and pause).
- End screens: the hub's flat ink screen; every card (mastery, stats tiles, Hero XP, world boss, loot, Deeper Door) is a glazed tile with a 2 px ink outline, bevel and hard drop; loot rows are dark wells; meters are square ink wells with a lit lip; chips are small square tags; Delve again is the clay slab, the other buttons ash slabs, all press down 2 px. Titles lose their glow for a stepped ink shadow (Victory in glazed clay, the loss titles keep their pink).
- Kept exactly: rarity (left edge, name colour, the Epic+ shine), danger red (world boss rule, her health left, the blow), Spark branch and run-shape colours, the Equipped green, gold best times.
- Wake screen: ink sky with a lit horizon band behind the kiln skyline (the skyline now reads), the hearth flicker kept (fire may glow) but as a small stepped ember instead of a soft orange wash, the title in glazed clay letters.
- 3D loading card: an ink panel on the flat screen, a square ink well with a stepped ember bar; the failed state's bar is ash.

Shots (iPhone 15 Pro Max, 430x932, top row main, bottom row this PR):
- `before-after-a.jpg`: wake screen, loading card, the lost opening, the Home card.
- `before-after-b.jpg`: a won Kiln t3 delve (top and scrolled to the foot), a loss in fight 2, the loading card's failed state.
Runs differ a little between shots (the bot plays live), so times and the Dodged tile can differ; the layout is the same.
Re-run: `npx vite build && node docs/ux/clay-end/shots.cjs <outDir>` (`VW=320 VH=568` for the small phone).
