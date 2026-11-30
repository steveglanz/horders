# Blows and steps read (30 Nov 2026)

Steve played the Kiln as the Slagbinder on 30 Nov and said there was little visible swinging or attacking, from him or from the foes, and that moving looked basic for everything. This is step 1 of `docs/art/hd2d-direction.md`.

## What changed (3D view only; the sim is untouched)
- **Walk cycle, all five heroes.** Each hero has 4 stride frames: contact, passing, contact, passing (`STRIDE` in `client/hd2d/art.ts`). The plated classes step their legs. The robed classes show boots under a swaying hem.
  - The frame comes from the distance walked, one stride every 22 world units, so feet don't slide.
  - The body bobs up on the passing frames and leans into the run.
- **Blows in three beats** (`HERO_ANIM` in `client/hd2d/renderer.ts`):
  1. Wind-up: as the next auto-attack comes due, the hero leans back on a new `wind` frame. This lasts 0.12 s, or 0.22 s for the cannon.
  2. Strike: the hero snaps to full reach in 60 ms. The lunge is 0.2 units (it was 0.12).
  3. Settle: a slower ease back over 220 ms.
- **Smears.** A one-draw instanced crescent races round the arc a blow hits:
  - Bulwark: the Shield Sweep arc, warm white. Duskblade: the swing arc, pink.
  - Each swing starts from the other side.
  - The Slagbinder's shot blows a flame cone out of the muzzle. The cannon kicks the body back 0.2 units and tips it.
- **Foes.**
  - A landed FOE_SWING sweeps a red crescent through its own wedge and reach.
  - The lunge now snaps out in the first fifth and eases back. It used to be a soft sine pulse.
  - The wind-up tips the foe back.
  - Walking trash hops and rocks on each step.

## Cost
- The smear mesh draws only while a smear shows: +1 draw.
- The extra hero frames are textures only.
- Draws on the phone shot (`stats().calls`, 430x932): Slagbinder 78 before, 78 after; Bulwark 78 before, 79 after (2 smears showing). The script writes PNGs; they were saved as JPEGs here.

## Shots
`node docs/art/hero-anim/shots.cjs <dist> <outDir> <cls> <before|after>` makes these at 430x932 (iPhone 15 Pro Max CSS size):
- `<cls>-<tag>-blow.jpg`: 8 close-ups 50 ms apart through one blow;
- `<cls>-<tag>-walk.jpg`: 8 close-ups 50 ms apart walking right;
- `<cls>-<tag>-phone.jpg`: the full phone screen mid-fight.

It steps the world by hand with the scene frozen, so the before and after strips show the same sim moments.
