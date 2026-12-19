# Melee answers on every boss attack

*Classes, 27 Nov 2026. Pillar 2 (read it, answer it). Roadmap CP4 and vision section 6 item 6: every boss attack has a
safe spot within melee reach (under her, behind her, a gap in a ring) or can be rolled through, and cones and pulls show
for at least 0.8 s. A boss never hurts by touch: standing in reach is melee's job, so a touch is a blow with no answer.*

One boss per PR. Each row: the attack, its warning, the melee answer, and the status.

## The Kiln Mother (the Kiln Depths): done in CP3

Remade in PR #900 (docs/design/kiln-mother.md, "Melee answers"). No touch damage; Swipe, Kiln Draw and Kiln Brand all
have a spot in reach; the Ripple's rings have gaps and a 1 s wind-up.

## Dowager Bellows (Maelra, the Drowned Foundry): done (PR #911)

| Attack | Warning | Melee answer | Status |
|---|---|---|---|
| Touch (24 x tier, every 0.6 s against her) | none | none: it only ever hit melee | **removed** |
| Cone, 300 px, 65 deg, toward the hero | 1.1 s | step to her side or behind her; a Bulwark can parry it | **now hers** (owner set): parryable, and the loss screen names her instead of "red marks on the floor" |
| Circle under the hero, r110 | 1.3 s | roll (120 clears 110 + half the hero) or walk round her | unchanged |
| Undertow (phase 2+), pull 60% toward her + 12 | 2.5 s blue cast | Kick (Bulwark, Cutwick); melee is already beside her, so the pull costs nothing | unchanged |
| Vent eruptions (phase 3), r65 at the three vents | 1.5 s | don't stand on a vent; she follows you off it | unchanged |
| Rising water / Sluicetide | always visible | room shrinks or drifts; no damage | unchanged |

Measured (tools/kmfight.ts made generic in a scratch copy, Foundry 7, heroes-r2 t6 n=0, average skill
REACT=0.3 FORGET=0.2 STEPERR=0.5, Halls, seeds 1-20, main vs this PR):

| Class | Wins main | Wins PR | Boss damage taken, % max hp per run (main / PR) |
|---|---|---|---|
| Cutwick | 14 | 15 | 127 / 116 |
| Bulwark | 17 | 18 | 100 / 95 |
| Emberwright | 14 | 14 | 44 / 43 |
| Lumen | 20 | 20 | 165 / 169 |
| Slagbinder | 20 | 20 | 17 / 16 |

Boss-fight medians did not move (Cutwick 166 s, Bulwark 171-173 s, Emberwright 62 s, Slagbinder 59 s).

What this shows: per minute of fight, melee and ranged now take about the same from her blows (roughly: Cutwick circle 25%/min,
Emberwright 26%/min on main). Melee's Foundry 7 gap is **not** her attacks:
- Cutwick's other losses are before the boss: the Glass Warden and its Mirror Ward (4 of 5 losses).
- Melee boss fights run about 2.7x longer than the Emberwright's or Slagbinder's (166-173 s against 59-62 s), and the
  same gap shows on the Kiln Mother at tier 7 (Cutwick 109 s, Emberwright 37 s, 8 seeds). That is class damage scaling
  with gear and tier, a fight-budget question for the classes queue, not a melee-answer one.

## The Glass Heir (Lensmother, the Glarewell): done (PR #912)

