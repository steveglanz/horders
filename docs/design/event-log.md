# Event log spec (vision v2, Checkpoint 1)

**Status (29 Nov 2026): built.** Client: client/telemetry.ts (queue, RunWatch, Telemetry), wired in client/main.ts,
client/GameScene.ts (watch, pick) and client/hub.ts (ability options); Settings row "Play stats" (client/settings.ts).
Server: supabase/migrations/0010_play_events.sql, applied only after Steve's yes. Privacy page wording approved by
Steve 29 Nov 07:22Z ("Do whatever a normal or standard privacy wording would be") and is in client/public/privacy.html
("Play statistics"). See "As built" at the end for where the build differs from this spec.

Pillar 5 (one world, one voice, honestly made) and the "how we know it works" rule: bots measure fairness, humans measure fun. This is the spec only. It goes live on the public web build in Checkpoint 2 (engineering queue item 4), and the privacy page changes in that same PR, never before.

Sources: docs/design/vision/vision.md (Checkpoint 1 engineering row; section "How we know it works"), proposal-product.md ("Event log"), redteam.md (web build retention test: "at least 30% of web players start a second run").

## Rules
- **Anonymous.** Rows carry the Supabase anonymous user id the game already makes for cloud saves (client/cloud.ts), nothing else that points at a person. No name, email, device id, advertising id, IP address, location or free text. The table has no IP column, and the client never sends one.
- **Small and fixed.** About 12 event names, each with a fixed set of fields. A new event or field is a PR that edits this page, the migration and the privacy page together.
- **Never blocks play.** Events go into a queue in memory and localStorage (at most 200, oldest dropped), sent in one batch every 30 s, on run end and on `visibilitychange` to hidden. Offline, they wait. A failed send is dropped after 3 tries. The game never waits for a send.
- **Off switch.** Settings > "Send anonymous play stats" (on by default on the web build; the store builds follow the store rules at Checkpoint 7). Off clears the queue and sends nothing.
- **Not in the sim.** The sim (sim/) stays pure and deterministic. client/telemetry.ts reads World events and summaries the client already gets, as the end screen does.
- **Kept 13 months, then deleted** by a scheduled delete in the same migration (pg_cron if the free tier allows it, otherwise a weekly SQL run in the dashboard until it does). Delete my account removes the player's rows at once.

## The events

Every row also has: `user_id` (anonymous auth id), `session` (random id per app open, made on the device), `build` (git short sha), `platform` ('web' | 'ios' | 'android'), `at` (server time).

