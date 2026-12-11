# Art for the epic bosses' Fury moves and the Crack (11 Dec 2026)

The epic boss fights (PRs #1037, #1048/#1052, #1053, #1056, #1061, #1066) gave every Fury boss a Crack at each 20% of
health and four Fury moves, all drawn as plain red marks. This adds hand-drawn pixel art in the "fired clay, one hand"
rules (client/propart.ts, glaze ramps of tools/kit/glaze.py, 1 px ink outline on standing pieces):

| Boss | Move | Art |
| --- | --- | --- |
| Kiln Mother | Last Firing | a burning clay pot falls onto its circle, shadow growing |
| Dowager Bellows | Gust, Twin Gust | wind streaks running out along the cone |
| | Vents Flare | a clay vent ring and iron grate that heats up, then flames |
| | Inhale | ash streaks spiralling in to her |
| Glass Heir | Lens Sweep, Twin Beam, Glare Lanes | glare streaks running down the beam |
| Aunt Ebb | Tide Lane | a swell with a foam crest closing in |
| | Flood | the half of the room going under fills with water |
| Iron Uncle | Second Fall, Forge Fury | an anvil drops onto the circle (shadow, fall, floor crack, anvil lies a moment) |
| | Hammer Run | grooves scraped in the floor toward where he lands |
| Cousin Stamp | Afterstroke, Rivet Cross, Through Stamp, Platen Drop | an iron die with a red-hot face drops onto each circle |
| Cousin Fork | Fork Fire, Third Tine | flames lick along each tine |
| | Flame Bridge, Tine Lash | fire rising in the circle |
| (Glass Heir shards, Banked Queen) | | already drawn in #1057 |

**The Crack (every Fury boss):** the floor splits under her (paCrack: ink fissures with hot seams, sherds; grows in the
first 0.3 s, fades in the last 0.5 s), clay shards fly off her (the kill shatter), one white flash, and she reels: rocked
back from the nearest hero and swaying, easing back by the end of the 2 s (GameScene.crackReel through hitFx, drawn
only; the sim is unchanged and a Crack is still not a stun).

## How

- `sim/world.ts`: `Telegraph.art` names the Fury move a mark belongs to (`artMark()` round the existing `addTelegraph`
  calls). Drawn only, no rule reads it; it is in the pool's first entry, so co-op guests get it too.
- `client/GameScene.ts`: `furyMarkArt()` and `crackArt()` put the pieces on the floor layer through `prop()` (now with
  `rot`), the same way #1057 did, so the floor bridge carries them into 3D: **renderer.ts is untouched** (PR #1035) and
  **draw calls are identical to main** in every room.
- Floor-layer depths 1.95 and 1.97 are never carried into 3D (`bridgeFilter`): keep props off them.

## Draws (430x932, before = after)

Solo: Kiln 68, Bellows 68, Heir 63, Ebb 59, Uncle 68, Stamp 66, Fork 63 (marks up); 4 heroes: Bellows 74, Uncle 74,
Stamp 72, Fork 69. All under 96.

## Limits

- The 3D view draws its red marks over the floor, so art inside a mark reads softer than outside it (the dies, anvils and
  flames read best; the wind and inhale streaks are the faintest).
- A falling piece is drawn on the floor layer, so it slides in from behind its circle rather than truly dropping, and a
  hero standing in front isn't hidden by it. Real 3D pieces can come once #1035 lands.

## Pictures

- `before-after-marks.jpg`: each boss's Fury marks, main above, this PR below.
- `before-after-crack.jpg`: each boss half way through a Crack.
- `crack-zoom.jpg`: the floor crack under the Iron Uncle, Aunt Ebb and the Kiln Mother.
- `sheet.png`: every new piece's frames at 6x.

Re-make: `npm run build && node docs/art/fury-art/shots.cjs dist out after [kiln bellows inhale heir ebb uncle stamp fork sheet]`
(env PARTY=1 for 4 heroes, AT for how far through the marks).

## Making the moments unmistakable (playtest 11 Dec: nobody noticed a Crack or Fury)

`client/feel.ts` `FURY_FEEL`: on a Crack, a warm screen flash (`#vignette.crack`), a hard shake (0.75), a 120 ms
hit-stop (solo) and a buzz; the slim warning line under the HUD reads "Cracked! Hit her now · Double damage for 2 s,
then her Fury: <move>". A Fury step that comes without a Crack (the remade Kiln Mother's walk into the kiln) gets a red
pulse, a smaller shake, a buzz and "Fury: <move>". `live-crack.jpg` (made by `live.cjs <dist> <out>`): a real Crack in
the Bellows fight at 60 ms, 0.4 s and 1.2 s; the line shows for about a second and a half.