| Attack | Warning | Melee answer | Status |
|---|---|---|---|
| Touch (22 x tier, every 0.6 s against her) | none | none: it only ever hit melee (10-13% max hp a run for Cutwick and Bulwark, 1-2% for ranged) | **removed** |
| Lens Sweep, cone 300 px, 60 deg, toward the hero, every 2.4 s | 1.1 s | step to her side or behind her (about 45 px at melee reach); a Bulwark can parry it | **now hers through the hit**: with the Quickened omen her cast bar ended before the cone landed, so the cone lost its owner (no parry, loss screen said "red marks on the floor") |
| Glare (hide in a pillar's shade) | 2.6 s blue cast, not stoppable | leave her for the nearest shade, then come back; she follows at walking pace | unchanged; see "Open" |
| Twin Brand (phase 2+, two 4 s Brands that burst on the carrier, r110) | 0.8 s cast, then 4 s | carry it a step out of her reach (a burst within 110 of her heals her 10%); a roll covers most of it | unchanged (the dungeon's lesson, "burst Brands in the open") |
| Glintfall (variant, circles r80 on every standing pillar) | 1.8 s | step off the pillar; under her is safe unless she stands at one | unchanged |
| Pillar cracks (phase 3, circle on one pillar, r pillar + 40) | 2.5 s | step off that pillar | unchanged |

Measured (scratch copy of tools/matrix.ts's run with damage by cause, Glarewell 7, heroes-r2 hero-t6 n=0, average skill
reactBot(0.3, 1, forget 0.2, stepErr 0.5), Halls, client Omens, seeds 1-20, main vs this PR):

| Class | Wins main | Wins PR | Boss damage taken, % max hp per run (main / PR) |
|---|---|---|---|
| Cutwick | 12 | 12 | 92 / 80 (touch 13 / 0; Lens Sweep 17 + 12 unowned / 28) |
| Bulwark | 15 | 19 | 58 / 53 (touch 10 / 0; Lens Sweep 11 + 8 unowned / 21) |
| Emberwright | 12 | 12 | 35 / 36 |
| Lumen | 20 | 20 | 92 / 89 |
| Slagbinder | 20 | 20 | 21 / 20 |

Merge gate (CHECK=1, Glarewell, seeds 1-6): pass. Cutwick's 8 losses: 4 before the boss (Shades, Lensbearers), 2 to
the Brand, 2 to her Lens Sweep. Its boss fight still runs about 138 s against 50 s for the Slagbinder: the damage
scaling gap #911 found, not her attacks.

### Open (design call)

- **Glare has no answer inside melee reach.** Melee takes the most Glare (Cutwick 32%, Bulwark 18-20% a run, against
  12-14% for the Emberwright and Slagbinder) and walks away from her for every one. A melee answer could be her own
  shadow: the spot right behind her, away from the lens, counts as shade. It needs a drawn shadow and a new tip line, so
  it waits for design and visuals (and Steve's OK on the line). In the Carried Light version the light is at her, so
  that answer would not exist there.

## The Banked Queen (Nhevra, the Coldmarrow): done (PR #914)

| Attack | Warning | Melee answer | Status |
|---|---|---|---|
| Touch (20 x tier, every 0.6 s against her) | none | none: it only ever hit melee (Cutwick 20%, Bulwark 9% max hp a run, ranged 1-4%) | **removed** |
| Long Night (every 30 s, 40 s in phase 2, halved when late), hits for 60% max hp x (1 - warmth) | 3 s blue cast, not stoppable | keep your coal bright (kill frost-touched foes and Snuffers, hit named foes); where you stand doesn't matter, so melee loses nothing by staying in reach | unchanged |
| Snuff (every 11 s), every coal dims 0.2 | 2.2 s blue cast, Quenchable | Kick (Bulwark, Cutwick, Emberwright); no damage | unchanged |
| Snuffer Tide (every 24 s), 2 Snuffers from the room's edge | always visible | kill them as they come (a kill gives the light back) | unchanged |
| Thin Ice (phase 2 base version), 2 cracks 260 apart centred on her | 2.5 s | stay in her strip: it is 180 px wide round her and she holds still while it is cracked, and she takes 25% more while it is open | unchanged (already a melee answer) |
| Emberdrift (phase 2 version), coals drain 2.5x, 3 embers on a 280 px ring | always visible | step out for an ember when your coal is low, then back | unchanged (every class walks for them) |
| Creeping Rime (phase 2 version), r85 patch, held 85 px off her edge, creeps round her toward the nearest hero at 48 px/s | always visible | step round her to the far side: it turns round her at about 0.4 rad/s, a hero at melee reach (128-152 px/s at about 80 px) 1.6 or more | unchanged |

Measured (scratch copy of tools/matrix.ts's run with damage by cause, Coldmarrow 10, tools/heroes/matrix hero-t10 n=0,
average skill reactBot(0.3, 1, forget 0.2, stepErr 0.5), Halls, client Omens, seeds 1-20, main vs this PR):

| Class | Wins main | Wins PR | Boss damage taken, % max hp per run (main / PR) |
|---|---|---|---|
| Cutwick | 18 | 19 | 91 / 73 (touch 20 / 0; Long Night 44 / 46) |
| Bulwark | 20 | 20 | 40 / 31 (touch 9 / 0) |
| Emberwright | 18 | 18 | 53 / 49 (touch 4 / 0) |
| Lumen | 17 | 18 | 120 / 109 (touch 14 / 0) |
| Slagbinder | 19 | 19 | 16 / 14 (touch 1 / 0) |

Boss-fight medians did not move (Cutwick 94 s, Bulwark 84 s, Emberwright 58 s, Lumen 98 s, Slagbinder 28 s). Merge gate
(CHECK=1, Coldmarrow, seeds 1-6): pass. The "red marks on the floor" in her fight (Cutwick 13-15% a run) are not hers:
in 6 Cutwick runs every unowned mark came from the Omens (Volatile Ground r70, Kindled Dead r90). Her casts start no
red marks, so the Quickened owner bug from #912 can't happen here. Lumen's extra cost is the cold itself (Frozen 17%,
Snuffers 18%), a coal question, not a melee one.

## Aunt Ebb (Hessa, the Wrackline): done (PR #915)

She never moves and has no blows of her own: everything she does runs on the Wrackline's clock (`wrackClock`).

| Attack | Warning | Melee answer | Status |
|---|---|---|---|
| Touch (9 x tier, every 0.6 s against her) | none | none: it only ever hit melee (Bulwark 7%, Cutwick 4%, Lumen 6% max hp a run, Emberwright and Slagbinder 1%) | **removed** |
| The Ebb (every 14 s, 7 s after 240 s): 4 s pull to the drain, 4% max hp/s off a raft, plus 10% max hp/s inside 90 of her | 3 s, banner and lit raft rims | ride the inner raft: its ring (125) passes over her edge, so melee keeps hitting her through it (docs/design/wrackline.md) | unchanged |
| The Outsurge / the Whirl (phase 2 versions) | the same 3 s | the same: be on a raft | unchanged |
| Sink (every 9 s), the afloat raft nearest you goes under for 12 s | 2.2 s blue cast and a circle on the raft, Quenchable | Kick (Bulwark, Cutwick, Emberwright), or pick another raft; no damage | unchanged. Its circle does no damage, so the Quickened owner bug from #912 can't hurt here |
| Call the Shoal (every 28 s), 1 Shoal Lurker | always visible | kill it, or stand mid-raft (Lurkers can't board) | unchanged |

Measured (scratch copy of tools/matrix.ts's run with damage by cause, Wrackline 13, tools/heroes/matrix hero-t13 n=0,
average skill reactBot(0.3, 1, forget 0.2, stepErr 0.5), Halls, client Omens, seeds 1-20, main vs this PR):

| Class | Wins main | Wins PR | Boss damage taken, % max hp per run (main / PR) |
|---|---|---|---|
| Cutwick | 18 | 18 | 34 / 30 (touch 4 / 0) |
| Bulwark | 20 | 20 | 38 / 32 (touch 7 / 0) |
| Emberwright | 20 | 20 | 15 / 15 (touch 1 / 0) |
| Lumen | 20 | 20 | 42 / 32 (touch 6 / 0) |
| Slagbinder | 20 | 20 | 5 / 4 (touch 1 / 0) |

Boss-fight medians did not move (Cutwick 121 s, Bulwark 156 s, Emberwright 61 s, Lumen 114 s, Slagbinder 31 s). Merge
gate (CHECK=1, Wrackline, seeds 1-6): pass. Cutwick's 2 losses are both before the boss. The "red marks on the floor"
in her fight are all Omens (Volatile Ground r70, Kindled Dead r90; 6 Cutwick runs).

Still uneven: melee takes more of the Tide (Cutwick 13%, Bulwark 11% a run against 3-5% for the Emberwright and
Slagbinder), because its fights run 2-5x longer and it has to stand near the drain to hit her. That is the fight-length
gap #911 and #913 found, not a missing answer.

## The Iron Uncle (Ondrel, the Hammerdeep, group): done (PR #917)

A party fight: his blows land on the hero he is beating (his target, the tank in a normal party), and the party stands
round him. Melee damage dealers stand behind him, out of the Hammer Sweep.

| Attack | Warning | Melee answer | Status |
|---|---|---|---|
| Touch (16 x tier, every 0.6 s against his target) | none | none | **removed** (it landed on whoever he was beating; under 1% max hp a run at tier 4) |
| Slag Grip (every 2.5 s on his target: a 0.8 s boss swing wind-up, his wedge and the danger ring, then 16 x tier and a burn stack, up to 5, on a hero still in the wedge) | step back, roll or get behind him | the tank's blow by design: the healer clears it (his tip: "healer clears Slag Grip"). Batch 15 step 9b (19 Dec 2026): it was a touch hit with no tell; now a warned grab (`ONDREL.gripWind`, FOE_SWING's boss wedge) | it only lands on his target, so melee behind him never takes it |
| Hammer Sweep, cone 230 px, 70 deg, at his target, every 5 s | 1.1 s | stand behind him; a Bulwark can parry it | **now his through the hit**: the cast ended as the cone landed, so some cones lost their owner (with or without Quickened) (no parry, loss screen said "red marks on the floor") |
| Anvilfall (every 12 s, 7 s late), 160 x tier on the target picked at wind-up, through dodges and shields | 2.5 s cast, not stoppable | the tank's job (a cooldown or a taunt swap when Sundered) | unchanged |
| Choir of Iron / Ironload / Homeward Hammer (his version, every 10 s) | 1.5 s cast | Choir: the healer's job, where you stand doesn't matter. Ironload: stand with the marked hero. Homeward: step out of the circle and off its line home | unchanged; the Homeward line home now stays his when another cast ends before it lands |
| Slag (stage 2, under the tank's Anvilfall spot, r80) and its bursts (stage 3, r110) | always visible; bursts 2.5 s | step off the patch; the bursts stay red marks for 2.5 s | the bursts **now stay his**: any cast ending in those 2.5 s used to disown them |

Why every mark stays his: none of his casts can be stopped (all are started not interruptible), so the "let it land"
disowning in finishCast only ever cost the owner, never saved a mark from an interrupt. Only his death clears them.

Measured (scratch copy of tools/matrix.ts's party run with boss damage by cause and hero, Hammerdeep 4, tools/heroes/matrix
hero-t4 n=0, average skill, Halls, client Omens, party = the class plus the standard fill, seeds 1-20, main vs this PR):

| Class (with fill) | Wins main / PR | Boss median s | Unowned marks in his fight, % max hp a run summed over the party (main / PR) |
|---|---|---|---|
| Cutwick | 20 / 20 | 22 / 22 | 3 / 0 |
| Bulwark | 20 / 20 | 18 / 18 | 4 / 0 |
| Emberwright | 20 / 20 | 21 / 21 | 2 / 0 |
| Lumen | 20 / 20 | 19 / 19 | 3 / 0 |
| Slagbinder | 20 / 20 | 17 / 17 | 0 / 0 |

Tier 4 is saturated (every class 40/40 in the baseline matrix), so this PR changes readability (his marks are named and
parryable) rather than wins. Merge gate (CHECK=1 PLACES=hammerdeep): pass.

## Cousin Fork (Ysmeret, the Ashvents, group): done (PR #920)

A party fight: the tank holds her in front, melee stands at her back edge, and the party spreads for Scatter Embers.
At half health she splits into two leashed flames 420 px apart that share one health.

| Attack | Warning | Melee answer | Status |
|---|---|---|---|
| Touch (15 x tier, every 0.6 s, whoever is in reach; stage 2: each flame) | none | none | **removed** (both stages; it landed on the tank and on melee at her edge: Bulwark 5-15%, Cutwick 5-10% max hp a run) |
| Bellow Slam (every 9 s, waits while vents are open; stage 2 every 12 s from the flame on the tank), 90 x tier on the hero picked at wind-up, through dodges and shields | 1.5 s cast | the tank's blow by design (the healer heals it) | unchanged: it only lands on her target |
| Scatter Embers (every 14 s, each flame on its own timer in stage 2): a burst r80 under every hero, 12% max hp to that hero and 35% to each other hero inside it | 2.5 s cast | spread: the tank in front and melee at her back edge are already over 80 px apart (her radius 42 x 2 plus the heroes'); melee that crowds the tank steps out for the cast | unchanged (owned by her, named on a loss) |
| Twin / Rolling / Wandering Vents: gold soak circles 220 px out (r55); an empty one blasts every hero for 70 x tier | 4 s fuse (Rolling 3.4 s each) | anyone soaks; a melee hero leaves her for 4 s or the ranged soak | unchanged (owner -2 on purpose: no interrupt removes them, and a loss says "an empty gold circle") |
| A lone flame (stage 2: no hero within 150 px for 3 s), 70 x tier to every hero | the flame's spot is fixed | stand at a flame: melee's natural spot | unchanged |

Her marks never go through finishCast's disowning: the vents are owner -2, and Scatter and Bellow Slam hit at the cast
end with her as the source. The "red marks on the floor" in her fight are Omens (Volatile Ground r70, traced to the
dungeon's Omen code on 4 seeds), not hers.

Measured (scratch copy of tools/matrix.ts's party run with boss damage by cause and hero, tools/heroes/matrix heroes,
average skill, Halls, client Omens, party = the class plus the standard fill, seeds 1-20, main vs this PR):

| Class (with fill) | Ashvents 7 (hero-t6) wins / boss median s, main / PR | Ashvents 10 (hero-t10) wins / boss median s, main / PR | Touch, % max hp a run on main (now 0) |
|---|---|---|---|
| Cutwick | 20 / 20, 57 / 58 | 20 / 20, 71 / 71 | Bulwark 10-11 |
| Bulwark | 20 / 20, 58 / 59 | 20 / 20, 68 / 66 | Bulwark 14-15, Cutwick 5-7 |
| Emberwright | 20 / 20, 62 / 61 | 20 / 20, 71 / 72 | Bulwark 8-10, Cutwick 6-10, Emberwright 1-2 |
| Lumen | 20 / 20, 58 / 58 | 20 / 20, 65 / 66 | Bulwark 10-11, Cutwick 5-7, Lumen 1 |
| Slagbinder | 20 / 20, 49 / 49 | 20 / 20, 58 / 58 | Bulwark 5-6 |

Both tiers are saturated, so this PR changes what melee and the tank take (no unwarned damage left in her fight), not
wins. The Ashvents are not in the bot matrix, so the merge gate does not cover this place. YSMERETV2.melee (the flames'
touch multiplier) is gone with the touch.

## Cousin Stamp (Oskel, the Pressworks, group): done (PR #921)

A party fight: the tank holds him and takes the Stamp, the party takes turns under the Downstroke, and from 55% health
the press bed carries everyone toward the crush line on the rim.

| Attack | Warning | Melee answer | Status |
|---|---|---|---|
| Touch (16 x tier, every 0.6 s, whoever is in reach) | none | none | **removed** (it landed on the tank and on melee at his edge: Bulwark 0-4%, others 0-1% max hp a run at tiers 10 and 13) |
| Stamp (every 10 s), 75 x tier on the hero picked at wind-up, through dodges and shields | 2 s cast, not stoppable | the tank's blow by design (the healer heals it) | unchanged: it only lands on his target |
| Downstroke (every 13 s, 8 s late): a gold soak circle r60, 200 px to the side of him away from the tank; a Pressed hero under it takes 50% max hp, a missed one hits everyone for 50 x tier | 4 s fuse | take turns: a melee hero leaves him for 4 s, or a ranged hero takes it | unchanged (owner -3 on purpose: a loss says "an empty gold circle" or "a second Downstroke") |
| Rivets (his version, every 9 s): a ring r60 under every hero, 30 x tier | 1.6 s fuse | step out of the ring; at his edge a step sideways keeps him in reach | **now his** (was unowned from the start: no parry, a loss said "red marks on the floor") |
| Die Cut (his version, every 9 s): half the floor through him, 45 x tier | 2.4 s fuse | step to the other half: the cut runs through him, so the safe half touches his edge | **now his** (same) |
| Punch Line (his version, every 7 s): three rows of punches marching out from his feet, 35 x tier | 1.4 s, then 0.25 s a punch | stand between two rows (120 deg apart at his edge) | **now his** (same) |
| The crush line (stage 2 on, the rim downstream of the belt), 35% max hp and a push upstream | always visible, the belt's arrow | stay off the rim; melee at his edge is never near it | unchanged (named "the crush line") |

His Stamp can't be stopped, so, as with the Iron Uncle, finishCast never disowns his marks (they used to be made
unowned, so there was nothing to disown, but owning them would have let a Stamp ending drop them). Only his death clears
them. The 2D Rivets drawing (GameScene.rivetMark) and the 3D rivets (client/hd2d/oskel3d.ts) now find a Rivets ring by
its owner being him instead of -1.

Measured (scratch copy of tools/matrix.ts's party run with boss damage by cause and hero, tools/heroes/matrix heroes,
average skill, Halls, client Omens, party = the class plus the standard fill, seeds 1-20, before (main with #920) vs
this PR):

| Class (with fill) | Pressworks 10 (hero-t10) wins / boss median s, before / PR | Pressworks 13 (hero-t13) wins / boss median s, before / PR | Touch, % max hp a run before (now 0) |
|---|---|---|---|
| Cutwick | 20 / 20, 52 / 52 | 20 / 20, 59 / 59 | Bulwark 2 |
| Bulwark | 20 / 20, 44 / 44 | 20 / 20, 52 / 52 | Bulwark 3-4 |
| Emberwright | 20 / 20, 52 / 52 | 20 / 20, 57 / 58 | Bulwark 2, Emberwright 1 |
| Lumen | 20 / 20, 45 / 45 | 20 / 20, 51 / 52 | Bulwark 1-2, Lumen 1 |
| Slagbinder | 20 / 20, 41 / 42 | 20 / 20, 50 / 50 | Bulwark 0-2 |

His Rivets, Die Cut and Punch Line damage is the same before and after (4-26% max hp a run by hero); it is now put down
to Cousin Stamp instead of "red marks on the floor". Both tiers are saturated, so this PR changes readability and what
the tank takes, not wins. The Pressworks are not in the bot matrix, so the merge gate does not cover this place.

## Grandmother Slag (the Crucible, raid 1): done (PR #922)

A four-hero raid. The tank holds her and takes the Ladle Pour, the healer clears its Ladle Burn, and the rest stand
round her. Phases at 66% and 33% health; her version this run (the Pour, the Brimming or the Overflow) sets phase 2.

| Attack | Warning | Melee answer | Status |
|---|---|---|---|
| Touch (18 x tier, every 0.6 s, whoever is in reach) | none | none | **removed** (it landed on the tank, 28-40% max hp a run, and on melee at her edge, up to 16%) |
| Swing at her target (the tank), 18 x 2.2 x tier, 1.3 s cycle (28 Nov, FOE_SWING) | 0.8 s wind-up: she rears back and a red wedge shows in front of her | melee beside or behind her is out of the wedge; the tank takes it on purpose | **added** (the Ladle Pour alone left the Bulwark too few hits for Resolve) |
| Ladle Pour (every 9 s, 13 s from phase 2), on the hero picked at wind-up, through dodges and shields, with Ladle Burn stacks | 2 s cast | the tank's blow by design (the healer clears the burn; two tanks can trade after each pour) | unchanged |
| Slaglings (phase 1, 5 every 18 s, 260 px out) | they walk in | adds: melee kills them | unchanged |
| The Pour (phase 2): 3 narrow lanes (18 deg) from her feet, one at the tank | 1.6 s cast, the lanes land as it ends | step sideways out of a lane: at her edge a lane is under 20 px wide | the lanes **now stay hers** when the cast ends (they went unowned as it ended: no parry, "red marks on the floor" on a loss) |
| Rising slag (phase 2, every 3 s, 3% max hp to everyone) | none, steady | the healer's job, where you stand doesn't matter | unchanged |
| The Overflow (phase 2 version): burns anyone more than 190 px from her | 2.5 s warning | stand close to her: melee's natural spot | unchanged |
| The Brimming (phase 2 version): off a cooling island the slag burns 6% every 3 s; islands sit 170 and 260 px out | islands always shown | step onto the near island's inner edge (90 px from her centre) | unchanged; open question below |
| Crucible Vents (phase 3): two gold soak circles 220 px out | 4 s fuse | anyone soaks; a melee hero leaves her for 4 s or the ranged soak | unchanged (owner -2 on purpose) |
| Cinder Marks (phase 3): Scatter Embers with a 10% self-burn | 2.5 s cast | spread, as at Cousin Fork | unchanged (owned by her, named on a loss) |
| Last Ember (hard enrage at 420 s) | 5 s cast | none: it is the timer | unchanged |

Why every mark stays hers: none of her casts can be stopped (all are started not interruptible), as with the Iron Uncle
and Cousin Stamp, so finishCast never disowns her marks. Only her death clears them. The remaining "red marks on the
floor" in her fight are Omens (traced to runOmens), not hers.

Measured (scratch copy of tools/matrix.ts's party run with boss damage by cause and hero, the Crucible 8,
tools/heroes/matrix hero-t6 (there is no hero-t8), average skill, Halls, client Omens, party = the class plus the
standard fill (four heroes), seeds 1-20, main + #921 vs this PR):

| Class (with fill) | Wins main / PR | Boss median s, main / PR | Touch, % max hp a run on main (now 0) |
|---|---|---|---|
| Cutwick | 13 / 13 | 329 / 334 | Bulwark 38, Lumen 16, Emberwright 15, Cutwick 7 |
| Bulwark | 13 / 14 | 320 / 321 | Bulwark 40, Cutwick 6, Lumen 5 |
| Emberwright | 12 / 12 | 336 / 336 | Bulwark 35, Cutwick 5, Lumen 4 |
| Lumen | 14 / 15 | 322 / 323 | Bulwark 38, Cutwick 5 |
| Slagbinder | 18 / 17 | 288 / 277 | Bulwark 28, Lumen 10, Slagbinder 3 |

Wins move by one seed either way (noise at 20 seeds). The unowned Pour lanes were 1-7% max hp a run per hero and are
now put down to her. The Crucible is not in the bot matrix, so the merge gate does not cover it.

Open, not done here: (1) her fight runs 280-340 s at tier 8 with this setup (the RAID_LOOT note in sim/world.ts gives raid boss fights as 140-340 s), and
most losses are Last Ember at 420 s (a pacing item, not a melee answer); (2) in the Brimming a melee hero at her edge
burns 6% every 3 s unless it steps onto the near island; whether the near island is inside every melee kit's reach was
not checked.

## Uncle Glut (the Strongroom, raid 2): done (PR #924)

A four-hero raid. The tank holds him; from 60% health he swallows the non-tank who has hurt him most and the party
breaks the Craw at his side; from 25% he spills embers (or, by version, Inhales or banks coals) and eats what is left.

| Attack | Warning | Melee answer | Status |
|---|---|---|---|
| Touch (18 x tier, every 0.6 s, whoever is in reach, harder for every ember he has eaten) | none | none | **removed** (it was his only blow on the tank: Bulwark 340-431% max hp a run; melee and others at his edge 3-19%) |
| **Chomp** (new, in place of the touch): 12 x tier on the hero picked at wind-up (his target, the tank), every 3 s, blockable as the touch was, +5% for every ember he has eaten | 1 s cast, not stoppable, its castStart silent (it comes every 3 s; only its landing sounds, `stamp`) | the tank's blow by design (shield, the healer heals it); nobody else is ever its target while the tank stands | **new** |
| Gorge (every 12 s): a 3 s heal of 8% | 3 s cast, interruptible | Kick (Bulwark, Cutwick, Emberwright) from his edge | unchanged; its clock keeps running through a Chomp so Chomps don't push Gorges back |
| Swallow (phase 2 on): the top non-tank damage dealer goes inside for 8 s; the Craw appears 90 px from his middle | the Craw appears | melee is already beside it: break it | unchanged |
| Ember Spill (phase 3): 6 embers 140-320 px out, he eats any left after 7 s | the embers show | ranged grab them, or a melee hero leaves him for a few seconds | unchanged |
| Inhale (phase 3 version): pulls everyone at 30% of their speed for 3 s; anyone in his mouth (his edge + 40 px) is bitten for 8% every 0.5 s | 1.5 s (castStart sound) | step 40 px back during the warning and walk against the pull (it is weaker than walking), then come back; 0-4% a run on the probe | unchanged |
| Banked Coals (phase 3 version): two gold soak circles 120 and 170 px out | 4 s fuse | anyone soaks; owner -4 on purpose (no blast, he eats a missed one) | unchanged |
| Last Meal (hard enrage at 420 s) | 5 s cast | none: it is the timer | unchanged |

He owns no telegraphs (the Banked Coals are -4), so finishCast has nothing of his to disown. Why a Chomp and not just
no touch: the touch was the only thing he did to the tank, so taking it away would leave the raid's tank and healer with
nothing to do in phase 1. Chomp keeps that job, warned, and only on his target: melee standing at his edge no longer pays
for it. Its damage was tuned on 8 seeds (15 gave the tank 494% a run, 25 gave 707%, both against about 400% from the
touch), then 12 was measured on 20.

Measured (scratch copy of tools/matrix.ts's party run with boss damage by cause and hero, the Strongroom 9 (its unlock
tier), tools/heroes/matrix hero-t6, average skill, Halls, client Omens, party = the class plus the standard fill (four
heroes), seeds 1-20, main + #922 vs this PR):

| Class (with fill) | Wins main / PR | Boss median s, main / PR | Tank's touch on main / Chomp in PR, % max hp a run | Others' touch on main (now 0) |
|---|---|---|---|---|
| Cutwick | 10 / 10 | 378 / 375 | 411 / 449 | Cutwick 19, Lumen 15, Emberwright 9 |
| Bulwark | 9 / 11 | 340 / 328 | 411 / 441 | Cutwick 5, Lumen 3, Emberwright 1 |
| Emberwright | 10 / 12 | 335 / 340 | 431 / 376 | Lumen 6, Cutwick 5, Emberwright 4 |
| Lumen | 8 / 12 | 325 / 338 | 399 / 429 | Lumen 17, Cutwick 17, Emberwright 11 |
| Slagbinder | 12 / 10 | 278 / 287 | 340 / 289 | Slagbinder 15, Emberwright 6, Lumen 4 |

Wins move by two seeds or fewer either way (noise at 20 seeds; 49 -> 55 of all 100 runs). The Strongroom is not in
the bot matrix, so the merge gate does not cover it.

Open, not done here: (1) as at the Crucible, most losses are Last Meal at 420 s and his fight runs 280-380 s at his
unlock tier (a pacing item); (2) Chomp has only the generic cast bar and a `slam` ring on landing: a jaw or bite mark over
the tank (2D and 3D) and its own sound are for visuals and sound (sound reuses Cousin Stamp's `stamp` for now).

## No touch damage anywhere (Steve, 28 Nov 2026): this PR

Steve: "Touch damage probably shouldn't be a thing anywhere... Something needs to cast or attack you to hurt you." So
no foe hurts by touch any more. Uncle Glut's touch became his Chomp (#924, above).

| Who | Before | Now |
|---|---|---|
| Every trash, elite and rare foe that walks (Sherds, Hounds, Urn Wardens, Crocks, Shades, Rimehounds, Snuffers, Barge Haulers, Slaglings...) | touch, damage every 0.6 s while touching | **a swing** (FOE_SWING, sim/world.ts): with its hero in reach it plants its feet and winds up 0.3 s (it rears back and a small red wedge shows in front of it, 110 deg, reach = its radius + the hero's + 14 px), then swings for its damage; next swing 0.3 s later. Step back or roll out of the wedge and it misses. Same damage a second as the touch for a hero who stands and takes it. A Snuffer's swing drinks light as its touch did. A stun cancels a wind-up. |
| Wall Crack, Censer, Craw, Kiln Bellows (they don't move) | touch (only the Censer had damage, 8) | nothing: they only stand there (the Censer heals its boss, that is its job) |
| The Kiln Mother (any stage), the Shadow of the World Boss | touch outside the remade stages / touch | **NO_TOUCH**: only their warned moves |
| The Colossus, the Furnace Regent | touch on whoever stood in reach | **a boss swing at their target** (the tank): 0.8 s wind-up (the boss cone minimum), 2.2x damage, 1.3 s cycle; melee beside or behind is out of the wedge. NO_TOUCH alone cost the Bulwark tank its Resolve (it fills from hits taken) and slowed the fight: Flue 8 seed 6 boss fight 294 -> 428 s and a wipe. |

Measured: tools/matrix.ts fast (5 classes x 6 launch places, seeds 1-6, average skill), main vs this PR: every cell's
wins the same within one seed (Glarewell Emberwright 4 -> 5, Coldmarrow Slagbinder 6 -> 5), medians within a few
seconds, CHECK=1 gate run. Raids (scratch party run: Bulwark + Lumen + Emberwright + Cutwick, hero-t6, tier 8,
average skill): Smeltery 6/6 -> 6/6 (seeds 1-6), Flue 12/12 -> 11/12 (seeds 1-12; seed 6 lost, the rest won with boss
fights within -22 to +42 s, mean 210 vs 211 s). Tests 1173/1173.

Retune (fight-budget gate): the first swing (0.4 s wind-up, 0.5 s rest, 1.5x) made the Bulwark's Wrackline 13 boss fight 74 -> 93 s (its Resolve fills from hits, and fewer bigger hits filled it less often) and Lumen's Wrackline named fights 45 -> 48 s. Now the swing is 0.3 + 0.3 s at 1x (the touch's own rhythm) and Wrackline foes have 0.55 of their health (PLACE_HP, was 0.65). Fast matrix CHECK=1: pass; Wrackline 13 Bulwark boss 83 s, Lumen named 41 s; every cell 5/6 or 6/6.

Open: (1) on a phone the trash wedge is small and partly under the hero's figure (screenshot in
classes/no-touch/swing-phone-zoom.png); the foe's rear-back and lunge carry most of the read. A visuals pass could add
a weapon swipe. (2) Grandmother Slag (raid 1, #922) had no steady blow on her tank (only the Ladle Pour every 9-13 s):
done in the next section.

## Grandmother Slag's tank swing (28 Nov 2026): this PR

She leaves NO_TOUCH and swings at her target like the Colossus and the Furnace Regent (FOE_SWING boss swing: 0.8 s
wind-up with the red wedge, 2.2x her damage, 1.3 s cycle). Per second that is what her old touch did to a tank who stood
and took it, but it lands only on her target and only in the wedge, so melee beside or behind her takes nothing.

Measured (scratch tools/pt/raidcheck.ts: Bulwark + Lumen + Emberwright + Cutwick, hero-t6, the Crucible 8, average skill,
seeds 1-12, #925 vs this PR): wins 11/12 -> 10/12. The one flip is seed 5, whose boss fight ran into Last Ember (the
420 s hard enrage) both times: it won at 422 s before and lost at 425 s now. Seeds 7-12 all won both ways and the run
was 2-9 s shorter in 5 of 6. The tank takes about 200-400 more from her a run (1150-1550 -> 1350-1850) and nobody else
changes. Tests 1176/1176. Her fight is still long (~310-425 s against the 60-90 s budget): a pacing item, not this one.

## Still to audit (one PR each)

- The Colossus and the Furnace Regent: their other moves (owned telegraphs under finishCast, the same bug class)
