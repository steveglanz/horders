# The heroes' own moves (23 Dec 2026)

Steve, 23 Dec: "Do enemies have more and better animations than our heroes?" Counted from the frames the 3D view really
draws: heroes have 19 to 38 different drawings each, ordinary foes 8 to 30 (middle 15), bosses 8 to 28. So not more, but
the heroes were missing moves: the dodge replayed the walk on all five, and every ability button replayed the basic
attack on all but the Lumen. The Slagbinder's outline changed 6% a step, against about 40% for the other walkers.

- `tools/kit/heromoves.py` makes the missing frames from the artists' own pixels in `client/hd2d/kitkiln.ts`: a frame is
  cut into parts, the parts are turned and moved, and the ink line is closed. A few small shapes are new pixels: a thrown
  arm, a drawn blade, the swing strokes. No pack files are needed. Output: `client/hd2d/heromoves.ts`.
- `client/hd2d/moves.ts` says which move each button plays and for how long, and what each ability option plays.
- Bulwark, Cutwick, Slagbinder: a dodge roll and a move for Q, E, R and F. Lumen: the roll (it had a cast already).
  Slagbinder: a walk with the gun down. The Emberwright is untouched until Steve picks its new look.
- A replaced hero model only needs its row in heromoves.py redone; the renderer falls back to the basic attack and
  the set's own roll frames when a move has no frames.
- Check: `npm run build && node tools/heromoves.cjs <out>` films each hero in a Kiln fight and fails if a move's frames
  never show.
