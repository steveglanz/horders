# Quick Delve and the Notice Board (1.0 CP6)

Pillars: 1 (pocket dungeon night) and 3 (short, fair, always pays). Plan of record: docs/design/roadmap.md vision v2 ("Quick Delve: daily seed, about 4 min, Halls map, leaderboard checked by replaying the run on the server") and vision/vision.md section 4 ("one seed for everyone that day, about 4 min, two fights and a boss in a normal Halls map, with a daily leaderboard") and section 9. Unlock: docs/design/unlock-curve.md ("The Notice Board (building 2): Quick Delve, after the third finished delve").

## What a player sees

- After their **third finished delve** (won or lost, any class), a **Notice Board** chip appears in delve prep (★ Notice Board). It says **New** until opened, then **pick N** while a Weekly Cache pick waits, else **+N** (today's embers) until today's Quick Delve is paid.
- The Notice Board sheet: the Hearthkeeper's first line once ("One run is posted for all of Wick today. The fastest names go up here."; Steve may veto), then **Quick Delve**, then the **Weekly Cache** (moved here from its stand-in chip; before the first counted win it shows how it fills).
- **Quick Delve**: today's place and tier, "2 fights and the boss", the day's twist (one Omen), first win today +embers, a **Quick Delve** button (**Run again** once paid), "Same map and seed for everyone today. A win posts your time.", and **Today's fastest, tier N** (top 5 and your rank, or "No times yet today").
- On desktop (no tab mode) the same Notice Board box is drawn inline in delve prep.

## Rules (code)

- The day's run is `bountyFor(day, maxTier)` (sim/content/bounty.ts), unchanged: seed, place (Kiln, Foundry or Glarewell; the Kiln when the day's place is locked), route [named, hard, boss], one twist. Tier = best tier minus 1. Pay = 30 + 6 x tier on the first win of the day. A side run: no tier ladder, no Grit, no Blueprints, no forks.
- **New:** it is played on a small fixed Halls map, `genQuick` (sim/halls.ts): R0 entrance, R1 = A (the named fight), R5 = B (the hard fight, door guard), then the boss door. The map takes no draws from the run's rng (no fork roll), so everyone gets the same map and packs. `hallsCheck` accepts it (no C, walk 2,400-3,600 = `QUICK_WALK`; it measures about 3,040).
- Unlock: `boardOpen(h)` (sim/noticeboard.ts) = `savedRuns(h) >= CACHE.boardRuns` (3). The old "tier 2 unlocked" rule (`BOUNTY.unlockTier`) is gone.
- Names: code and save keep "bounty" (World.bounty, HeroProfile.bountyDay, RunSummary.bounty, `bounty_bests`), so old saves and the live board carry on. Player text says Quick Delve everywhere (hub, end-screen pay line, the deed text, privacy and delete-account pages).

## Leaderboard

- Uses the board already live from migration 0006 (`bounty_bests`, `submit_bounty`, `top_bounty`): one board per UTC day per tier, fastest first, 40-1,800 s accepted, one submit a minute. **No migration needed.**
- **Not yet replay-checked.** The roadmap asks for the server to replay the run before a time counts. The input log already exists (client/resume.ts RunLog, used by pause/resume), so the client can send opts + inputs. What's needed, all on Steve's list because each needs his yes: (1) a server function that runs the sim (a Netlify Function or Supabase Edge Function; it needs the sim bundled for Node/Deno), (2) a migration so `submit_bounty` only accepts rows written by that function (service role) or a `verified` column, (3) the service-role key stored as a secret. Until then the server checks what it can (today only, sane times, rate limit), as today.

## Measured (bots, tools/bounty.ts, which now plays the map; ARENA=1 for the old arena)

8 days each, fresh level-1 hero, no gear, full skill:
- best tier 2 (Kiln t1): Emberwright 8/8 125 s (arena 122 s), Bulwark 8/8 133 s (arena 138 s), Lumen 8/8 165 s.
- best tier 7 (t6): Emberwright 7/8 150 s, Duskblade 8/8 190 s, Lumen 8/8 265 s.
So 2-4.5 min for bots; people are slower than bots, so about 3-5 min, inside fight-budgets.md (3-5 min, not gated). If playtests or the event log (mode 'daily') say it runs short, add one trash room before A.

## Checks

- tests/bounty.test.ts: the map (hallsCheck clean, A = named, B = hard guarding the door, same map for the same day), the board lights after 3 finished delves; tests/halls.test.ts updated (a bounty run now has a map).
- `npm run build && node tools/boardshots.cjs <outDir>`: 320 px, iPhone 15 Pro Max, desktop. PASS 29 Nov. Shot docs/design/shots/notice-board-320.png.

## Open

- Server replay check (above). The deed and title "Bountysworn" (banned "-sworn") is renamed **Board Regular** (searched clean on warcraft.wiki.gg + wowpedia; Steve may veto). Saves that earned or wear it are renamed on load (TITLE_RENAMES in sim/hero.ts toTree).
- The Notice Board as a lit building when the hub becomes the town (visuals: lit and cold states).
- Event log `cache_pick` field (Weekly Cache follow-up) still open.
