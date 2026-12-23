# Hand-pixeled icons (batch 17 step 5)

`sheet.png` shows every icon at 32 and 16 px in the colour the game gives it (`node tools/pixsheet.cjs <out.png>`);
`before-after.jpg` shows Bags, the Deeds page, the Omens sheet and a Spark draft at 390x844.

- The drawings are letter grids in `client/pixicons.ts`; `client/icons.ts` says which icon stands for what.
- 14 px of art plus an ink line = 16 px, so 16, 32 and 48 CSS px are exact. 24 is used in mid-size tiles.
- Gear slots use the win screen's own pieces (`client/winflow.ts` ICONS), so a drop looks the same in the chest and in Bags.
- The ability, option and Roll icons are still line glyphs: PR #1502 replaces those.

Design calls, open to veto:

- Icons keep their own colours (fire is fire, steel is steel); the tile round them carries the class or rarity colour.
- A medal not earned or a Treasure not found goes grey.
- New pictures where the old line drawing was abstract: Shared Pain is two joined hearts, Off the Leash a snapped chain,
  Tidewalker a boot over a wave, Worrying Edge three cuts, Uncle Glut's Swallowed Ring the ring coming out of the Craw.
- The Flue's medal had no icon of its own and showed the plain medal; it now has the chimney.
