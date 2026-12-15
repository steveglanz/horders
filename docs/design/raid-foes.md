# The four raids' foes (batch 5 step 2)

Design, 15 Dec 2026. Roadmap batch 5 step 2, same pattern as the CP5 rosters and batch 5 step 1 ([ashvents-foes.md](ashvents-foes.md), [pressworks-foes.md](pressworks-foes.md)): each place re-glazes some of the 8 jobs and adds one twist foe, packs mix two jobs, and no two places share a trash list. Raid trash is short (an opener room, then the named fights that guard the door), so each raid has **three jobs and a twist**. Names follow [world.md](world.md) (no Ember-, Cinder- or Ash- prefix). Pillars 2 (read it, answer it) and 5 (one world, one voice). Steve can veto any name.

## Before

All four raids fought the old shared Kiln and Foundry packs: `warpack`, `glass`, `crawlers`, `riftfall`, `glassSpitters`, `wardens`, `spitters` (openers) and `anvilguard`, `bellwarden`, `spitterBrute` (named). The Crucible and the Strongroom had identical named lists, and the Smeltery and the Flue had identical lists everywhere.

## The rosters

One of each raid's three jobs is always a big caster that fights as the Kiln's Crock. The raid's named fights guard the door and must pay the elite chest (bag + the party's free Spark) the party needs for the boss (H5, 25 Nov: without it the Crucible's party met Grandmother Slag with fewer Sparks). A test checks every named fight has one.

| Raid | Job | Foe (id) | Fights as | Answer |
|---|---|---|---|---|
| **Crucible** (Grandmother Slag's pot, rose copper glaze) | Charger | **Dross** (`dross`) | the Kiln's Hound | Step aside from the red lunge line |
| | Bomber | **Skim Pot** (`skimPot`) | the Foundry's Sluice Crawler | Drag its blue ring away before it bursts |
| | Caster | **Stirrer** (`stirrer`) | the Kiln's Crock | Quench its Ground Pound |
| | Twist | **Spill Pan** (`spillPan`), spills **Drips** (`drip`) | the Kiln's Wall Crack and Sherds | Break the Pan first |
| **Strongroom** (Uncle Glut's vault, ember gold glaze) | Brute | **Coal Scuttle** (`coalScuttle`) | the Kiln's Urn Warden ("Scuttle Slam") | Stay out of the slam |
| | Mender | **Tally Jar** (`tallyJar`) | the Kiln's Censer | Break the Jar first |
| | Caster | **Strong Jar** (`strongJar`) | the Kiln's Crock | Quench its Ground Pound |
| | Twist | **Tithe Pot** (`tithePot`) | the Foundry's Twin Jug | Break both halves close together, or Quench the Rekindle |
| **Smeltery** (where the Colossus was fired, cooled-iron glaze) | Charger | **Billet** (`billet`) | the Foundry's Kettle | Step out of its lane |
| | Spitter | **Tap Pot** (`tapPot`) | the Kiln's Spout | Keep moving and run it down |
| | Caster | **Platehand** (`platehand`) | the Kiln's Crock | Quench its Ground Pound |
| | Twist | **Flywheel** (`flywheel`), throws off **Swarf** (`swarf`) | the Kiln's Wall Crack and Sherds (it turns; the Pan stands still) | Break the Flywheel first |
| **Flue** (the Furnace Regent's chimney, soot violet glaze) | Charger | **Soot Brush** (`sootBrush`) | the Kiln's Hound | Step aside from the red lunge line |
| | Caster | **Crier** (`crier`) | the Foundry's Glass Warden | Quench Mirror Ward |
| | Caster (big) | **Beadle** (`beadle`) | the Kiln's Crock | Quench its Ground Pound |
| | Twist | **Damper** (`damper`) | the Foundry's Twin Jug | Break both halves close together, or Quench the Rekindle |

The Flue's foes are the Regent's clay officials (a Crier who calls out, a Beadle who enforces) and the chimney's own tools, in the Court's "by order of" voice.

Each one has the stats and moves of the foe it fights as (`LIKE` in sim/content/enemies.ts; a test checks it), so the fights measure the same. A fallen Tithe Pot or Damper comes back as itself, never a Twin Jug; a Spill Pan spills Drips and a Flywheel spills Swarf, never Sherds (`SPILLS`; tests check both).

**Art:** the foe each one fights as, re-glazed in its raid's colour (client/reglaze.ts `GLAZE` crucible/hoard/smeltery/flue; 3D client/hd2d/reglaze48.ts), until batch 5 step 4 gives the raids their clay rooms and visuals draws them their own bodies. **Sound:** a hit sounds like what it is made of (client/audio/cues.ts `MATERIAL`): Dross, Skim Pot and Drips fire; Coal Scuttle, Billet, Flywheel, Swarf and Damper iron; the rest clay.

## The packs

Four openers (two jobs each) and three named fights (each with the big caster) per raid, so each raid keeps at least 24 routes (the W3 test). Nothing else uses these packs or these foes.

| Raid | Openers | Named |
|---|---|---|
| Crucible | `skimDross` Skim Pot and Dross (1+2), `skimsDross` Two Skim Pots (2+1 Dross), `spillDross` The Spill Pan (1+2 Dross), `spillSkim` Spill Pan and Skim Pot (1+1) | `twoStirrers` (2), `stirrerSkim` (1 + 1 Skim Pot), `stirrerDross` (1 + 2 Dross) |
| Strongroom | `scuttleTally` The Tally Jar (1 Scuttle + 1 Jar), `scuttlesTally` (2 + 1), `titheScuttle` Tithe Pots and a Scuttle (2+1), `titheTally` Tithe Pots and a Tally Jar (2+1) | `twoStrongJars` (2), `strongTallies` (1 + 2 Tally Jars), `strongScuttle` (1 + 1 Scuttle) |
| Smeltery | `tapBillet` Tap Pots and a Billet (2+1), `billetsTap` Two Billets (2 + 1 Tap Pot), `flywheelBillet` The Flywheel (1+1), `flywheelTaps` Flywheel and Tap Pots (1+2) | `twoPlatehands` (2), `platehandTaps` (1 + 2 Tap Pots), `platehandBillet` (1 + 1 Billet) |
| Flue | `crierBrushes` Crier and Soot Brushes (1+2), `brushesCrier` The Crier's Brushes (1+3), `dampersBrush` The Dampers (2+1 Brush), `dampersBrushes` Dampers and Brushes (2+2) | `twoBeadles` (2), `beadleCrier` (1 + 1 Crier), `beadleBrushes` (1 + 2 Brushes) |

Every fight has a short phone tip (client/shorttips.ts) and, where the name is long, a short title.

A test (tests/variety.test.ts, "no two of the 12 places share a trash list") reads `DUNGEONS` and fails if any opener, named or hard pack, or any foe in one, is used by two places.

## Measured (15 Dec 2026)

Bot party (Bulwark, Lumen, Cutwick, Emberwright; hero-t13 gear from skills/balance/heroes-r2; REACT 0.3), Halls map, tier 15 (the tier a level 15-18 hero holds in the 5-hour run, batch 4 step 6d), seeds 1-8, before (#1222's branch) and after. Opener room = wake to clear. Probe and logs: project files horders/design/batch5-step2/.

| Raid | Wins before | Wins after | Opener room median (range) before | after |
|---|---|---|---|---|
| Crucible | 8/8 | 8/8 | 21 s (13-58) | 21 s (13-41) |
| Strongroom | 8/8 | 8/8 | 23 s (18-46) | 29 s (22-46) |
| Smeltery | 5/8 | 4/8 | 25 s (18-51) | 28 s (20-55) |
| Flue | 6/8 | 6/8 | 30 s (19-55) | 32 s (24-54) |

Every raid's median opener room sits at or within 2 s of the 15-30 s budget, as main's did; the slow outliers are the twin pots (two 620-health halves and a Rekindle), as the Twin Jugs were. The named door fights (two big casters) run about 55-70 s before and after: they are unchanged in size. All losses are in the boss fights (step 3 tunes bot-filled raids).

## Names searched (15 Dec 2026)

Each name was checked on warcraft.wiki.gg (MediaWiki API, exact title and exact-phrase search). Dross, Skim Pot, Spill Pan, Coal Scuttle, Tally Jar, Strong Jar, Tithe Pot, Tap Pot, Platehand, Soot Brush, Beadle: no page, 0 exact-phrase hits. Drip, Billet, Flywheel, Crier, Damper, Swarf, Stirrer: no page; the phrase hits are item or NPC names that contain the word (e.g. "Tempered Flywheel", "Crier Goodman"), not a creature. Rejected because they are WoW pages: Skimmer (a creature family), Ladle (an item), Strongbox (an item), Tithe Jar (an item), Chip, Sweep (an ability), Herald (a common NPC title).
