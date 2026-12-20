# Heal aim: the healer taps a friend's row (batch 16 step 5zs part 2, 20 Dec 2026)

Why: the 5zr panel's co-op duo, as the Lumen: "make the healer matter: let me heal a friend". At tier 9-12 every Lumen heal
is a flat number (Radiant Burst 15, Sunlance 15, Sanctuary 2 a tick, Sunmote 1) against friends with 560-645 health, and
Radiant Burst only reaches friends inside its burst. Steve picked "Both" on the 5zs card (20 Dec 23:17Z): party marks
every 21 s (part 1, PR #1497) and this.

## Rule (HEAL_AIM in sim/world.ts; words in AIM_WORDS, client/ui.ts)
- As the Lumen in any party (Fill with bots, co-op host or guest), tap a friend's party row: that friend is **aimed**.
  The row wears a light-green ring and an "Aimed" tag (a green + on portrait phones, so the name keeps its room), and
  a slim line says "Next Radiant Burst heals Bulwark" (Sunlance if that is your Q). Tap the aimed row again: "Heal aim off".
- Your next **Radiant Burst** (or **Sunlance**) also sends a bolt of light to the aimed friend anywhere within your reach
  (500) and heals them **15% of their max health** (Radiant Burst's 15 is 15% of a level-1 hero). Then the aim is spent.
  Sunlance's heal goes to the aimed friend in place of the most hurt hero.
- Until then your Sunmote heals go to the aimed friend first.
- The aim waits while the friend is at full health or out of reach, and goes when they go down.
- The first time a friend's row says "Heal!" to a Lumen, a slim banner says "Tap Bulwark's row / Your next heal flies to
  them" (once a hero, tipsSeen `aimRow`).
- Bots never aim, so every seeded check, gate and bot sim is unchanged.

Design calls open to Steve's veto: 15% (one Q every 4 s on one friend is about 3.75% of their health a second while the
Lumen keeps casting), Lumen only (the Slagbinder's Molten Plating could take the same aim later), the words.

## Plumbing
- `Input.aim` (hero index, -1 off) -> `World.setHealAim` -> `Player.healAim` (sent to guests in the snapshot's player).
- Co-op guest: `{ t: 'aim', hero }` message, used once in the host's next step (client/net/coop.ts).
- Run log (pause/resume): flags `(aim + 2) << 8`; a party only, so a Quick Delve's flags stay at most 255.
- Event `aimHeal` (bolt line + ring, the mote sound; the landing plays the heal cue).

## Checks
- tests/heal-aim-5zs.test.ts: aimed burst heals 15% beyond the burst and is spent; no aim, no heal; the aim waits
  (full, out of reach), goes (tap again, friend down); Lumen only, never herself; a run log replays the tap to the same hash.
- tools/healaim5zs.cjs (390x844 and 320x568, Lumen in a Fill Ashvents t9 party): ALL PASS. Shots in project files
  horders/design/batch16-step5zs-aim/.
