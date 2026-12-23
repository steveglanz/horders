# The Coldmarrow (C1, fourth solo dungeon, 21 Nov 2026)

The theme brief is at `/mnt/project-files/horders/design/briefs-c1-c3.md`.

**Setting:** the deep under the Kiln, where the fires went out. It unlocks at tier 10 and is solo friendly. The daily bounty doesn't use it, because `BOUNTY_DUNGEON_IDS` keeps the bounty on the first three dungeons so past and future days don't reshuffle.

## The verb: keep the flame
Each hero carries a **Hearthcoal**. The fields are `Player.coal` (0 to 1), `coalR` (the light radius) and `chill`. All the numbers are in `COLD` in `sim/world.ts`.

- **The coal burns down.** It starts full in every fight and loses 1% a second. Its light shrinks from 170 units to 70 as it dims.
- **Kills feed it.** A frost-touched kill adds 7%. Killing a Snuffer adds 15%, because it carries stolen light.
- **Snuffers drain it.** A Snuffer's touch takes 15%.
- **Chill builds once the coal is out:** one stack every 1.5 s. Each stack slows you 10%. At 5 stacks you're frozen and lose 4% of max health a second.
- **Frost Wardens** take ×1.4 damage inside a coal's light and ×0.4 outside it. Ranged heroes have to bring them in close.
- **Hoarfrost Weaver** casts Frost Lace, a ring at your feet that can be Quenched. If it lands, you take a hit and 2 Chill stacks.

How it differs from the Glarewell: there you hide in fixed shade. Here you carry your own safety and keep it alive.

## Boss: Nhevra, the Cold Hearth (5 600 → 4 400 → 3 400 health in tuning)
| Mechanic | What it does | The answer |
|---|---|---|
| **Snuff** | Every 11 s, a 2.2 s cast that can be Quenched. If it lands, every coal dims by 20%. | Quench it |
| **Snuffer Tide** | Every 24 s, 2 Snuffers come in from the dark | Kill them first: each kill gives 15% back |
| **Long Night** | Every 30 s, a 3 s cast that can't be stopped. Every hero takes 60% of max health × (1 − the warmest coal reaching them) | Keep your coal bright. In co-op, stand in the brightest coal |

