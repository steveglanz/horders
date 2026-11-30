# 48 px heroes: the Slagbinder (HD-2D step 3, 30 Nov 2026)

Steve's Kiln playtest (30 Nov) said the hero sprites look primitive. This is step 3 of `docs/art/hd2d-direction.md`:
the Slagbinder redrawn as 48 px pixel art with a full set of animation frames. The other four classes follow, one PR each.

## What changed
- **A finer grid, same size in the world.** `HERO48` in `client/hd2d/art.ts`: a 67x61 canvas at 0.024 world units a
  pixel (the 36 px heroes use 0.032), so the figure is exactly as tall on screen as before (camera rule unchanged) but has
  48 pixels top to toe instead of 36.
- **Drawn as shaded pixel volumes.** Each part (pot helm, hopper tank, pauldrons, breastplate, cannon barrel, boots) is
  a ball or cylinder whose pixels each take one tone of a 6-7 step ramp lit from the top left, so it reads as
  hand-shaded pixel art; visor, slag seams, rivets, brass bands, bandolier and hose go on pixel by pixel. No smoothing.
- **New look:** iron pot helm with a brass crest and a glowing visor slit, olive coat (CLOTH), slag hopper on the back
  with a window on the molten slag, a long slag cannon at the hip with a glowing breech window, bell muzzle, brass bands.
- **Frames (22):** idle 4 (breath, flickering slag), walk 6 (feet step by distance walked, body bob in the pixels),
  wind (gun drawn in, slag white-hot), shot 2 (flash and kick, then smoke), settle (a puff), hit, dodge roll 4 (a
  tucked ball, pixel-exact quarter turns), fallen (replaces the squash for a dead Slagbinder).
- **Under the lamp.** The 3D view hangs a point lamp over the hero, so a figure's head gets about 3x the light of its
  feet and the first try blew the helm out to white. `underLamp()` darkens the art's unlit pixels from 55% at the
  top to 100% at the feet.
- **Renderer** (`client/hd2d/renderer.ts`): each art set has its grid (`HERO_SPEC`, default `HERO`); hero plane,
  outline thickness and heroPx follow it. Pose picking uses the extra frames when a set has them (idle0-3 at 4 fps,
  walk0-5, atk0/atk1/settle, roll0-3 while `rollT > 0`, down) and falls back for the 36 px sets. `SIM.rollTime`
  added (tests/hd2dconsts.test.ts checks it against `ROLL.time`).

## Draw cost (hd2d.stats().calls, before -> after)
| Scene | Before | After |
|---|---|---|
| Kiln boss room, Slagbinder, 430x932 | 81 | 81 |
| Kiln map room, 430x932 | 69 | 69 |
| 4 heroes, 320x568 | 91 | 91 |

New frames are only more textures and materials on the same mesh, so no new draws.

## Shots
- `slagbinder-frames.jpg`: every frame on a dark and a warm floor (`node tools/heroframes.cjs out.png sb`, no build).
- `slagbinder-before-after.jpg`: close-up in the Kiln boss room, same sim moment.
- `slagbinder-in-fight.jpg`: the real build: stand and shoot (row 1), walk (row 2), dodge roll (row 3).
- `phone-before.jpg` / `phone-after.jpg`, `party-320x568-before.jpg` / `-after.jpg`.

Re-make: `npm run build && node docs/art/hero48/shots.cjs dist out slagbinder after` (and PARTY=1 VW=320 VH=568).

# The Bulwark at 48 px (HD-2D step 3b, 30 Nov 2026)

`bulwark48()` in `client/hd2d/art.ts`, same grid (`HERO48`), shading and pipeline as the Slagbinder.

