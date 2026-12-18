# Every foe flinches when hit (batch 14 fix 6c, 18 Dec 2026)

Polish bar P4 asked for every foe's full frame set. 59 of 74 pixel sets had drawn hit frames; 15 did not (Wall Crack,
Sherds, the Taster, Twin Lamp, Court Seal, Bilge Pot, Andiron, Anvil Guard, Scrap Bin, Iron Uncle, Smoker, Cousin
Stamp, Grandmother Slag's raid set, Slaglings, and the Craw), so they only blinked white for 70-80 ms while their
neighbours flinched for 0.22 s. The Furnace Regent's two sets and four others had no idle, so standing bosses walked
on the spot.

**The call (Steve may veto):** the white flash alone is not enough, because it is the only foe reaction that differs
from set to set. Every set gets a hit. Death stays the clay shatter for every foe (fired clay breaks), and P4 in
docs/design/polish.md now says so.

**How:** `client/hd2d/framefill.ts` runs once over the renderer's sets. A set with no `hit0` gets `hit0` (full lean)
and `hit1` (half), made from its own standing frame the way the heroes' hit frame is (`hitOf` in art.ts): each row
moves back a whole texel per step up from the feet, so the pixels stay the set's own, at least 4 texels at the top so
small foes show it. The frame widens on both sides instead of clipping, so the body keeps its place and texel size.
Foes that never move (Wall Crack, Court Seal, Scrap Bin, Craw) shudder back and forth instead. A standing set with no
idle gets a four-beat breath (upper body down one texel and back). Sets with drawn frames are untouched.

- `sets.jpg`, `bosses.jpg`: each filled set: standing frame, hit0, hit1, idle1, then its wind and atk.
- Remake: `ZOOM=4 node docs/art/foe-hit-frames/shots.cjs out.png rift,ashling,ashmaw` (no build).
- Check: `LIST=1 node tools/foeframes.cjs /tmp/f.png` prints every set's frames after the fill: 74 of 74 have `hit0`.
- Draws: frames are textures only. Kiln trash room 71 and Hammerdeep trash room 73 at 390x844, the same as the
  batch 14 step 6 table.
