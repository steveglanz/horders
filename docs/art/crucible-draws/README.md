# Crucible draws and chained strike frames (30 Nov)

Two issues found by the boss pixel-art PRs (#1000 Uncle Glut, #1003 Grandmother Slag), fixed in `client/hd2d/renderer.ts`.

## 1. Grandmother Slag's 100 draws (96 bar)

The 100 at "Ladle Pour lands" (4 heroes, 430x932; 99 at 320x568) was **not the pour's effects**: it is the tick her first
wave of five Slaglings arrives (phase 1 adds, `SLAG.firstAdds` 6 s after she appears, the same tick the pour ends at
10.5 s in `shots.cjs`). Proof: with the five Slaglings moved off screen at that moment the count fell to 82, the same
as before the pour. A per-object count (temporary `onAfterRender`/`onAfterShadow` hooks) showed each trash foe costs 3
draws: its sprite, its sprite's shadow-pass draw, and its red x-ray outline.

Fix: with a party on screen (3+ heroes, each about +7 draws), plain trash (`rank: 'normal'`) casts no sprite shadow. It
keeps its blob shadow, red ring and red outline, so it still reads as a foe (`slaglings-before-after.jpg`: main left,
branch right). Bosses, elites and rares keep their shadows; solo runs keep all. Static per run, so nothing pops.

| 4 heroes | main | this branch |
| --- | --- | --- |
| 430x932, walk / wind / blow | 82 / 84 / 100 | 82 / 84 / 95 |
| 320x568, walk / wind / blow | 80 / 82 / 99 | 80 / 82 / 94 |
| 430x932, 10 Slaglings up (sweep, 18.7 s) | 106 | 96 |

**Still open:** a headless bot raid (crucible t9, 3 seeds, hero-t6) has 5-12 Slaglings alive through much of phase 1.
At 2 draws each now (3 on main), 10+ Slaglings is still at or over 96. The real fix is batching: one atlas per pixel foe
kind and one instanced draw for every foe of that kind (sprite and outline), which would also help every 4-hero pack.

## 2. A chained move hid the first move's blow frame

Uncle Glut's Gorge is followed by a Chomp one tick later, and Grandmother Slag's tank swing winds up within 3 ticks of
Ladle Pour ending. The renderer showed `wind` whenever a cast or swing was winding up, so the first move's `atk` frame
lasted zero frames. Now:

- A cast counts as gone off when its bar ends, **or** when a different cast (or the same one restarted) replaces it with
  no frame between.
- Every pixel foe's blow frame holds for `STRIKE_HOLD` (0.2 s) before the next wind-up pose may show. The sim's
  wind-up, red marks and danger ring are not delayed, only the pose (boss swing wind-up is 0.8 s, so 0.6 s of wind pose
  still shows).

`strike-grandmotherSlag.jpg`, `strike-vorhulm.jpg`: top row main, bottom row this branch; columns are the first cast
winding up, 3 ticks after it goes off (next move already started), and 0.3 s later.

## Tools

- `shots.cjs <dist> <out> <tag>` (= grandmother-slag48's): walk/wind/blow with 4 heroes and draw counts. Env VW/VH.
- `strike.cjs <dist> <out> <tag>` with `BOSS=slag|glut`: the chain shots.
- `sweep.cjs <dist> <out> <tag>`: draws sampled every 6 ticks through her fight, all four heroes on the scene's bots
  (`botAllies(w, 0)`), env SECS. Invulnerable heroes kill few adds, so its later numbers overstate a real fight.
