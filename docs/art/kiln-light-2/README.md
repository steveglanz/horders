# Kiln light 2 (11 Dec 2026, art direction "fired clay, one hand", PR2)

Rules 5 and 6 of the art direction (https://claude.ai/artifact/6kZ7w9bZuDHMPU7m651miZ): a cool dim ambient with
warm pools only at fires, no full-screen grade; thin rings and dithered contact shadows. Kiln only (map and boss room).

- Dropped the round 4 "WoW grade" (saturation x1.22, lifted mids) from the Kiln's post pass.
- Map: key light `#ffbe80` x3.2 -> neutral `#d4d2dc` x1.7, hemi cooler; the light that follows just ahead of the hero
  is cool and dim (`KILN_LIGHT.follow`); the room's back light (its fire) stays warm. The lamp over the hero is cool.
- Boss room: key and hemi neutral; the kiln mouth and braziers keep their warm light.
- Hero ring thin (0.455-0.5), no filled green disc (one draw less); foe rings 0.87-1 (were 0.76-1).
- Blob shadows: 16 texel dithered disc, nearest filtered (`ditherDotCanvas`).

Draws (430x932, `docs/art/kiln-glaze/shots.cjs`, DSF 1): map room 1, 4 heroes + 8 foes 80 -> 78; boss room 62 -> 61.
Shots: before-after-map1.jpg (party + foes), before-after-boss.jpg. Constants: `KILN_LIGHT`, `KILN_RING` in
client/hd2d/renderer.ts.
