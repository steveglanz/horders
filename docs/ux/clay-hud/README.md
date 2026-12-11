# Clay glaze UI, screen group 2: in-run HUD, action bar, banners, pause, Spark draft

Follows group 1 (`docs/ux/clay-hub`, PR #1082) and the art direction "fired clay, one hand" (teams/visuals.md item 9).

- Same file, `client/clay.css`, new section at the end. The glaze ramps now reach `#hud`, `#actionbar`, `#banner`, `#pause`, `#draft` and the Halls map button; the old tokens (`--gold`, `--ember`, `--xp`, `--panel`) are re-pointed only in the menus, pause and draft.
- The HUD sits over the 3D fight, so every signal colour is unchanged: health red, XP celadon, cast gold, Interrupt blue with its dashed edge, danger red on the target bar, rarity on toasts, class colours on party frames and the rank colour on the target frame.
- What changed is the frames: square tiles with a 2 px ink outline, a 1 px bevel, hard 2 px drop shadows; bars are flat ink wells with a lit lip, body and foot in their own colour; text shadows are hard 1 px ink steps. No blur and no glow: the ready-to-Interrupt ability and the kick cast bar get a hard blue ring (the cast bar's ring still beats) instead of a glow.
- Pause and draft panels are the same ink slab as the hub's sheets; Resume is the clay slab button; Spark cards keep their branch colour as a 4 px top rule and get a 2 px inner ring when hovered or held.
- Not in this pass: the end screens (#end, the phone UI fixes thread is still editing them) and the opening (#wake) / loading card.

Shots: `before-after.jpg` (iPhone 15 Pro Max, 430x932) and `before-after-320.jpg` (320x568). Top row main, bottom row this PR: a fight (target frame with a cast, party frames, loot toast, action bar), a banner, pause, the Spark draft. All six shots in `after/` and `after-320/`.
The fight is frozen and its nearest foe dressed as a casting elite so the frames show (see the top of `shots.cjs`).
Re-run: `npx vite build && node docs/ux/clay-hud/shots.cjs <outDir>` (`VW=320 VH=568` for the small phone).
