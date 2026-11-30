# HD-2D direction (30 Nov 2026)

## The verdict
Steve played a Kiln delve as the Slagbinder on 30 Nov 2026. He liked how much more it feels like WoW, but:
- the 2D-in-3D look (Octopath Traveler's "HD-2D") isn't there yet;
- hero and foe sprites still look primitive;
- moving looks basic for everything;
- there is little visible swinging or attacking, from him or from the foes.

This counts as the look test verdict that visuals queue items 3-4 were waiting on. The answer is "keep 3D, but push much harder toward HD-2D".

## What HD-2D is made of
In Octopath Traveler, the 3D map is a diorama, the play is 2D, and the stairs and ledges are there for the look, not the rules. It rests on five things:
1. **Pixel sprites with many frames.** Small figures, but every action has its own frames: idle breathing, a walk cycle, a wind-up, the strike, the recovery.
2. **One texel grid.** The sprites and the world's textures share the same chunky pixel size, with no smoothing, so it all reads as one made thing.
3. **Strong depth of field.** A tilt-shift that blurs the top and bottom of the screen hard, which turns the room into a miniature.
4. **Real light.** Fire and lamps light the sprites. Shadows fall on the floor. Bloom shows only on light sources, with haze in the shafts of light.
5. **Verticality and framing.** Steps, ledges, raised daises and pits, plus dark, blurred things in the foreground (arches, pillars, chains) along the bottom edge of the screen.

## Where we stand (checked in the code, 30 Nov)
- **Heroes** (`client/hd2d/art.ts`) are pixel art about 32x40 px. Before this PR each had only 2 poses (idle and attack) plus a hit flash.
- **Foes** (`client/textures.ts`) are smooth canvas drawings at 2x with 4 frames. So the screen mixes two art styles: chunky pixel heroes next to smooth vector foes. You can see this in `hero-anim/*-phone.jpg`.
- **The tilt-shift** was softened to 0.9 (renderer.ts, "a strong tilt-shift blurred heroes near the screen edges"). Today it barely shows.
- **Rooms** are flat floors with props against the back wall. There are no level changes and nothing in the foreground.
- **The warm Kiln light** washes the hero into one orange shape (see the Slagbinder strips).

## The direction
**A. Sprites: one pixel grid for everything.**
- Heroes drawn at about 48 px tall (up from about 36), with a 1 px dark outline, 3-tone shading lit from the top left, and each class's cloth colour from `style.ts` CLOTH.
- Trash foes on the same texel size (24-48 px), elites at 48-64 px, bosses at 96-128 px. Everything nearest-filtered.
- Keep the code-drawn pipeline (Pix/finalize in art.ts). Vision v2 rules out AI image generators for shipped art, and that stays.

**B. Animation sets.**

| Who | Set (frames) |
|---|---|
| Heroes | idle 4, walk 6, wind-up 1, strike 2 + smear, settle 1, cast 3, hit 1, roll 4, death 4 |
| Foes | walk 4, wind-up 2, strike 2 + red smear, hit 1, death into shards (already built) |

Motion rules live in `HERO_ANIM`:
- The wind-up is slow and the strike is fast: about 60 ms out, then about 220 ms back.
- Feet step by the distance walked, so they never slide.
- Bob on the passing frames, and lean into a run.

**C. Light and depth.**
- Bring the tilt-shift back up, but only in bands at the top and bottom 30% of the screen, so heroes in the middle stay sharp.
- Fire point lights that tint the sprites.
- Rim light on the hero so it separates from the warm floor.
- Dust motes in the light shafts.

**D. Verticality.**
- Each Halls room gets one level change: a raised dais with steps, a ledge along the back wall, or a pit.
- Each room gets a dark, blurred foreground piece along the bottom edge.
- Doorways get tall arches.
- The sim stays flat, as in Octopath's towns. Height is for the look only.
- Every new piece is measured against the 96 draw cost bar, with 4 heroes.

## Order (one PR each, visuals queue)
1. ✅ (this PR) **Blows and steps read:** a walk cycle for all five heroes, 3-beat blows (wind-up, strike, settle), smears through melee arcs, the cannon's muzzle blast and kick, and foe strikes that snap with a red smear and waddle as they walk. Shots in `hero-anim/`.
2. ✅ (part, 30 Nov, `kiln-light/`) **Kiln light and depth pass:** banded tilt-shift and a rim light on heroes done, and heroes keep their own colours under the fire light. Step 2b (30 Nov, `kiln-foreground/`): a dark foreground occluder strip along the bottom of the screen and fire light on hero and foe edges, both in the Kiln.
3. ✅ (Slagbinder, 30 Nov, `hero48/`) **Hero sprite pass at 48 px**, with full animation sets. The Slagbinder goes first (Steve's class), then the other four. Done for the Slagbinder: `slagbinder48()` in art.ts, `HERO48` grid (67x61 canvas, 0.024 world units a pixel, so the same size in the world as the 36 px heroes), shaded pixel volumes from a top-left light, idle 4, walk 6, wind, shot 2, settle, hit, roll 4, fallen. Bulwark done 30 Nov (`bulwark48()`, smith's hammer, anvil-face shield, guard frame for Parry). Emberwright done 30 Nov (`emberwright48()`, coal-carrier: amber hood, brass goggles, brass tongs with a live coal, a coal-pan; fire burst from the tongs on each orb). Cutwick done 30 Nov (#984). Lumen done 30 Nov (`lumen48()`, lamp-bearer: ivory robe and cowl, ash staff with a brass lantern and bells, light motes; first set with cast frames cast0-2, which the renderer shows for `HERO_ANIM.cast` after an ability). All five heroes are on the 48 px grid. Still to do: cast frames for the Emberwright (draw `cast0-2`; the renderer already picks them).
4. (part, 30 Nov, `kiln-foes48/`) **Kiln foes as pixel art** on the same grid: Hound, Urn Warden and Spout done (walk 4, wind-up, blow; `client/hd2d/foes48.ts`); Crock, Censer, Wall Crack and Sherds next.
5. ✅ (30 Nov, `kiln-verticality/`) **Kiln verticality:** the boss room's kilns stand on a raised firing terrace with two stairs climbing to it over the lava either side of the great kiln (her dais); map rooms' far walls became a back ledge with one stair per room (0 extra draws). The entrance arch was left out: from this camera it would hide the fight or the corridor behind it.
6. Then the other places, one PR each. Wrackline done (30 Nov, `wrackline-hd2d/`: quay-edge strip with bollard, keel-up rowboat and anchor, amber dock lanterns and a mast lantern light the sprites, a stone quay with landing steps under the hauled-up wreck, ledges; the wreck merged so the boss room fell from 77-82 to 67-69 with 4 heroes). Coldmarrow done (30 Nov, `coldmarrow-hd2d/`: frozen strip, each hero's coal lights the sprites, frost shelf, ledges; sleeping foes' rings instanced, a map room fell from 101 to 78). Foundry done (30 Nov, `foundry-hd2d/`): its own foreground strip (fallen pipes, valve wheel, sunken boiler), teal lamp light on sprites from its gauges and wall lamps, a boiler gantry with stairs in the boss room, back ledges on the map; boilers merged per material so the boss room fell from 91-94 to 75-76 draws with 4 heroes. Glarewell done (30 Nov, `glarewell-hd2d/`): its own strip (pillar stumps, toppled telescope, lens frame, crystal shards), the great lens's pale gold glare and the pale wall lamps light sprites, a viewing gallery with stairs out of the void, back ledges on the map; its brass merged so the boss room is 1-3 draws cheaper. Next: Hammerdeep.