- **New look, from the world bible** (docs/design/world.md: the Bulwark is Wick's anvil-smith, iron, "a shield that was
  an anvil's face"): steel plate over a slate-blue tabard (`CLOTH.bulwark`), a flat-topped great helm with a T visor,
  a brass brow band and a slate crest, a **smith's hammer** (was a sword), and an **anvil-face shield**: a dark iron
  slab with the anvil's horn jutting forward at the top, a brass rim, the hardy hole and the ember diamond.
- **Frames (23):** idle 4 (breath, the diamond pulses), walk 6, wind (hammer raised high behind the helm), strike 2
  (slammed down in front past the shield with a glowing face, then the follow-through with sparks), settle, **guard**
  (new: shield up over the face while Parry is held, `holdSlot === 1`, the sim's `shieldRaised`), hit, roll 4 (tucked
  behind the shield), fallen.
- **Under the lamp:** steel is lighter than the gunner's iron, so the steel ramp is darker and `underLamp()` now takes
  the top factor: 0.4 for the Bulwark (0.55 Slagbinder). The first try read nearly white in the Kiln.
- New helpers: `capsule()` (shaded limb or haft), `hammer()`, `anvilShield()`.
- Known gap: the guard frame shows from the local player's `holdSlot`; it isn't in netsync, so co-op guests see
  other Bulwarks' guard only through the sim's own effects.

| Scene (hd2d.stats().calls) | Before | After |
|---|---|---|
| Kiln boss room, Bulwark, 430x932 | 80 | 80 |
| Kiln map room, Bulwark, 430x932 | 70 | 70 |
| 4 heroes, 320x568 | 90 | 90 |

Shots: `bulwark-frames.jpg` (`node tools/heroframes.cjs out.png bw`), `bulwark-before-after.jpg`,
`bulwark-in-fight.jpg` (row 1 stand and swing, row 2 walk then roll), `bulwark-phone-before.jpg` / `-after.jpg`.
Re-make: `npm run build && node docs/art/hero48/shots.cjs dist out bulwark after`.

# The Cutwick at 48 px (HD-2D step 3c, 30 Nov 2026)

`cutwick48()` in `client/hd2d/art.ts` (code id `duskblade`, art key `db`), same grid (`HERO48`), shading and pipeline.

- **New look, from the world bible** (docs/design/world.md: the Cutwick is Wick's lamp-snuffer, works best in the dark
  and from behind, a born thief; material "shears, cloth"): a deep plum hood and cloak (`CLOTH.duskblade`) with the face
  lost in shadow but for two pink eye glints (the class ring colour #ff5fa2), a crimson scarf over the mouth whose tail
  streams behind, a lean leather jerkin, soft strapped boots, **wick shears** in the near hand (were twin daggers) and a
  brass **snuffer bell** on a short rod in the far hand. Lower and slimmer than the Bulwark, so they read apart in silhouette.
- **Frames (22):** idle 4 (breath, scarf stirs, the shears tick open and shut), walk 6, wind (crouch, shears drawn back
  and wide open), strike 2 (the Snip: lunge with the blades snapping shut at full reach with a glint, then the
  follow-through low), settle, hit, roll 4 (tucked in the cloak), fallen.
- **Under the lamp:** top factor 0.45 (0.6 washed the hood pink under the lamp and the Kiln's fire light).
- New helpers: `shears()`, `snuffer()`. The old 36 px `duskblade()` and the `arc` smear are gone (the renderer's
  instanced smear draws the Snip crescent).

| Scene | Before | After |
|---|---|---|
| Kiln boss room, Cutwick, 430x932 | 80 | 80 |
| 4 heroes, 320x568 | 90 | 90 |

Before and after were measured on the same base (#982's branch). After merging main with the Kiln terraces
(#983) the same scenes measure 82 and 92, the same as main alone (82, 92): this PR changes only textures.

Shots: `cutwick-frames.jpg` (`node tools/heroframes.cjs out.png db`), `cutwick-before-after.jpg` (top before, bottom
after: stand and strike, walk, roll in a real Kiln fight), `cutwick-in-fight.jpg`, `cutwick-phone-*.jpg`,
`cutwick-party-320x568-*.jpg`. Re-make: `npm run build && node docs/art/hero48/shots.cjs dist out duskblade after`.
# The Emberwright at 48 px (HD-2D step 3d, 30 Nov 2026)

`emberwright48()` in `client/hd2d/art.ts`, same grid (`HERO48`), shading and pipeline as the Slagbinder and Bulwark.

- **New look, from the world bible** (docs/design/world.md: the Emberwright is Wick's coal-carrier, "carries live fire
  from hearth to hearth, and can throw it", brass tongs and a coal-pan). An amber hooded coat (`CLOTH.emberwright`,
  was a purple wizard robe and pointed hat) under a short mantle, brass goggles and a soot scarf in the hood's shadow,
  a scorched leather apron, soot boots, a coal sack on the back. The near hand holds **brass tongs** up with a live
  coal in them; the far hand carries the **coal-pan** out front, heaped with coals that brighten with the fire.
- **Frames (22):** idle 4 (breath, the coals flicker), walk 6, wind (tongs dipped in the pan, coals flare), strike 2
  (the coal flung forward as a fireball, then the open jaws with sparks), settle (empty tongs come back up), hit,
  roll 4 (tucked round the pan), fallen.
- **Cast flash:** the renderer bursts fire from the tongs on each auto-attack orb (`SMEAR_COL.emberwright`, the same
  instanced smear mesh as the cannon's muzzle burst: +1 draw only while it shows).
- **Amber vs the Kiln's fire light:** the first try (ramp up to #ddae64) washed to light orange on the orange floor.
  The amber ramp now tops out at CLOTH's #c27a2c and `underLamp` top factor is 0.42; apron, sack, scarf and boots are
  soot dark so the figure reads as amber on black. It still reads warmer than the old purple robe; if Steve finds it
  hard to pick out, the next lever is a darker coat with amber only on hood and mantle.
- New helpers: `line1()`, `tongs()`, `coalPan()`. No cast frames yet (the Lumen thread is adding a cast pose in
  renderer.ts; the Emberwright falls back to its strike frames).

| Scene (hd2d.stats().calls) | Before | After |
|---|---|---|
| Kiln boss room, Emberwright, 430x932 | 80 | 80 |
| Kiln map room, Emberwright, 430x932 | 70 | 70 |
| 4 heroes, 320x568 | 91 | 91 |

Shots: `emberwright-frames.jpg` (`node tools/heroframes.cjs out.png ew`), `emberwright-before-after.jpg` (close-up,
same sim moment), `emberwright-in-fight.jpg` (row 1 stand and throw, row 2 walk, row 3 roll),
`emberwright-phone-before-after.jpg`. Re-make: `npm run build && node docs/art/hero48/shots.cjs dist out emberwright after`.

# The Lumen at 48 px (HD-2D step 3e, 30 Nov 2026)

`lumen48()` in `client/hd2d/art.ts` (art key `lu`), same grid (`HERO48`), shading and pipeline. The old 36 px `lumen()` is gone.

- **New look, from the world bible** (docs/design/world.md: the Lumen is Wick's lamp-bearer, "carries the lamp that keeps
  a party alive in the dark", the healer; verb light motes; material "brass lamp, glass; bells and chimes"): a long
  bone-ivory robe (`CLOTH.lumen`) flaring to a brass hem, a soft cowl with a warm face and a brass circlet glint, a
  brass-edged stole and rope belt, and a tall ash staff whose brass crook holds a **lantern** (brass cage, glowing glass
  belly) and two little **bells**. Light motes drift round the lantern. The tall staff and the light at head height give
  it a silhouette none of the other heroes have.
- **Frames (25):** idle 4 (breath, lantern sways and pulses, motes drift), walk 6 (hem swings with the stride), wind
  (staff drawn back, lantern brightens), strike 2 (staff swung forward, the lantern flares with rays, then motes thrown
  ahead), settle, **cast 3** (both hands lift the staff so the lantern rides high, a ring of motes bursts out, it comes
  down), hit, roll 4 (tucked, lantern hugged in, still lit), fallen.
- **Cast frames in the renderer** (first caster on the grid): when an ability goes on cooldown (not the basic attack)
  the hero's `castAt` is set, and a set that has `cast0` shows cast0-2 over `HERO_ANIM.cast` (0.42 s) with no lunge.
  Sets without cast frames keep the strike poses. The Emberwright can opt in by drawing `cast0-2`.
- **Under the lamp:** top factor 0.4 (0.5 washed the cowl and face out in the Kiln).

| Scene | Before | After |
|---|---|---|
| Kiln boss room, Lumen, 430x932 | 81 | 81 |
| 4 heroes, 320x568 | 92 | 92 |

Measured on #984's branch (main + Cutwick) before and after; textures only plus the cast pose pick. After merging main with the Emberwright (#985) the same scenes measure 81 and 92.

Shots: `lumen-frames.jpg` (`node tools/heroframes.cjs out.png lu`), `lumen-before-after.jpg` (top before, bottom after:
stand and strike, walk, roll in a real Kiln fight), `lumen-casts.jpg` (abilities 1-3, three looks each),
`lumen-phone-430x932.jpg`, `lumen-party-320x568.jpg`. Re-make: `npm run build && CAST=1 node docs/art/hero48/shots.cjs dist out lumen after`.

# Emberwright cast frames (30 Nov 2026)

`emberwright48()` now draws **cast0-2**, so the renderer's cast pose (added with the Lumen, `HERO_ANIM.cast` 0.42 s on an
ability going on cooldown) plays for Flame Wave, Blink and Combustion too. 25 frames now.

- **cast0:** crouch a pixel, the coal-pan hauled up to the chest, the tongs raised high over it, coals white-hot.
- **cast1:** the pan heaved up and forward and a fan of flame leaps out of it (`fx: 'wave'`, hottest at the root).
- **cast2:** the pan comes back down, embers falling where the flame went up (`fx: 'embers'`).
- The coal stays pinched in the tongs through the cast: the cast is the pan's fire, the basic blow is the thrown coal.
- No renderer logic change (only a comment). Textures only.

| Scene | Before | After |
|---|---|---|
| 4 heroes, 320x568 (Kiln boss room, Emberwright first) | 93 | 93 |

Shots: `emberwright-cast-frames.jpg` (settle, cast0, cast1, cast2 from `node tools/heroframes.cjs out.png ew`, dark and
Kiln floor), `emberwright-casts.jpg` (top before, bottom after: abilities 1-3 in a real Kiln fight, three looks each).
In that run the Blink press landed on the same tick as an orb, so it showed the strike pose in both (the renderer
keeps the strike when the basic attack fires on the same tick). Re-make: `npm run build && CAST=1 node docs/art/hero48/shots.cjs dist out emberwright after`.
