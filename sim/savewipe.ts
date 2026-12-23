/**
 * Batch 7 step 6: the one save wipe before launch (roadmap "What changes" > Saves, decided 27 Nov; docs/design/save-wipe.md).
 *
 * Every save carries a save epoch (HeroProfile.epoch, none = 0). A build whose SAVE_WIPE.epoch is higher than a save's
 * wipes that save once: a brand new hero at the new epoch, keeping only the thank-you title (worn) if the save had played
 * at least one delve. The link code is not in the hero at all (save_links/link_codes, migration 0009), so it stays by
 * itself. The wiped save also takes one more `resets`, so an older build that doesn't know epochs still prefers it
 * (newerHero, mergeCloud) and can't push the old progress back up.
 *
 * SAVE_WIPE.epoch is 0 today: nothing is wiped. At Checkpoint 7, on Steve's go only, it becomes 1 in the same release
 * that runs `select public.wipe_saves_for_launch(1, 'the Early Kindler');` on the live database (save-wipe.md).
 * The SQL in supabase/migrations/0012_save_wipe.sql does exactly what wipeSave does; tools/savewipe-db.sh checks both
 * give the same saves on a throwaway local Postgres.
 */
import type { HeroProfile } from './hero';
import { newHero, savedRuns } from './hero';

export const SAVE_WIPE = {
  /** The save epoch this build expects. Raise it by one only at Checkpoint 7, on Steve's go. */
  epoch: 0,
  /** The thank-you title for players from before launch (Steve may veto the name). */
  title: 'the Early Kindler',
};

/** A save's epoch (saves from before this field are epoch 0). */
export function saveEpoch(h: Pick<HeroProfile, 'epoch'>): number {
  return h.epoch ?? 0;
}

/**
 * The save as this build should hold it. A save at or past `epoch` comes back untouched (the same object), so a wiped
 * save is never wiped twice. An older one comes back as a fresh hero at `epoch`, with the thank-you title earned and worn
 * if it had played any delve, and one more reset.
 */
export function wipeSave(h: HeroProfile, epoch = SAVE_WIPE.epoch, title = SAVE_WIPE.title): HeroProfile {
  if (saveEpoch(h) >= epoch) return h;
  const fresh: HeroProfile = { ...newHero(), epoch, resets: (h.resets ?? 0) + 1 };
  // Batch 10 step 2: the First Seal's purchase is not progress, so the wipe keeps it (free-part.md "Restore").
  if (h.bossPaid) fresh.bossPaid = h.bossPaid; // the server keeps the damage, so a paid world boss stays paid
  if (h.sealBroken) fresh.sealBroken = true;
  if (savedRuns(h) > 0) {
    fresh.titles = [title];
    fresh.wear = { title };
  }
  return fresh;
}

/** Whether this build would wipe `h` (for the one-time "thank you" note). */
export function wipesSave(h: HeroProfile, epoch = SAVE_WIPE.epoch): boolean {
  return saveEpoch(h) < epoch;
}
