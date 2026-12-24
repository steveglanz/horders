# Real boss doors and iron gates (batch 18 step 1, 23 Dec 2026)

Steve, 23 Dec: "Weird awkward environment details". The boss door was an untextured box, a black panel and a flat red oval, the same everywhere; the gates were solid red bars. `before-after.jpg`: Kiln, Strongroom, Coldmarrow and Foundry, before (top of each pair) and after. `all-places.jpg`: every place's door shut and open, and its gate. `seal-breaks.jpg`: the door part-way open.

- Code: `client/hd2d/bossdoor.ts`, placed by `halls3d.ts`. The arch wears the place's wall and coping textures (`PLACE_LOOK`), so a new place gets a door for free; add its mark (`MARKS`) and its leaves (`LEAF`), or it takes the Kiln's.
- Shut: the seal's mark glows red. Open: the clay disc breaks, each half goes with its leaf, light spills over the sill.
- Gates keep red to the lock, the points and the foot. The red floor band (the 1 s warning) is unchanged.
- The landmark no longer lies in the door's alcove (it stood in the open door's light).
- Draws with 4 heroes at 320x568: at most 82 (the Kiln's gate view), limit 96.

Check: `npm run build && node tools/bossdoor18s1.cjs <out>` (`PLACES= VIEWS= DIST= DSF=2 DRAWS=0`; all 12 places take about 5 minutes, two places under 1).

Gotchas: gaps between arch stones catch the hero's lamp as bright scratches, so the stones touch and differ by tone; the camera sees over the arch, so whatever stands behind it must stay low or be cut off (`vBack` in the leaves' shader).
