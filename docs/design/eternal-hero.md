# Eternal Hero: what it does well, what players complain about, how Horders differs (11 Dec 2026)

Game design team. Steve said "Yes, add it" (11 Dec 2026, 04:56Z) to: study what's public about Eternal Hero, list what it does well and what players complain about, and add what fits to the roadmap. We read its public pages; nobody played it (no phone in reach of this team). We copy no names, art or content from it.

## Sources (read 11 Dec 2026)
- App Store page, https://apps.apple.com/us/app/eternal-hero-mmo-action-rpg/id6503089848 (copy from 3 Nov 2026): 4.6 stars from 2.2K ratings, 818 MB, free with in-app purchases: packs $0.99-$99.99, Hero Pass $4.99, Hero Pass Plus $9.99, Trade Skill Pass $9.99, Remove Ads $14.99. Latest notes (v4.3.2): bug fixes, Auto Quest, Auto Rift, a Dailies checklist, a stat removed, "simplified modes and difficulties", a free pass trial.
- Google Play, https://play.google.com/store/apps/details?id=games.rivvy.eternalherorpg (en_AU, updated 9 Dec 2026): 4.6 stars from 20.9K reviews, 1M+ downloads, "contains ads", "in-game purchases (includes random items)". Older copy (en_IN, Oct 2026), v4.1.3 notes: the weekly dungeon challenge is "now open all week ... with no weekend closure".
- GameBrain summary of 915 reviews, https://gamebrain.co/game/eternal-hero-action-rpg: 71%, 35 positive gameplay mentions, 59 negative monetization mentions, median play time about 4 hours.

What it is: an open-world online action RPG: 9+ classes, 120+ weapons and items, real-time co-op dungeons, scaling dungeon challenges with leaderboards, clans and clan brawls, mounts, pets, world bosses, hero inspection.

## What it does well
1. **It proves the audience.** Over a million Android installs and 4.6 stars for WoW-style classes and co-op dungeons on a phone.
2. **Weapon variety keeps fights fresh** ("the diverse weaponry keeps it from being repetitive and stale", GameBrain).
3. **A developer players can see.** "Dev is active with the community, listens and talks to us" (Play, 22 Nov 2026); frequent updates and events.
4. **No forced ads** is a selling line in its own description, and reviewers repeat it.
5. **Social glue:** clans, chat, hero inspection, leaderboards and timed challenges.
6. **It is cutting, not adding:** its latest update removes a stat and simplifies modes and difficulties for new players.

## What players complain about
1. **Pay to win, worst at events.** "near impossible to advance the story unless you're paying" (App Store, 19 Dec 2025); "the most pay to win event ever" (Play, Aug 2026); full event gear costs money (Play, Nov 2026). 59 negative monetization mentions on GameBrain, the top complaint.
2. **Crashes and slowdowns, worst after updates.** "it crashes immediately, after so many tries I can finally get in", even on lowest settings (Play, Sep 2026); "now a slideshow" after a big update (GameBrain).
3. **Chores and time gates.** A daily quest needs "more than 3 hours" online, the screen blacks out when idle unless you pay (Play, Jan 2025), and the weekly challenge used to close at weekends.
4. **Grind** at higher levels and bosses; slow progression (App Store, GameBrain).
5. **Unclear upgrade systems:** "refine" and salvaging are confusing (App Store, Jan 2025).

## How Horders differs (design rulings)
- **One price, never sell power** (already the plan, top-ten.md idea 5 and 8). Our store text can say what Eternal Hero's players ask for: no ads, no packs, no pass, no paid events. Every event or season reward is earned in play.
- **Short sessions, no chores (new rule).** No daily or weekly task asks for more than one delve at a time, nothing closes at weekends, and nothing punishes idling. Today this holds: Quick Delve is 3-5 min (quick-delve.md), the Weekly Cache counts wins, not hours (weekly-cache.md). Any new board, season or event task must keep it.
- **Small and steady.** It is 818 MB and its reviews punish crashes and slowdowns after updates. We stay small (assets/ is 360 KB today, plus music) and add a speed check that fails a PR which makes a place stutter on a phone (step 15). Top-ten step 7 already covers the boss-kill crash test.
- **Every upgrade explains itself.** The Forge already has a one-line hint (client/hub.ts ~1277: "Upgrade raises item level. Temper rerolls the weakest bonus stat. Salvage breaks spare gear into embers.") and Salvage all shows what breaks first. Ruling: any new upgrade system ships with one such line. No step needed.
- **Not taken:** open world, mounts, pets, clans, PvP. They fight our pocket-delve pitch and our keep-it-simple rule. Leaderboards stay with Season 1 (they need the server replay check).
- **Taken, small:** hero inspection, as the cheapest piece of its social glue that fits a party game (step 16).

## Roadmap steps added (roadmap.md, top ten table)
15. **Steady on every phone** (pillar 4): CI plays each launch place in the 3D build at 390x844 for 60 s and fails on a console error or any frame over 250 ms after load (the same bar as step 7); the build's download size is printed in the PR check. Done when green on main for every launch place.
16. **Look at your party** (pillar 1): in co-op, tap a party hero (lobby or end screen) to see their class, gear score, worn Treasures and Sparks taken this run; bots too. Read-only, no trading, no chat. Done when shots at 390x844 show it for a real hero and a bot.