Soft enrage at 200 s: the Long Night comes twice as often. Burnout (#73) still applies.


## Co-op: the Long Night huddle (21 Nov 2026)
This was the deferred check of whether the Long Night pulls a party together. It didn't, much.
- **Measure:** `tools/group.ts` now counts, at each Long Night, how many heroes stood in an ally's brighter light (`night` and `nightShared`).
- **Result:** a full party (Bulwark, Lumen, Duskblade, Emberwright), hero-t8-0, tier 10, seeds 1 to 10. Shared light softened 29 of 103 hits (28%), and only by chance. The bots never moved for it, and the damage is a share of max health that only the light reduces.

**The change:**
- **Huddle (sim):** the Long Night hits 15% softer for each other living hero within 110 (up to 3), on top of the light (`COLD.huddleR`, `huddleCut`, `huddleMax`). Solo is unchanged: with nobody near, the factor is 1.
- **Bots:** while the Long Night winds up, a hero whose coal is at least 0.15 dimmer than an ally's runs into that ally's light, if it can get there in time. With no brighter light in reach, it closes on the nearest ally. `NOSHELTER=1` turns this off, for measuring.
- **Banner:** in co-op it says to huddle up in the brightest light.

| Coldmarrow tier 12, seeds 1 to 20, hero-t8-0 | Bots ignore the Long Night | Bots shelter and huddle |
|---|---|---|
| Full party | 3/20 (2/20 before the huddle existed) | 7/20 |
| Emberwright + Lumen | 1/20 (3/20 before the huddle existed) | 2/20 |

With sheltering on, shared light went from 28% to 39% of hits at tier 10, before the huddle was added. A pair gains little, because two heroes can only take 15% off. Four heroes huddled take 45% off.

**Watch item for engineering (group difficulty):** a full party wins the Coldmarrow at tier 10 10/10, even before the huddle. Solo heroes are at 16 to 25 of 40. A solo-friendly dungeon in co-op may want firmer party scaling at its unlock tier. See group-difficulty.md.

## Phase 2: Thin Ice (21 Nov 2026)
At half health (`COLD.phase2`) Nhevra cracks the frozen river. The target frame now reads "Phase 2 of 2" (`BOSS_PHASES` in sim/world.ts). It also fixes the old "Phase 1 of 3" on bosses without phases: Ondrel and Ysmeret now show none.

| Rule | Value |
|---|---|
| Cracks | 2 parallel strips of open water across the arena, 260 apart and centred on Nhevra, at a random angle. The first comes 4 s into the phase, then one every 22 s |
| Warning | 2.5 s of a pale fracture line before the water opens. Open for 9 s |
| Open water | The coal drains 5% a second, Chill builds 2 stacks a second, and it burns 6% of max health a second. Crossing a 68-wide strip at walking speed costs roughly half a second of that |
| Her footing | While a crack is up, Nhevra can't move, so her strip stays between the cracks. While the water is open she takes +25% damage (`thinIceExposed`) |
| Long Night | Every 40 s in phase 2 instead of 30, so Thin Ice takes over as the pressure |

**The verb it adds:** pick your strip. The floor splits into three, and Snuffers and Frost Wardens come at you across it. In co-op, a party split by a crack can't share one coal's light against the Long Night.

**Bots** (sim/bot.ts) keep off a crack, warned or open. During the warning they step toward Nhevra's side, and once the water is open they take the near side. Every class spent about 0.1 to 0.2 s a run in open water (`tools/coldwater.ts`, new).

### Tuning
heroes-r2 hero-t8-0, seeds 1 to 40. "Before" is the skills team's L7 table, which my no-change runs matched.

| Pass | Tier | Emberwright | Duskblade | Bulwark | Lumen |
|---|---|---|---|---|---|
| Before | 9 | 34 | 28 | 36 | 36 |
| Before | 10 | 26 | 28 | 25 | 26 |
| First: every 20 s, open 15 s | 9 | 20 | 12 | 32 | 24 |
| First | 10 | 12 | 5 | 16 | 11 |
| Every 22 s, open 9 s, +25% damage taken, rooted, bots go to her side | 9 | 32 | 24 | 34 | 25 |
| The same | 10 | 25 | 14 | 26 | 17 |
| **Shipped: plus the Long Night every 40 s in phase 2** | 9 | **34** | **27** | **34** | **26** |
| **Shipped** | 10 | **25** | **16** | **25** | **18** |

- In the first pass the bots died to the Long Night, not to the water. The cracks pushed melee away from Nhevra and away from frost-touched kills, so the coal ran dry before the Long Night landed.
- Rooting her was worth 13 against 7 for the Duskblade at tier 10 (seeds 41 to 80).
- The shipped spread is 9 at tier 10 (25 against 16) and 8 at tier 9, inside the L7 ±15. The Coldmarrow isn't gated, but it is the closest check.
- Tier 10 is the unlock tier, and it now sits near the 40 to 60% wall band.
- `tools/contentcheck.ts`: 96 runs, none stuck. The longest Coldmarrow run was 483 s.

**Watch items:**
- The Duskblade at tier 10: 16/40, down from 28. Its losses come from Nhevra's contact hits while it stands on her, plus a low coal at the Long Night. That's for the skills team's melee bot: kill frost-touched adds to keep the coal up.
- The Lumen at tier 9: 26, down from 36. It's a healer, so its fight is longer and sees more cracks.

## The Hearthkeeper set (21 Nov 2026)
Nhevra's head, hands and trinket drops can be Hearthkeeper pieces, the same way the other solo bosses drop their sets (`withSet`, 60% of set-slot drops, never in bounties). The verb is **keep the flame**: keep killing to stay warm. All numbers are in `SET_TUNING` (`hk*`) in `sim/content/sets.ts`.

- **2 pieces:** each kill adds a Warmth, up to 5. Each one gives +2% damage. Without a kill, one fades every 2 s. In the Coldmarrow, kills also feed your Hearthcoal 50% more.
- **3 pieces:** at 5 Warmth you take 8% less damage.

Like the other sets, it works in every dungeon. It is strongest in horde fights and weakest against a lone boss, which is the opposite of the Kilnbreaker.

**Measured** with `SET=hearthkeeper` in `tools/foundry.ts`, heroes-r2 hero-t8-0, Coldmarrow tier 10, seeds 1 to 80, on main 7c1c369 or later (with #124). Wins out of 80, full set against none:

| | Emberwright | Duskblade | Bulwark | Lumen |
|---|---|---|---|---|
| No set | 57 | 54 | 61 | 51 |
| Hearthkeeper (3) | 67 | 56 | 68 | 59 |

That is +1 to +5 wins in 40, inside the range the other sets give (2 to 7 in 40, balance.md). The no-set seeds 1 to 40 match the skills team's L7 table (26, 28, 25, 26).

## Bots
A ranged bot moves close enough to a Frost Warden that the warden's body is inside its coal's light. The bots already Quench Snuff and Frost Lace through the existing interrupt logic.

## Tuning
All runs use tools/foundry.ts with the skills team's heroes-r2 hero-t8-0 and 40 seeds, on main cac46fb plus this PR.

| Class | Tier 9 | Tier 10 |
|---|---|---|
| Emberwright | 29/40 (73%), boss 138 s | 26/40, boss 163 s |
| Duskblade | 27/40 (68%), boss 146 s | 25/40, boss 183 s |
| Bulwark | 34/40 (85%), boss 142 s | 20/40, boss 156 s |
| Lumen | 20/40 (50%), boss 140 s | 12/40, boss 134 s |

Tier 9 plays the role here that tier 7 with hero-t6 plays for the Glarewell: the unlock tier measured with the best hero below it. There are no tier-10 heroes yet.

**How the numbers got here:**
- The first pass lost every run.
  - Openers ran past the coal's 83 s life, because Frost Wardens with 1 500 health take only 40% damage outside the light.
  - The boss fight piled up Snuffers.
- Fixes for the trash:
  - Lower trash health: Rimehound 260, Snuffer 200, Frost Warden 700, Hoarfrost Weaver 700.
  - A slower drain: from 1.2% a second to 1%.
  - A wider minimum light radius: 70 instead of 50.
  - Warmth now reaches a Warden's body, not only its centre.
  - The ranged bot now pulls in.
- After those fixes, the trash was on target, with 24 of 24 runs reaching the boss. The boss still won every time.
- A damage tally showed the Long Night did 3 373 of 3 462 boss-fight damage. The coal only ever went down, because Snuffers were the only thing to feed it.
- Fixes for the boss:
  - A Snuffer kill now feeds 15%.
  - Snuff cut from 25% to 20%.
  - The Tide cut from 3 Snuffers every 20 s to 2 every 24 s.
  - Long Night cut from 70% to 60%.
  - Nhevra's health cut from 5 600 to 4 400.

**Watch items:**
- The Lumen trails the Bulwark by 35 points at tier 9, which is wider than the ±15 target. The Lumen's long solo boss fights are already on the skills team's C5 watch list.
- Boss fights run 134 to 183 s, against the 45 to 120 s target.
- The bots never seek out kills to feed the coal, so a human who does should do better.

`tools/hashcheck.ts` is identical to main. The solo path only changes inside the Coldmarrow.

## Retune: shorter boss fights (21 Nov 2026, later)
On main aeed845, which includes the skills team's second capstones (#86 and #107), Nhevra's fights still ran 135 to 171 s, against the 45 to 120 s target. Her health is now 3 400, down from 4 400. These runs use tools/foundry.ts with heroes-r2 hero-t8-0 and 40 seeds.

| Class | Tier 9 before | Tier 9 after | Tier 10 before | Tier 10 after |
|---|---|---|---|---|
| Emberwright | 30/40, boss 137 s | 34/40, boss 108 s | 24/40, boss 152 s | 26/40, boss 124 s |
| Duskblade | 26/40, 135 s | 28/40, 108 s | 24/40, 171 s | 28/40, 140 s |
| Bulwark | 34/40, 144 s | 36/40, 113 s | 22/40, 156 s | 25/40, 132 s |
| Lumen | 19/40, 143 s | 28/40, 121 s | 12/40, 140 s | 15/40, 123 s |

**What it did:**
- Tier 9 boss fights are now inside the target, and tier 10 fights are close.
- At tier 9, the Lumen's gap to the best class closed from 15 wins to 8.
- At tier 10, the Lumen is still 13 wins behind the Duskblade. That gap is on the skills team's L7 list.

## Crack and Fury (epic bosses step 4, 11 Dec 2026)

The Banked Queen runs the shared BOSS_FURY steps (walk 96, +5% a step; a 2 s Crack at 80/60/40/20% that takes double,
not a stun) and her own move per step, QUEEN_FURY in sim/world.ts (Doc "Boss fights that feel epic", Fury table):

| Step | Move | What it does |
|---|---|---|
| 80% | Coal Brood | every 10 s, 2 coals land 200 px from you (red, 2 s) and each hatches a Snuffer (cap 4 up) |
| 60% | Cold Floor | every 7 s a patch at your feet (1.3 s); caught, +3 Chill (30% slow, never Frozen by itself) |
| 40% | Snuffed Out | every 16 s a 1.5 s cast, then every coal goes out and one gold ring of light lands 170 px from each hero, on her side (3.5 s); stand in it and your coal is full again |
| 20% | All Flare | every 9 s, 6 coals in a ring 110 px round you and one under you flare at once (1.5 s); step into a gap |

Her Snuff timer shrinks 10% a step; a Crack cancels her cast and pushes Snuff/Long Night back past it. Health share
BOSS_FURY.hp.nhevra 1.2. Names searched on wowhead/warcraft.wiki.gg (no clash; "Rime" and our own "Banked Coal" for
Uncle Glut were avoided). Bots walk to the ring (queenRing, sim/bot.ts) but often get pulled off it by a roll or a step.

Grid (20 seeds 1-20, average skill, heroes-r2 gear, boss fight s, median main -> new): C10 hero-t10 Ember 48/60,
Cutwick 36/40, Bulwark 28/27, Lumen 52/49, Slag 46/51; C13 hero-t13 43/45, 31/32, 31/34, 52/49, 40/42. Wins 20/20 in
every cell on both. CHECK=1 coldmarrow gate pass. Open: her fights stay 25-60 s at these tiers (under the Doc's 60-90 s,
as on main); the coals, frost patches and ring are drawn only as telegraphs (art is a visuals item).

## Open water you can see (batch 16 step 5zzzzn, 23 Dec 2026)

A small-phone tester lost 140 health to "Open water!" with no water in sight. Looked at in 3D at 320 and 430: half way
through its 9 s the water did read. Two other things hid it.

- **It faded while it still burned.** The picture went from full to nothing over the last 1.2 s; the hurt did not. The
  tester's shot is from about there. Now it is drawn whole until the moment it stops burning.
- **Her frost covered it.** Open water fills Chill, and at Frozen the screen pulsed nearly white. The pulse now stops at
  0.5 (was 0.8), and the frost at the screen's rim is thinner. It still says Frozen.

Also: the edges are thicker, with a dark rim outside and teeth of ice inside, so it is a shape and not only a colour; the
warning strip has a clear edge. Same width, timing and damage; nothing in sim/ changed. Draw calls 40-43 in the check, as before.

Check: `npm run build && node tools/openwater5zzzzn.cjs <out>` (about a minute; `DIST=` for another build). It reads the
light of water, edge and floor off the screenshot. Main fails 22 of 32 cases (0.1 s before the end: 1 of 36 places at
320); now all 32 pass. It leaves out the outer eighth of the screen, where the frost is meant to be thick and still hides
some water. Pictures: docs/art/open-water/. **Not checked:** a tester's word; the next panel (5zzzzt) has this fight.
