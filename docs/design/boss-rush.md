# Boss Rush (top ten step 14, 11 Dec 2026)

Roadmap row 14, top-ten.md idea 10. Code: `sim/content/bossrush.ts` (RUSH_RUN, rushPlaces, rushOptions, carryOf,
applyRush), `World.rush` / `rushStart` in sim/world.ts, `startRush` / `rushLeg` / `rushLegEnded` in client/main.ts, the
Notice Board box (hub.ts `rushLine`), the end screen (ui.ts `showRushEnd`). Probe: `npx tsx tools/bossrush.ts`. Screens:
`node tools/rushshots.cjs <dir>` after `npm run build`.

## How it plays

- On the Notice Board from the Court's First Seal (Kiln tier 3 won, maxTier 4). Before that the box says how it opens.
- The bosses of every launch place whose door is open, in unlock order: the Kiln Mother and Dowager Bellows at the First
  Seal, then the Glass Heir, the Banked Queen and Aunt Ebb. Solo only.
- Each boss is a short run that starts at its boss door (like the opening's rematch). 3 Spark picks at the first door,
  1 at each door after, 30% of max health back between bosses (on what was left). Sparks, level and health carry.
- No Omens, Heat, world boss, Grit, Sealed Jar, Deeper Door or Relic. The tier's own rules stay.
- Banked once at the end: 2 embers per boss felled, and the best time per Rush length (`HeroProfile.rushBest`, per
  character) for a finished Rush. No loot, tier, Grit, win count or ladder best time. Not resumable (a closed page ends it
  with nothing banked).

## Rulings made while building

- **Every boss at the Rush's top tier, not each at its own unlock tier.** With the gear a hero has when the Wrackline
  opens (hero-t13), each boss at its unlock tier melted: the Glass Heir 14-21 s, the Banked Queen 10-26 s, the whole Rush
  90-138 s. At the last place's unlock tier (4 at the First Seal, 13 with all five) every boss meets the gear you have.
- **Six bosses, the Iron Uncle last, with bots** (top ten step 12, 11 Dec). He is a party boss (health share 4, Hammer
  Run picks the farthest hero), so his leg brings a Fill with bots party (bossrush.ts rushParty: fillClasses + standInGear,
  as a hub bot fill). He opens at tier 4 with the Foundry, so every Rush ends on him. The bots come in at the hero's
  level at the door and draft their own Sparks (they carry nothing between legs; they only play this leg). His health
  in a Rush is RUSH_RUN.partyBossHp 0.65 (bossHp is for the solo legs): at 1 the First Seal party (level 6, stand-in gear,
  no rooms) lost most fights at 75-115 s. 10 seeds every class: First Seal (hero-t4) 0.55 finished 49/50, Uncle med
  42-49 s; 0.65 finished 47/50, Uncle 50-62 s; full Rush (hero-t13) 50/50 both, Uncle 42-48 s at 0.65. Picked 0.65.
  **11 Dec: 0.55.** Top ten steps 9-10 (#1072) then gave him Red Iron (a spread every 21 s: every hero takes its own burst,
  12% of max health, more where marks overlap). With it the First Seal party's tank died near 60 s and the leg became a
  coin flip (Bulwark seeds 1-16: 8/16 finished; with Red Iron removed 16/16). First Seal (hero-t4), seeds 1-10, every
  class: 0.65 finished 38/50 (Uncle losses 10, Uncle med 47-62 s); 0.55 finished 43/50 (Uncle losses 5, med 42-49 s).
  Full Rush (hero-t13) at 0.55, seeds 1-5: 25/25, Uncle 31-38 s. The normal Hammerdeep (no Rush) keeps his full health.
  Best times are per Rush length (rushKey), and every length grew by one, so old bests never meet the new lineup.
- **No Omens**, so best times compare week to week. A leaderboard waits for Season 1 (needs the server replay check).

## Check (20 seeds, average skill bot, 11 Dec)

| Lineup (hero file) | Finished, every class | Rush median s (Ember/Cut/Bul/Lumen/Slag) | Boss medians |
|---|---|---|---|
| Kiln + Foundry (hero-t4) | 20/20 | 127/102/98/120/148 | 39-100 s |
| 4 bosses (hero-t10) | 20/20 | 190/163/129/192/268 | 28-82 s |
| 5 bosses (hero-t13) | 20/20 | 171/160/151/223/259 | 13-62 s |

Done-when (10+ of 20 per class) holds with room. Watch: nobody loses, so the Rush is a time trial more than a test;
if the playtest panel finds it flat, raise `RUSH_RUN.bossHp` (1.5 made Slagbinder's Foundry 159 s at the First Seal, so
any raise should be per lineup).

## Open

- ~~The run HUD said "Fight 5 of 5" during a Rush leg.~~ Fixed (QA 11 Dec): the HUD says "Boss N of M", and a leg opens on a "Boss Rush / Boss N of M: <boss>" banner instead of the rooms line.
- Event log: run_start mode 'rush' is sent once per Rush, run_end once at the end.
