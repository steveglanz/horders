# Find the Emberwright on gold (batch 17 step 11o, 23 Dec 2026)

Two testers in two rounds lost the 3D Emberwright: a pale gold shape in its own glow, on the Strongroom's gold and the
Pressworks' pale floor. The robe is gold on purpose and stays. The shots showed three causes, all in client/hd2d/renderer.ts:

- **The full-power glow** (you stand still, your shots hit hardest) had a white-hot core and a wide pale halo, brighter than
  the figure in it. It is now a ring in the class colour round the feet ring, clear in the middle. Lumen and Slagbinder too.
- **No line round the figure.** Your own hero, any class, now has a dark line. It is the green line of batch 16 step 5zzf in
  ink: under other bodies it still turns green. It follows whatever figure is drawn, so a new mage keeps it.
- **Your green ring** bloomed over your feet in every place but the Kiln. Same green, same width, no bloom.

`<place>-<room|boss>.jpg`: before and after walking, then before and after standing still.
Check: `npm run build && node tools/findhero17s11o.cjs <out>` (about a minute and a half). It measures how much of the figure's
edge stands off what is behind it, or has a line that does. 430x932, before / now:

| | Strongroom room | Strongroom boss | Pressworks room | Pressworks boss | Kiln room | Kiln boss |
|---|---|---|---|---|---|---|
| walking | 91 / 98% | 79 / 99% | 74 / 97% | 92 / 100% | 100 / 99% | 98 / 99% |
| standing still | 95 / 99% | 79 / 99% | 52 / 99% | 84 / 99% | 73 / 99% | 93 / 99% |

320x568: 97% or more everywhere. Draws: one more, 72 at most here of 96. The testers were not re-run.
Not changed: on a room's landmark (the Strongroom's coffer) the full-power glow lies under the landmark, so it can't be seen there.
