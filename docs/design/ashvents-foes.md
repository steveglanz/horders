# The Ashvents' foes (batch 5 step 1)

Design, 15 Dec 2026. Roadmap batch 5 step 1, same pattern as the CP5 rosters ([hammerdeep-foes.md](hammerdeep-foes.md), [wrackline-foes.md](wrackline-foes.md)): each place re-glazes 4 or 5 of the 8 jobs and adds one twist foe, packs mix two jobs, and no two places share a trash list. Names follow [world.md](world.md) (no Ember-, Cinder- or Ash- prefix). Pillars 2 (read it, answer it) and 5 (one world, one voice). Steve can veto any name.

## Before

The Ashvents opened at level 9 (batch 4 step 6c) but fought the old shared packs: `glass`, `crawlers`, `warpack`, `riftfall`, `glassSpitters`, `spitters` (openers), `anvilguard`, `tidepair`, `spitterBrute` (named), `acolytes`, `bellwarden` (hard). Those are Kiln and Foundry foes.

## The roster: five jobs and one twist

world.md: "Twin vents where Cousin Fork burns in two places at once." So the Ashvents' foes are the clay of the vents: soot, chimneys, screens and smoke, and a pot split in two like Cousin Fork.

| Job | Foe (id) | Fights as | Answer |
|---|---|---|---|
| Charger | **Clinker** (`clinker`) | the Kiln's Hound | Step aside from its red lunge line; thin them first |
| Spitter | **Chimney Pot** (`chimneyPot`) | the Kiln's Spout | Keep moving through its lobs and run it down |
| Caster | **Fire Screen** (`fireScreen`) | the Foundry's Glass Warden | Quench Mirror Ward, or your damage comes back at you |
| Caster (big) | **Firebox** (`firebox`) | the Kiln's Crock | Quench its Ground Pound. A big kill: elite bag and the party's free Spark |
| Bomber | **Smoker** (`smoker`) | the Foundry's Sluice Crawler | Drag its blue ring away from the other foes before it bursts |
| Twist | **Split Pot** (`splitPot`) | the Foundry's Twin Jug | Break both halves close together, or Quench the Rekindle |

Each one has the stats and moves of the foe it fights as (`LIKE` in sim/content/enemies.ts, a test checks it). A fallen Split Pot comes back as a Split Pot, never a Twin Jug.

Why the Firebox: without a Crock-like foe the Ashvents had no elite chest. A bot party (tank, healer, 2 damage, hero-t13 gear) went from 7 Sparks a run to 4 and Cousin Fork's fight grew longer. With the Firebox in the named and hard fights the party gets 6-7 again.

## The packs

| Id | Name | Foes | Role |
|---|---|---|---|
| screenClinkers | Fire Screen and Clinkers | 1 Fire Screen, 2 Clinkers | opener |
| smokerClinkers | The Smoker | 1 Smoker, 2 Clinkers | opener |
| chimneyClinkers | Chimney Pots | 2 Chimney Pots, 2 Clinkers | opener |
| screenChimneys | Screen and Chimney Pots | 1 Fire Screen, 2 Chimney Pots | opener |
| splitClinkers | The Split Pots | 2 Split Pots, 1 Clinker | opener |
| smokerChimneys | Smoker and Chimney Pots | 1 Smoker, 2 Chimney Pots | opener |
| twoFireboxes | Two Fireboxes | 2 Fireboxes | named |
| twoSmokers | Two Smokers | 2 Smokers | named |
| fireboxChimneys | The Firebox and its Chimney Pots | 1 Firebox, 2 Chimney Pots | named |
| fireboxScreen | Firebox and Fire Screen | 1 Firebox, 1 Fire Screen | hard |
| splitScreen | Split Pots and the Screen | 2 Split Pots, 1 Fire Screen | hard |

Also: a Brood named foe lets out Clinkers (BROOD_KIND), the Clinker is the Ashvents' reinforce foe and job-room runner (REINFORCE_KINDS, JOB_RUNNER).

**Art (until batch 5 step 4):** each foe wears the sprite of the foe it fights as, re-glazed sulphur (`GLAZE.ashvents` #b0a040, client/reglaze.ts), in 2D and 3D. Sounds: clay (Clinker: fire).

## Names searched (15 Dec 2026)

warcraft.wiki.gg MediaWiki API, exact title and exact-phrase search. Clinker, Chimney Pot, Fire Screen, Split Pot, Firebox: no page, 0 hits. Smoker: no page; 6 phrase hits, one an NPC title ("Margosh the Smoker"), not a creature called Smoker. Dropped: Hob ("Hob Ross" NPC).

## Balance check

tools/group.ts, party bulwark/lumen/duskblade/emberwright, heroes-r2, HALLS=1, OMENS=client, average skill, seeds 1-8, main 46376a2 vs this branch. Logs in project files `horders/design/batch5-step1/`.

| Cell | main | this branch |
|---|---|---|
| Ashvents t13 (the tier a level-9 hero holds, 6c run), hero-t13 gear | 8/8, boss 19-61 s | 8/8, boss 26-58 s |
| Ashvents t7 (its unlock tier), hero-t6 gear | 5/8 | 6/8 |

The new foes don't move the wins. The roadmap's 55-80% band at t13 isn't met on main either: the party clears the place at 100%. That is a boss and tier tuning job, left as a follow-up.
