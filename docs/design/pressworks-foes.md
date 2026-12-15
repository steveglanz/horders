# The Pressworks' foes (batch 5 step 1)

Design, 15 Dec 2026. Roadmap batch 5 step 1, same pattern as [ashvents-foes.md](ashvents-foes.md) and the CP5 rosters. Steve can veto any name.

## Before

The Pressworks opened at level 12 (batch 4 step 6c) on the old shared packs: `warpack`, `glass`, `wardens`, `riftfall`, `glassSpitters`, `spitters` (openers), `anvilguard`, `bellwarden`, `spitterBrute` (named), `acolytes`, `anvilguard` (hard).

## The roster: four jobs and one twist

world.md: "Cousin Stamp's presses, where the Court's mark is struck." The foes are the clay tools of the presses.

| Job | Foe (id) | Fights as | Answer |
|---|---|---|---|
| Charger | **Mallet** (`mallet`) | the Foundry's Kettle | It shows its lane, then charges down it: step to the side, not back |
| Caster | **Hand Press** (`handPress`) | the Kiln's Crock | Quench its Ground Pound. A big kill: elite bag and the party's free Spark |
| Mender | **Grease Pot** (`greasePot`) | the Kiln's Censer | Break the Pot first: it mends its pack's leader |
| Brute | **Press Weight** (`pressWeight`) | the Kiln's Urn Warden | The tank holds it; walk out of its Weight Drop (red ring) |
| Twist | **Mould** (`mould`), stamps out **Blanks** (`blank`) | the Kiln's Wall Crack and Sherds | Break the Mould first. It stands still (it doesn't spin like the Crack) |

Same stats and moves as the foe each fights as (`LIKE`). The Mould spills Blanks, never Sherds (`SPILLS` in sim/content/enemies.ts).

## The packs

| Id | Name | Foes | Role |
|---|---|---|---|
| weightMallet | Press Weight and Mallet | 1 Press Weight, 1 Mallet | opener |
| twoWeights | Two Press Weights | 2 Press Weights, 1 Mallet | opener |
| mouldMallet | The Mould | 1 Mould, 1 Mallet | opener |
| mouldWeight | The Mould and the Weight | 1 Mould, 1 Press Weight | opener |
| greaseWeight | The Grease Pot | 1 Press Weight, 1 Grease Pot | opener |
| malletsGrease | Mallets and a Grease Pot | 2 Mallets, 1 Grease Pot | opener |
| twoPresses | Two Hand Presses | 2 Hand Presses | named, hard |
| pressAndWeight | Hand Press and Weight | 1 Hand Press, 1 Press Weight | named |
| pressMallet | Hand Press and Mallet | 1 Hand Press, 1 Mallet | named |
| pressGrease | The Hand Press and its Grease Pots | 1 Hand Press, 2 Grease Pots | hard |

A Brood named foe lets out Blanks. The Pressworks has no pack foe to hold back in a reinforce wave (like the Foundry), so its waves roll pincers and rings only. Its job-room runner is still the Hound (open: a Mallet is an elite and too much as a Douser).

**Art (until batch 5 step 4):** the sprite of the foe each fights as, re-glazed seal-wax red (`GLAZE.pressworks` #a0394a, client/reglaze.ts). Sounds: clay.

## Names searched (15 Dec 2026)

warcraft.wiki.gg API, exact title and exact phrase. Hand Press, Grease Pot, Press Weight: no page, 0 hits. Mould: no page, 5 hits (a pot-making kit item and "Krol'dok Moulding" quests, no creature). Mallet: no page; many phrase hits (items like The Harmonic Mallet), no creature. Blank: a page, but it is a removed alpha quest, not a creature. Dropped: Oiler ("Venture Co. Oiler", "Iron Oiler" are WoW foes), Brick (a drogbar NPC), Counterweight (an item page).

## Balance check

tools/group.ts, party bulwark/lumen/duskblade/emberwright, hero-t13 gear (heroes-r2 has nothing past t13), HALLS=1, OMENS=client, average skill, seeds 1-8. Pressworks t15 (the tier a level-12 hero holds in the 6c run): main 2/8, this branch 1/8. Every run on both reaches Cousin Stamp with the whole party at full health; every loss is in his fight (Stamp deaths, 10-35% of him left). So the trash isn't the problem; Cousin Stamp at t15 with t13 gear is. Follow-up step, not done here.
