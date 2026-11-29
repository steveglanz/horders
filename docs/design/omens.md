# The 8 Omens (Checkpoint 5)

Design, 29 Nov 2026. Checkpoint 5 asks for "8 Omens" and "tiers 1 to 10 with a rule from tier 3" ([vision/vision.md](vision/vision.md) section 9; [roadmap.md](roadmap.md) keeps the cap at 15). This page is the Omen half and the plan for the tier half. The first five Omens are roadmap R3 ([roadmap.md](roadmap.md#r3-tier-modifiers-omens)); this pass adds three, so the set reaches the launch count of 8 (vision section 5, "Launch content counts").

Steve can veto any name; design then brings one searched alternative. Work doesn't wait.

## The rule for an Omen

An Omen is a rule the Court sets for the week (world.md, "Omens"). It has to:

1. **Ask for one reaction the others don't**, nameable in a short tip. An Omen that is only "more health" or "more damage" is not an Omen.
2. **Be seen before it hurts.** Anything that can hit you is drawn first, at least 0.8 s ahead (fight budgets, warning time).
3. **Never touch a boss's own health or death**, and never heal or shield a boss (R3 fairness rules, 21 Nov).
4. **Leave the place alone.** It changes how foes behave, never which foes a place has (CP5: no two places share a trash list).
5. **Be data.** Every number lives in `OMEN_TUNING` (sim/content/omens.ts).

## The eight

| Omen | What it does | Tip (the reaction) | Built |
|---|---|---|---|
| Kindled Dead | Elites burst into a fire circle where they die | Step away after a kill | R3 |
| Shared Pain | When an elite dies, the other elites heal 15% (never a boss) | Wear packs down together | R3 |
| Quickened | Foe casts are 30% faster | Quench sooner | R3 |
| Warded | The first time a foe drops below half, it gains a 20% shield | Save a big hit for the shield | R3 |
| Volatile Ground | Every 15 s the ground erupts under you | Keep moving | R3 |
| **Twice Fired** *(new)* | Every red circle a foe casts bursts again a second later, at 60% | Don't step back in | this PR |
| **Close Ranks** *(new)* | While an elite lives, the plain foes with it take half damage. Bosses are not shielded | Break the elite first | this PR |
| **Off the Leash** *(new)* | Every foe that chases you can lunge down a red lane, not only the pack hunters | Roll off the red lane | this PR |

Why these three: the first five ask you to step away, spread damage, Quench, time a burst and keep moving. None of them asks you to **read the floor after a hit** (Twice Fired: the safe spot is the one that just burst, until it bursts again), to **pick a target** (Close Ranks: the elite first, the opposite pull to Shared Pain), or to **use the dodge roll** on purpose (Off the Leash: the CP2 verb every class has). Each uses a system the bots and the client already know: telegraph circles, the glance hit, and the FOE_AI lunge lane. So there is no new art, no new sound and no bot change.

### As built (29 Nov 2026)

- **Twice Fired** (`World.twiceFired`, called from both telegraph loops). A `hit` circle owned by a living foe bursts again at the same spot `twiceDelay` (1 s) after it lands, for `twiceDamage` (0.6) of its damage, owned by the same foe (a Quench or a kill still takes it away, and the loss screen names the foe). The second burst has `Telegraph.echo` set and never fires a third time. Not touched: soak circles, blooms, cones, a dead foe's leftovers, and rings drawn by hazards or other Omens.
- **Close Ranks** (`World.ranksClosed`, set each tick in `runOmens`; applied in `damageEnemy`). While any elite or named foe that is not a boss lives, plain foes take `closeRanksTaken` (0.5) damage and the hit shows as a glance, the same feedback as the Platter's shield. Elites, named foes and bosses take full damage. In a boss fight it only shields the boss's plain adds, and only while one of her elite adds lives.
- **Off the Leash** (FOE_AI). Every foe that chases (not in `FOE_AI_OWN_MOVE`, not a boss) uses the lunge the Hounds have: a red lane for `FOE_AI.lungeWind`, then a dash. The existing cap of 2 lunges at once still holds, so the floor stays readable on a phone. The opening never has Omens.
- Icons in `OMEN_ICON` (client/icons.ts): two rings, a shield with two small foes, a dash arrow.
- `tools/matrix.ts` takes `OMENS=` (ids, `none` or `rotate`) to force Omens in a grid.

### What changes beside the fights

- **The weekly rotation** shuffles 8 ids now, so every week's order changes once from this merge (it is a fixed shuffle seeded by the week). Tier 3 still takes the first one, tier 6 the first two, tier 10 the first three.
- **Delver's Keys** add one Omen every 2 key levels up to all of them: that is 8 now, reached at key +12 on tier 6 (2 + 6; keys.md). Loot luck still grows by 8% per Omen.
- **The daily bounty's twist** picks from all 8, so today's twist may change once. The bounty is replaced by Quick Delve at CP6.
- **The world boss Omen** stays on the first five: the server checks the id (supabase/migrations/0003), and adding the new three there needs a migration with Steve's yes. Not needed for launch, since seasons and the world boss are off at launch.

## Grid (29 Nov 2026, seeds 1-6, average skill, `tools/matrix.ts`)

Each new Omen forced on its own against no Omens, Kiln tier 1 and Foundry tier 4, all five classes. A flag, not a verdict (6 seeds); the gate's rotating-Omen check on all six places is in the PR.

Wins of 6 per class (Emberwright, Cutwick, Bulwark, Lumen, Slagbinder); boss median range in seconds; health lost per run as a share of max health, averaged over classes; how often the Omen acted per run (second bursts, glanced hits, or lunges by foes that are not pack hunters).

| Place | Omen | Wins | Boss median (s) | Health lost per run | Acted per run |
|---|---|---|---|---|---|
| Kiln t1 | none | 6 6 6 6 6 | 61-76 | 19% | - |
| Kiln t1 | Twice Fired | 6 6 6 6 6 | 56-78 | 17% | 0.3-4.8 |
| Kiln t1 | Close Ranks | 5 6 6 6 6 | 61-82 | 27% | 0.7-17 |
| Kiln t1 | Off the Leash | 6 6 6 6 6 | 62-74 | 22% | 1.2-7.0 |
| Foundry t4 | none | 6 6 6 6 6 | 42-64 | 28% | - |
| Foundry t4 | Twice Fired | 6 6 6 6 6 | 45-66 | 30% | 1.8-12.7 |
| Foundry t4 | Close Ranks | 6 6 6 6 6 | 42-64 | 29% | 4.7-26 |
| Foundry t4 | Off the Leash | 5 6 6 6 6 | 45-59 | 35% | 1.2-6.5 |

**Reading.** Each Omen fires in every cell and costs a little health or a run, none ends runs on its own (the R3 target in balance.md: "costs a few wins or a clear chunk of health"). No fight median goes over its ceiling (30 / 45 / 90 s). Close Ranks' count includes the Platter's own glances in the Foundry, so it overstates there; its Foundry medians didn't move on these seeds, and why (few elites in tier 4 packs, or the elite dying first anyway) is not checked yet. The Slagbinder meets them least (0.3 to 4.7 per run). On 6 seeds these are flags; nothing here asks for a retune.

**Gate (`CHECK=1 npx tsx tools/matrix.ts`, all six places, rotating Omens):** pass. The 8-Omen shuffle moves which Omens each seed gets, and no cell broke a rule (output in /mnt/project-files/horders/design/omens/gate-29nov.txt). Scripts and raw output: /mnt/project-files/horders/design/omens/.

## Tiers: a rule from tier 3 (the plan, not built yet)

The plan of record keeps 15 tiers and says that from tier 3 each tier adds a rule, "an Omen or a new behaviour", and number growth per tier is halved (roadmap, "What changes"). Today a tier adds foe health x1.22 and damage x1.12 (sim/world.ts `tierHp`, `tierDamage`) and an Omen at tiers 3, 6 and 10 (`omenCount`). So 10 of the 13 steps from tier 3 add only numbers.

Proposal for the next step, to be measured before it is built:

- **Omens take the steps at tiers 3, 6, 9 and 12** (1, 2, 3, 4 Omens). With 8 Omens, a tier 12 week still leaves 4 unseen, so the ladder keeps changing week to week.
- **The tiers in between add one fixed behaviour each**, the same every week, named on the tier row so the player knows what the next tier asks. Candidates, each from systems that exist today: elites in every pack (t4), the boss uses its second stage's attack in stage one (t5), named foes bring a plain pack (t7), packs come one foe denser (t8), casts can't be Quenched in the first half second (t10), the fork's easy room is gone (t11), and so on up to 15.
- **Number growth halved:** about x1.10 health and x1.06 damage per tier. This moves every gear file (tools/heroes, heroes-r2) and the loot curve, so it goes with the tier pass and a full matrix, not with Omens.

That pass is its own thread: a spec of the in-between rules with one grid per rule, then the build.
