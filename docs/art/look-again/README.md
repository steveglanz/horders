# Look again: three fresh testers (batch 18 step 7, 24 Dec 2026)

**Answer: better, not finished.** All three said people who care made the town and the writing, and all three scored the look 6 of 10 overall. What still pulls it down is the reward screen, the boss-room floors, a few flat props, the melee swoosh, and two boss models. Pictures: `what-is-left.jpg`.

**Set-up.** Main 4774b71, 390x844, 3D: first room, a harder fight and the boss in all 12 places, 40 menu, HUD and end-screen pictures, the town over 2.4 s and a boss fight. Three AI testers (a casual phone player, an action roguelike fan, a pixel artist; Sonnet), each alone, told nothing about the earlier audit. Reports, sheets and scripts: project files `horders/playtesters/reports/2026-12-24-look-again/`.

| Look of | Casual | Roguelike fan | Pixel artist |
|---|---|---|---|
| Places | 7 | 7 | 6 |
| Menus | 6 | 7 | 6 |
| Characters and foes | 4 | 5 | 5 |
| Movement and effects (from stills) | 5 | 5 | 4 |
| Overall | 6 | 6 | 6 |

## Named by two or three of three
| What | Who | Row |
|---|---|---|
| Reward screen: plain chest, hard-edged light beam, mostly empty; the strip under GILDED CHEST, TREASURE and YOU FELL has gaps and reads as a glitch | 3 | 8 |
| Boss floors: the Hammerdeep's is bare (3), the Flue's, Pressworks' and Strongroom's too (2 each); the Crucible's dark puddles repeat like stamped figures (3); floors repeat one tile (2) | 3 | 9 |
| The Flue's chimney lid is a near-black box with no surface (3); the Ashvents' cones are smooth (1) and hide friends (2) | 3 | 10 |
| The melee swoosh is a flat pale crescent bigger than the hero | 3 | 11 |
| A half-hidden sun drawing behind "Back to town" (3); the villager's crate floats above their head (2); all rafts are one disc with two sticks (2); "else." alone on a line and "Stronger stats than your worn ring, but iLvl 13 to 11" (2); attacks that share a picture (2); blurred lumps past the floor's edge (2) | 2-3 | 12 |
| Omens, Dares and "More about this delve" are stacks of the same dark box with long text | 2 | 13 |
| The Colossus and Uncle Glut don't read as creatures (3); sprites look like cut-outs on the 3D floor (3) | 3 | Parked with the models |
| "Made with Suno, an AI music tool" on the title makes them look for what else is generated | 2 | Moved off the title 24 Dec (Steve's pick); Settings > Credits and the store text keep it |

## Checked, and what changed
- **"Props cover the fight" (3 of 3) is partly the set-up.** `places2.cjs` puts the party right behind the prop. The game already cuts a window over your hero, the boss and the foe in the target frame (`seethrough.ts`); it shows in the testers' own pictures. Friends and other foes can still be hidden, so row 10 keeps that part.
- **"Fights are a pile of labels" (3 of 3) is mostly the set-up.** Foes were put on top of heroes. In 54 moments of the bot walking for itself in six places, the fights spread out and few names or bars overlapped. No row. This was one seed and one class with a full bot party.
- **"The boss hardly moves" (3 of 3)** comes from six stills over under two seconds of the Kiln Mother, the model Steve ranks best. Not enough to act on.
- **Shared button pictures are on purpose:** Steve asked for one picture per kind of move (20 Dec). Row 12 is only about the pause list, where there is room for each move's own.

## The two questions from the brief
- **Does the Smeltery read as itself? Yes:** 3 of 3 on both its pictures. All 12 places were named right by all three, 72 of 72. Easier than earlier naming panels: some pictures still showed foe names, and all the pictures sat side by side.
- **Are the Strongroom, Hammerdeep and Pressworks boss rooms too bare? Yes:** Hammerdeep 3 of 3, the other two 2 of 3. The Flue joins them (2 of 3).

## Best-looking, all three
The town at night and the Kiln's boss room. Two of three also named the Glarewell's pillars and light.

Limits: AI testers judging mostly stills, one phone size, one seed.