| # | Event | When | Fields (`data` jsonb) | Question it answers |
|---|---|---|---|---|
| 1 | `app_open` | App or page start | `first` (bool: first open on this device), `view` ('portrait' or 'landscape'), `renderer` ('3d' or '2d') | How many people come back (D1, D7) |
| 2 | `tutorial_step` | Each tutorial step passed | `step` (id from the tutorial script), `secs` (since first open) | Where new players stop |
| 3 | `run_start` | Delve starts | `run` (random id), `dungeon`, `tier`, `cls`, `party` (heroes, bots), `mode` ('delve', 'quick', 'daily', 'keys'), `omens` | What people play |
| 4 | `fight_end` | A pack or boss cleared, or the run lost in it | `run`, `kind` ('trash', 'named', 'boss', as tools/matrix.ts), `enc` (encounter id), `secs`, `won` | Do humans stay inside the fight budgets |
| 5 | `run_end` | Delve ends | `run`, `won`, `secs`, `fights` (cleared), `level`, `cause` (killing blow's source name on a loss, as on the loss screen), `embers` (earned) | Wins, run length, top causes of death |
| 6 | `draft_pick` | In-run pick (Sparks from Checkpoint 2; today's talent draft until then) | `run`, `picked` (id), `offered` (ids) | Pick rate against win rate, dead cards |
| 7 | `ability_option` | An ability option chosen on the hub | `cls`, `slot`, `option` | Which options people use |
| 8 | `system_seen` | A system's first appearance on screen (forge, Keys, Omens, Journal...) | `system` (id) | Is the unlock curve reaching people |
| 9 | `quit_mid_run` | Page hidden for over 60 s, or app closed, mid-run | `run`, `secs`, `fight` (current fight index) | Where runs are abandoned |
| 10 | `offer_viewed` | The unlock offer shown (Checkpoint 7) | `where` ('end screen', 'hub', 'locked place') | Does the offer reach people |
| 11 | `purchase` | The First Seal through the store (batch 10 step 5, client/seal.ts) | `kind`: 'broken' (bought, or a waiting purchase went through), 'restored' (an earlier purchase found by Restore or a check), 'pending' (Ask to Buy, a pending payment), 'refunded' (the server re-sealed it) | Checkpoint 8's buy rate (tools/weeklyreport.ts section 7: tutorial finishers with a 'broken' row), restore problems |
| 12 | `session_end` | Page hidden, or app to background | `secs` (session length), `runs` (started this session); `errors` counts and `late`/`gone` (14 Dec, see "crash and error counts" below) | Session length, runs per session |

No event carries a price, a store receipt or a payment id: the stores report money. Events 10 and 11 only start in Checkpoint 7.

## The table (migration 0010, written with the CP2 PR)

```sql
create table public.play_events (
  id       bigint generated always as identity primary key,
  user_id  uuid not null references auth.users (id) on delete cascade,
  session  uuid not null,
  event    text not null check (event in ('app_open','tutorial_step','run_start','fight_end','run_end','draft_pick',
                                         'ability_option','system_seen','quit_mid_run','offer_viewed','purchase','session_end')),
  build    text not null check (length(build) <= 16),
  platform text not null check (platform in ('web','ios','android')),
  data     jsonb not null default '{}' check (pg_column_size(data) <= 1024),
  at       timestamptz not null default now()
);
create index play_events_event_at on public.play_events (event, at);
alter table public.play_events enable row level security;
-- No select, update or delete policy: players can't read the table, even their own rows. Inserts go through one function.
```

- **Writes:** one `security definer` function, `log_events(p_events jsonb)`, granted to `authenticated` only (the anonymous session already is). It takes up to 50 events per call, sets `user_id` from `auth.uid()` (never from the client) and `at` from the server, and drops events with unknown names. A per-user cap (about 2,000 rows a day) stops a broken client filling the free tier.
- **Reads:** only from the dashboard SQL editor and the weekly report (Checkpoint 7), by the project owner. No client read path.
- **Delete my account:** `delete_my_account()` (0008) gets `delete from public.play_events where user_id = uid;` in the same migration, as its header asks for any new table.
- **Size check:** about 40 events per player per day at about 300 bytes each is 12 kB; 1,000 daily players for 13 months is about 4.7 GB before compression, so the free tier (500 MB) holds about 1 month at that size. At the web test's scale (hundreds of players) it fits for the whole 13 months. Revisit retention, or roll up `fight_end` into daily counts, before the store launch.
- **Applied only after Steve says yes**, through the dashboard SQL editor as before (engineering brief, "Supabase").

## Privacy page line (lands with the CP2 PR, needs Steve's OK)

client/public/privacy.html "The short version" today says "There are no ads, no analytics or tracking". With the event log it becomes:

> There are no ads and no tracking across apps or sites. The game sends anonymous play stats (for example which dungeon you played, how long a fight took and how a run ended) tied only to the same random id, so we can see what is too hard or too long. You can turn this off in Settings. Nothing is sold or shared.

and "What is stored, and why" gets a row: "Play stats: the events listed on this page, kept 13 months, removed at once by Delete my account." The page lists the 12 event names. The store privacy labels (Checkpoint 7) declare "Gameplay content / Product interaction, not linked to identity, not used for tracking"; app-stores checks that wording against both stores' forms then.

## What reads it
- Checkpoint 2: the grey-box web test counts `run_start` per `user_id` (target: 30% start a second run) and `fight_end` medians against the budgets.
- Checkpoint 7: a weekly one-page report (top causes of death, dead Sparks, fight medians by class and place, D1 and D7).
- Bots stay the merge gate (tools/matrix.ts); the event log never blocks a merge.

## As built (29 Nov 2026)
- **Purchase (17 Dec 2026, batch 10 step 5):** `purchase` is sent by the store apps' Seal shop (telemetry.seal), one
  row per change on that phone: no price, no store receipt, no transaction or order id. The table already accepted
  it (migration 0010), so no migration. It can only fire once the store sells `horders.seal`. A 'broken' later refused
  by the server is not taken back in the log (the phone re-seals; the weekly report still counts it as a buy).
- **Sent today:** app_open, tutorial_step, run_start, fight_end, run_end, draft_pick, ability_option, quit_mid_run,
  session_end, purchase (store apps only). The table also accepts system_seen and offer_viewed, but nothing sends them yet; the privacy
  page lists only what is sent, so adding a sender means editing that page in the same PR.
- **tutorial_step** steps: `wake` (the title shows), `opening_start` (the opening delve starts), `opening_home` (it is won).
- **fight_end** follows tools/matrix.ts: a Halls pack's seconds run from awake to cleared (shrines and skipped fork
  doors left out), C/D/E and named gates are `named`; an arena fight (daily bounty) is `named` when a named elite spawned
  in it; the boss runs from bossSpawn. A loss adds one `won: false` row for the fight it was lost in.
- **run_end** `cause` is Player.lastHurtBy (the end card's "Felled by"), only on a loss. `embers` is RunRewards.embersGained.
  `blueprint` (added 29 Nov, Blueprints step 5) is RunRewards.blueprint, the Spark or Relic Blueprint id the run found, only
  when it found one (a field in `data`, so no migration). It shows how fast real players get Blueprints against the bots.
- **quit_mid_run**: Leave delve (with run_end won false), the page closing mid-delve (pagehide), or the page hidden a
  minute or more mid-delve and then shown again. `fight` is the fights finished so far.
- **session_end** fires each time the page is hidden; `secs` counts from the session's start, so take the last row per
  session. Back after 30 minutes or more is a new session (new id and an app_open with `first: false`).
- **Not logged:** ?stress runs, co-op guests' runs (the host logs the party run), and a delve picked up again after the
  page closed (pause/resume): its run id was lost with the page, so it ends with no run_end.
- **Off switch** is "Play stats" On/Off in Settings (the display rows, pause menu and hub). Delete my account also
  clears the local queue.
- `build` is BUILD_ID (the per-build id from vite's __HORDERS_BUILD__), not the git sha.
- Retention: prune_play_events() deletes rows older than 13 months; the migration schedules it daily with pg_cron and
  says so in a notice if pg_cron can't be turned on (then run it weekly by hand).

## As built: the new systems (11 Dec 2026, roadmap "Next batch" step 3)
Data fields only, inside `data` jsonb, so migration 0010 is unchanged (no new event name, no new column). Each field is
there only when the run had the system. The privacy page's Delves line names them (date moved to 11 December 2026).
- **run_start `dares`**: the Dares the World kept (World.dares), so a party, the opening, a key run or a Quick Delve never
  logs any. To read it, run_start now waits for the first sim step (Telemetry.watch); any other event, or the page
  going away, sends it first, so the order of rows is unchanged.
- **run_end `jar`**: what the Sealed Jar broke into (`spark`, `relic`, `embers`, `cracked`), or `sealed` when the hero
  reached it and left it. No field when the run had no jar or never cleared its door guard.
- **run_end `job`**: `{ kind, secs, done }` for the job room (`ember`, `hearth`, `seals`): seconds from its pack waking to
  its clear, `done: false` when the run was lost or left in it. No field when the room never woke (the Kiln's hard door).
- **run_end `fusions`**: the Fusion ids among the hero's Sparks (TALENTS with `fusion` parts).
- **run_end `legs`**: Boss Rush only, each felled boss's seconds.
- **run_end `deeper`** and **`deeperSecs`**: after a won delve whose Deeper Door card shows, run_end waits for the choice:
  `left`, or `won`/`lost` with the room's seconds. `taken` means the page went away in the room, `offered` that the
  player never answered the card (started another delve, or the page was hidden). Waiting run_ends go out when the page
  is hidden, so a choice made after coming back is not logged.
- A run_end with every field is about 400 bytes of JSON, under the table's 1 KB check.

## As built: the loot chase (22 Dec 2026, roadmap batch 17 step 8)
Data fields only, so migration 0010 is unchanged (no new event name, no new column). The privacy page's Delves line names
them (date moved to 22 December 2026).
- **run_start `key`** and **`keyLower`**: a Key run's level, and `true` when the player picked it under their own Key there
  (keyLevelOf). Only on `mode: 'keys'`; `keyLower` is left out at their own Key.
- **run_start `craft`**: Delver's Craft ranks bought, 0-5, on every delve. A row without it is from an older build.
- **run_start `refires`**: Refires bought since the last logged delve, when any. Plain Upgrades under the Forge cap don't
  count. Kept in localStorage (`horders.refires.v1`) over a page load; Play stats Off and Delete my account clear it.
- **run_end `chest`**: the won delve's chest, `wooden`, `iron`, `gilded` or `hoard` (RunRewards.chest.kind).
- **run_end `better`**: whether any gear won beat what was worn when the delve started (`beatWorn`, the count
  tools/keyups.ts makes): a piece the end screen calls better, one already put on, or a worn piece a Treasure copy raised.
  No field when the run brought no gear home. The Deeper Door's item is not counted. A piece with stronger stats but a
  lower item level, still in the Bags, is not "better", as on the end screen.
- **Fixed with it:** since 11 Dec (when run_start began to wait for the first sim step) every delve's `run_start` was
  logged twice, with the same `run`. In rows from builds before this one, count `run_start` by distinct `run`; the
  weekly report's joins already take one per run.

## As built: crash and error counts (14 Dec 2026, roadmap batch 3 step 6)
Checkpoint 7 needs 99.5%+ crash-free sessions. The counts ride inside `session_end`'s `data` (migration 0010 fixes the
event names, `data` is free), so there is no migration. Code: `Telemetry.error` and `watchErrors` in client/telemetry.ts,
wired in client/main.ts (not in ?stress runs).
- **`errors`** (only when something went wrong): `error` (uncaught script errors, window `error`; failed image or sound
  loads have no message and are skipped), `rejection` (unhandled promise rejections), `glLost` (a WebGL context lost, the
  3D view goes black), `stall` (a frame over 2 s while the page stayed in front), each a count, plus `first`: up to 3
  different samples `{ k, m, p, f? }`: the kind, the message cut to 80 characters with web addresses cut to their file
  name, the place (the live delve's dungeon, or `hub`) and, for script errors, file:line:col in the build's bundle.
  "ResizeObserver loop" messages are browser noise and not counted.
- Counts go out with each `session_end` and start again from zero, so a session's total is the **sum** over its rows.
  The build is the row's `build` column (BUILD_ID).
- **Late rows:** the live page's session, build, whether it is in front and its unsent counts are kept in localStorage
  (`horders.errors.v1`). At the next open, a page that never sent its last `session_end` gets one for its own session
  and build with `late: true`, its counts, and `gone: true` when it died in front (a renderer crash, or the phone killing
  the app in front). A reload or a tab closed in front is a clean exit in Chromium (it hides the page first; checked by
  tools/errorcheck.cjs); not yet checked on iOS Safari.
- Play stats Off and Delete my account clear the kept counts too. Checked by tests/telemetry.test.ts and
  `node tools/errorcheck.cjs` after `npm run build` (forced error and rejection reach the queued `session_end`; a
  reload leaves no late row; a crashed renderer sends `gone: true` next open).

**Saved query: crash-free sessions by build** (dashboard SQL editor). A session crashed when it had any uncaught error,
unhandled rejection or lost WebGL context, or died in front (`gone`). Stalls are shown apart, as stall-free.
```sql
with s as (
  select build, session, min(at) as first_at,
    bool_or(coalesce((data->'errors'->>'error')::int, 0) + coalesce((data->'errors'->>'rejection')::int, 0)
            + coalesce((data->'errors'->>'glLost')::int, 0) > 0
            or coalesce((data->>'gone')::boolean, false)) as crashed,
    bool_or(coalesce((data->'errors'->>'stall')::int, 0) > 0) as stalled
  from public.play_events
  where event = 'session_end' and at > now() - interval '30 days'
  group by build, session
)
select build, min(first_at)::date as first_seen, count(*) as sessions,
  count(*) filter (where crashed) as crashed,
  round(100.0 * count(*) filter (where not crashed) / count(*), 2) as crash_free_pct,
  round(100.0 * count(*) filter (where not stalled) / count(*), 2) as stall_free_pct
from s
group by build
order by first_seen desc;
```
Top errors of one build: `select e->>'k' as kind, e->>'m' as message, e->>'p' as place, e->>'f' as at, count(*) from
public.play_events, jsonb_array_elements(data->'errors'->'first') as e where event = 'session_end' and build = '<id>'
group by 1, 2, 3, 4 order by 5 desc limit 20;`

## As built: Checkpoint 7 numbers (15 Dec 2026, roadmap batch 6 step 8)
Checkpoint 7 asks for tutorial finish 90%+, 40%+ reaching the free part's end, day-1 and day-7 return and 99.5%+ crash-free
sessions. Two readers, same rules, no new event, field or migration:
- **`tools/cp7numbers.sql`**: one select for the dashboard SQL editor, a row per measure with PASS/FAIL against its bar.
  Report time is `now()` on its first line; put a time there to look back.
- **`tools/cp7numbers.ts`**: the same on exported rows (JSON array or JSON lines; `data` may be a JSON string, as a CSV
  export gives it), plus stall-free sessions and crash-free by build: `npx tsx tools/cp7numbers.ts <rows> [time]`.
- Checked only on made-up rows: `tests/fixtures/cp7-events.json` (written by `node tools/cp7fixture.mjs`, 11 players,
  162 rows since the weekly report's rows were added, every edge case below), answers worked out by hand in `tests/cp7numbers.test.ts`. `bash tools/cp7sqlcheck.sh`
  runs the SQL on the fixture in a throwaway local Postgres (select only, nothing stored) next to the script: both give
  9/10, 4/10, 5/8, 2/4, 18/22 at 2026-12-20, and the same at a look-back time (free end 3/8 at 2026-12-18 11:00).

The rules:
- **New player:** a user_id with an `app_open` whose `first` is true; their start is the earliest such row (blocked
  storage makes every open say first, so a later one never moves it). A player whose opens all say `first: false` began
  before the rows and is left out of every player measure. Link codes share one user_id across devices, so a second
  device is not a new player.
- **Tutorial finished:** new players with a `tutorial_step` of `opening_home` (the opening won). Bar 90%.
- **Reached the free end:** new players with a won `run_end` whose `run_start` (same `run`, same player) was tier 6 or
  more (`FREE_LAST_TIER`), mode `delve`, in any place (16 Dec 2026, roadmap batch 7 fix step 7a: the Court's First Seal
  stands on the tier 7 door, [free-part.md](free-part.md), and tiers are one ladder across places; it used to be Kiln
  tier 3+). A Quick Delve does not count. A `run_end` whose `run_start` never arrived can't be placed and is not counted.
  If the Seal moves, change `FREE_LAST_TIER` and the 6 in the SQL together. Bar 40%.
- **Day-1 / day-7 return:** an `app_open` 24-48 h / 168-192 h after the player's own first open, in hours, so no time
  zones. Only players at least 2 / 8 days old at the report time count, so new players never pull it down. Checkpoint 7
  sets no bar; soft launch wants 30% / 10%.
- **Crash-free sessions:** as the saved query above (error, rejection or glLost above 0, or `gone`, on any of the
  session's `session_end` rows); a stall is not a crash. Sessions with no `session_end` row are not counted. Bar 99.5%.
- Rows after the report time are left out.

## As built: the weekly report (17 Dec 2026, roadmap batch 9 step 6)
Checkpoint 7's "weekly one-page report from the event log". No new event, field or migration; read-only.
- **`tools/weeklyreport.ts`** on exported rows (as cp7numbers: JSON array or JSON lines, `data` may be a JSON string):
  `npx tsx tools/weeklyreport.ts <rows> [report time]`. Nine sections: (1) the five gate numbers (cp7numbers, all rows up
  to the report time); (2) top 5 causes of death by place; (3) dead Sparks (offered, never picked); (4) fight medians by
  place, class and kind (won fights, seconds, with the count won of all); (5) D1 and D7 by first-open week (Monday UTC,
  cp7numbers' day-N rules); (6) crash-free sessions by build; (7) the buy rate; (8) the loot chase: won chests
  by kind and how often one beat what was worn, Delver's Craft ranks, Refires; (9) Key runs by place, own or lower, with
  the median level. Sections 2, 3, 4, 6, 8 and 9 read the 7 days up to the report time. Placing a death or a fight uses its run's `run_start` (same `run`, same player): `dungeon` and `cls`; a row whose
  run_start never arrived is left out. A run left with Leave delve has no `cause` and is not a death. Every mode counts.
- **`tools/weeklyreport.sql`**: the same page as one select for the dashboard SQL editor (columns `section`, `k1`-`k3`,
  `n`, `of_total`, `val`; `section` is 1-9 as above). Report time `now()` on its first line.
- **Checked only on made-up rows:** the fixture above gained deaths, fights and Spark picks (no new player, open or
  session, so every Checkpoint 7 answer is unchanged); answers worked out by hand in `tests/weeklyreport.test.ts`.
  `bash tools/weeklysqlcheck.sh` runs the SQL on the fixture in a throwaway local Postgres and fails unless it gives the
  same rows in the same order as `weeklyreport.ts --rows`, at 2026-12-20 and at a look-back time (42 and 37 rows).
- **At Checkpoint 7, on Steve's go only** (nothing reads the live table before then): once a week, paste
  `tools/weeklyreport.sql` into the Supabase dashboard SQL editor and run it (read-only), or export the week's
  `play_events` rows as CSV or JSON and run `npx tsx tools/weeklyreport.ts <file>`. Keep the export off the repository
  and project files (it holds user ids). If a rule changes, change the script, the SQL and the test together and re-run
  `tools/weeklysqlcheck.sh`.
