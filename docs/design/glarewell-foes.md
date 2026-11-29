# The Glarewell's foes, from jobs (Checkpoint 5)

Design, 29 Nov 2026. Checkpoint 5, second place ([vision/vision.md](vision/vision.md) section 9). Same pattern as the Kiln ([kiln-foes.md](kiln-foes.md)) and the Foundry ([foundry-foes.md](foundry-foes.md)): each place re-glazes 4 or 5 of the 8 jobs and adds one twist foe; packs mix 2 jobs; no two places share a trash list. Names follow [world.md](world.md). Pillars 2 (read it, answer it) and 5 (one world, one voice).

Steve can veto any name; design then brings one searched alternative. Work doesn't wait.

## Before

The Glarewell had five foes of its own (Shade, Lensbearer, Brandkeeper, Lampeye, Twin Lamp) but 3 of its 7 openers and 1 named fight brought in other places' foes: the Kiln's Spouts (`shadeSpitters`), the Kiln's Wall Crack and Hounds (`riftfall`, which the group dungeons and raids also use) and the Foundry's Kettle (`shadeCharge`, `lensCharge`). One opener (`shades`) was a single job. "Shade" is a WoW creature type with its own [warcraft.wiki.gg page](https://warcraft.wiki.gg/wiki/Shade) (Shades of the Maw, Shade of Aran), so it breaks the WoW name rule.

## The roster: four jobs and one twist

Ids in the code don't change (saves, netsync, art and sound key on them). Only what players read changes.

| Job | Foe (was) | Tell, as the code has it | Answer |
|---|---|---|---|
| Swarm | **Inkpot** (Shade) | Fast, comes in numbers, lunges on a red lane (FOE_AI_LUNGERS); in shadow it takes a fraction of damage (GLARE.shadeShadowTaken) | Pull it into the light |
| Caster | **Lensbearer** (unchanged) | Glare: a blue cast bar, interruptible; it burns whoever it can see | Hide behind a pillar, or Quench it |
| Bomber | **Brandkeeper** (unchanged) | Brand: marks you, then bursts round you and cracks pillars | Burst it in the open, away from cover and foes |
| Spitter | **Lampeye** (unchanged) | Keeps its distance; its gaze builds while it sees you, then Searing Look | Put a pillar between you and it |
| Twist | **Twin Lamp** (unchanged) | A beam of light burns between the two while both stand | Never stand in the beam; break one to end it |

The nameplate's second line is the job (Swarm, Caster, Bomber, Spitter) and, for the twist, "Stay out of the beam", as in the Kiln and Foundry.

**No charger.** The Kettle is the Foundry's charger and stays there. The Inkpots already lunge down a red lane, so the Glarewell still asks you to step aside, and every pack in it is about light, shadow and cover. Four jobs is inside the 4-5 the vision allows.

Each job here answers with cover, which is the Glarewell's own verb: the Kiln teaches step aside, walk out, Quench and break the mender; the Foundry adds walk round a shield, drag a ring, keep a brute walking, break a pair together; the Glarewell adds pull into the light, hide from a look, burst in the open and keep out of a beam.

No new foe kinds, so FOE_AI_OWN_MOVE and FOE_AI_LUNGERS (sim/world.ts) don't change. The Inkpot stays in REINFORCE_KINDS, so the Glarewell keeps its reinforcement waves.

## The packs

Openers (trash: twice the foes at 30% health; a pack's single special foe, KILNTRASH_ONE, keeps its count, sim/halls.ts). Every opener is two jobs, and no other place uses it. The Twin Lamp joins KILNTRASH_ONE: the beam only runs between the first two lamps, so a doubled pack would have had two lamps with no beam.

| Id | Name | Foes (before trash doubling) | Jobs |
|---|---|---|---|
| lensbearer | The Lensbearer | 1 Lensbearer, 2 Inkpots (kept) | caster + swarm |
| brandkeeper | The Brandkeeper | 1 Brandkeeper, 2 Inkpots (kept) | bomber + swarm |
| lampeye | The Lampeye | 1 Lampeye, 3 Inkpots (kept) | spitter + swarm |
| lampsInk (new) | Lamps and Inkpots | 2 Twin Lamps, 2 Inkpots | twist + swarm |
| lampeyeBrand (new) | The Lampeye and the Brand | 1 Lampeye, 1 Brandkeeper | spitter + bomber |

Named: `lamps` the Twin Lamps (kept), `brandShades` Brand and Lens (bomber + caster, kept), `lampsBrand` Brand between the Lamps (twist + bomber, new; replaces `lensCharge`).

Hard (door guard): `lensShades` the Lensbearer and the dark (kept) or `lamps` (kept).

Left the Glarewell's lists: `shades` (one job), `shadeSpitters`, `shadeCharge`, `riftfall`, `lensCharge`. Their definitions stay (`riftfall` is a group-dungeon and raid opener; `shades` is a test route); their text uses the new name.

## Names searched (29 Nov 2026)

warcraft.wiki.gg (MediaWiki API: exact title and exact-phrase search), wowpedia (exact title), eight pages of wowsurvivors.com (home, guides, how to play, progression, updates, equipment, builds, tier list) and a web search for each as a game enemy:

- **Shade**: has a warcraft.wiki.gg page and 2,899 search hits (Shade of Xavius, Shade of Aran, Shade of Eranikus). Renamed.
- **Inkpot**: no page on either wiki; one warcraft.wiki.gg hit, an artist's "Inkpot Award". No game enemy named Inkpot on the web (only ink-themed foes in other games, such as Bendy and the Ink Machine's Ink Demon). Not on wowsurvivors.com. A plain pot word, like the Kiln's Crock.
- **Lensbearer, Lampeye, Brandkeeper, Twin Lamp**: no page on either wiki and 0 exact-phrase hits on warcraft.wiki.gg; not on wowsurvivors.com. Kept.

## Balance check

Smallest grid that answers "did the Glarewell get harder or easier": average skill (REACT=0.3 FORGET=0.2 STEPERR=0.5), HALLS=1, 20 seeds, 5 classes, the Glarewell at t7 (hero-t6-0) and t9 (hero-t8-0) from heroes-r2. No other place changes. Bar: within 3 of 20. Results are in the PR body.

## Open

- Art: the Inkpot still wears the Shade's wisp-of-shadow body (client/textures.ts drawShade, the 3D body); visuals re-glazes it as a black-glazed pot. The Halls theme "Shade colonnade" is a room name (shade as in shadow) and stays.
- Twin Jug (Foundry) and Twin Lamp (Glarewell) are both "twin" twists in neighbouring places. Their mechanics differ (break together against keep out of the beam); a later naming pass can revisit one.
- The Foundry's Kettle still charges in the Wrackline (`quayCharge`); that place drops it in its own pass.
- Next place: the Coldmarrow (teams/design.md item 7c).
