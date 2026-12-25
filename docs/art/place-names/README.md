# Name the place from one picture (batch 6 step 7, 15 Dec 2026)

Checkpoint 5's last gate: "a cold tester names each place from one screenshot", tried first with the AI panel.
Report: project files `horders/playtesters/reports/2026-12-15-places/` (SUMMARY.md, the four tester reports, QUESTION.md, KEY.md, shots/).

- `sheet-trash.jpg`, `sheet-boss.jpg`: the 24 shots (390x844, 3D, HUD hidden). Order Kiln, Foundry, Glarewell, Coldmarrow, Wrackline, Hammerdeep / Ashvents, Pressworks, Crucible, Strongroom, Smeltery, Flue.
- Result: 9 of 12 places named by 3 of 4 testers on both shots; the Ashvents, Crucible and Smeltery miss. Fix steps 7a-7c in docs/design/roadmap.md (batch 6).
- Draws (`hd2d.stats().calls`, 390x844): trash rooms 62-76, boss rooms 61-80 (4 heroes in group places and raids). No game code changed.

Re-make: `npm run build && OUT=/tmp/pn/raw bash docs/art/place-names/run.sh` (about 3 minutes, 3 browsers at once), then shuffle the 24 PNGs into P01-P24 and keep the key away from the testers.

**Re-run 15 Dec 2026 (after 7a-7c, main b671e7c):** testers told places may repeat. 6 of 12 pass on both shots; Kiln, Ashvents, Crucible, Smeltery (read as Pressworks), Flue and the Foundry boss room fail. Fix steps 7d-7h in docs/design/roadmap.md. Report: project files `horders/playtesters/reports/2026-12-15-places-rerun/`. run.sh has `cd /home/user/horders` at the top: change it if the repo is elsewhere.

**Second re-run 16 Dec 2026 (after 7d-7h, main 1c65ea9):** 4 of 12 pass on both shots; Smeltery (read as Hammerdeep), Crucible, Flue boss room, Ashvents and Kiln fail. Fix steps 7i-7l in docs/design/roadmap.md. Report: project files `horders/playtesters/reports/2026-12-16-places-rerun2/`.

**Third re-run, 6 testers, 16 Dec 2026 (after 7i-7l: main 6cb1df3 + #1269 merged in):** 9 of 12 pass on both shots (pass = 4 of 6); Crucible boss, Smeltery boss and the Flue fail. Fix steps 7m-7o in docs/design/roadmap.md.  Report: project files `horders/playtesters/reports/2026-12-16-places-rerun3/`.

**Fourth re-run, 6 testers, 16 Dec 2026 (after 7m-7o, main 9de3ae7):** 10 of 12 pass on both shots. Crucible and Smeltery boss rooms now pass (5/6 each); the Flue and the Glarewell fail (3/6 each, both shots) because the Flue's white daylight shaft reads as the Glarewell's glare and three testers swapped the two. Fix step 7p in docs/design/roadmap.md. The sheets here are this run's. Report: project files `horders/playtesters/reports/2026-12-16-places-rerun4/`.
- Fix 1a (16 Dec 2026): the Crucible boss room has one great brimming pot; boss-room re-run 6: Crucible 6/6, Kiln 5/6, Smeltery boss 4/6 (watch). Report project files horders/playtesters/reports/2026-12-16-places-rerun6/.
- 25 Dec 2026 (batch 16 step 5zzzzzl, main + #1706): 140 of 144. The Ashvents, its cones now at the walls, 6/6 on both shots. Only the Flue's fight room misses (2/6), in a picture with no foe and the hero behind the chimney; the raids' and group places' map shots often have no foe now, so move the spot before judging those. shots.cjs takes the first card itself (map runs open on a pick). Report: project files horders/playtesters/reports/2026-12-25-batch16-5zzzzzl/.
