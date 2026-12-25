# The pre-launch save wipe (batch 7 step 6)

Decided 27 Nov 2026 (roadmap "What changes" > Saves): one save wipe before launch, with a thank-you title for early
players, instead of a save converter. **Built and switched off. It runs only at Checkpoint 7, and only on Steve's go.**

## What a wiped save keeps

- **The thank-you title, "the Early Kindler"**, earned and worn, so it shows under the class name on the hero card. Only
  saves that played at least one delve (any class) get it; a save that never delved is just made fresh. *Name for
  Steve's veto.* Searched 16 Dec 2026 on warcraft.wiki.gg/wowhead (no "Kindler" title or name found); it follows the
  banned-word rules in world.md (no Ember-/Cinder-/Ash- prefix, no "Delver", which WoW now uses for Delves titles).
- **The link code.** Links live in `save_links` / `link_codes` (migration 0009), not in the hero, so the wipe never
  touches them: every place already linked to a save keeps sharing it.
- Nothing else: level, gear, embers, classes, titles, Journal, Keys and records all start over.

## How it works

- Every save carries a **save epoch** (`HeroProfile.epoch`, none = 0). `sim/savewipe.ts` `SAVE_WIPE.epoch` is the epoch
  this build expects, **0 today**, so nothing is wiped.
- `wipeSave(h)` (sim/savewipe.ts): a save at or past the build's epoch comes back untouched, so a wiped save is never
  wiped twice. An older one becomes a brand new hero at the new epoch, with the title, and **one more `resets`**.
- The app runs it on the local save when it loads (client/save.ts) and on the cloud copy before comparing the two
  (client/main.ts `mergeCloud`), so an offline phone is wiped the first time the launch build opens, and a cloud copy
  wiped on the server still keeps its title against a fresh hero made on a new phone.
- `newerHero` prefers the higher epoch first, so a wiped save beats any old copy with more progress. Older builds don't
  know epochs, but they prefer the copy with more resets, which the wiped save has: an app from before launch left open
  on a phone takes the wiped save rather than pushing its old progress back up.
- "Reset all progress" after the wipe keeps the epoch, so the wipe doesn't run again (and gives no second title).
- **Server side**, `supabase/migrations/0012_save_wipe.sql` (written, **NOT applied**). Applying it wipes nothing. It adds
  `wipe_saves_for_launch(epoch, title)` (owner or service role only; does the same as `wipeSave` to every
  `hero_saves` row and returns how many it wiped and titled) and makes `store_save` refuse a save from an older epoch
  than the stored one (`{"ok": false, "reason": "old_save"}`).

## The one command at Checkpoint 7 (needs Steve's go)

In the same release, in this order:

0. Copy the database (closed-test.md F3): the wipe can't be undone, and Supabase's Free plan makes no backups by itself.
1. Migration 0012 (it changes no save): already in the live database, seen 25 Dec 2026.
2. Run, once, on the live database:

   ```sql
   select public.wipe_saves_for_launch(1, 'the Early Kindler');
   ```

   It answers `{"wiped": N, "titled": M}`. Running it again answers `{"wiped": 0, ...}`.
3. Ship the build with `SAVE_WIPE.epoch = 1` in sim/savewipe.ts, so saves held only on a phone are wiped too.

Nobody runs step 2 or 3 without Steve saying so in his own words.

## Checks

- `tests/savewipe.test.ts`: off at epoch 0; an old played save becomes title only; delves on a roster class count; a
  never-played save gets no title; a new-epoch save is untouched; never twice; a wiped save wins `newerHero` both ways
  and has more resets than the old copy; reset after the wipe keeps the epoch. Fixtures in tests/fixtures/savewipe/.
- `tools/savewipe-db.sh`: the SQL on a **throwaway local Postgres** (temp folder, socket only; stubs Supabase's auth
  schema and roles; applies 0001, 0009, 0012). Loads the same fixtures plus a linked second place, wipes twice, and
  checks every row equals `wipeSave`, the link row stays and `store_save` refuses the old save. Run 16 Dec 2026 on
  Postgres 16: ALL PASS (first call wiped 3, titled 2; second call wiped 0).
