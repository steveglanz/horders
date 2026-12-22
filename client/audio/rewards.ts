/**
 * End-of-run unlock sounds. The run's victory or defeat sting plays first, then a
 * chime for each thing the run unlocked, in the order the end screen lists them:
 * an achievement gets the big one, a Blueprint (1.0 CP4) its own sting, a new season-track level its own sting, a
 * Delver's Key move a key turning (up, fast or down), an in-season win (the season's own dungeon) a spark chime, and a
 * title or a season, collection or weekly reward a smaller one, and anything new in the Seen log a page turning. Achievements come
 * first, so a cap of three never drops one. Pure, so it can be tested.
 */
import type { RunRewards } from '../../sim/hero';
import type { RushRewards } from '../../sim/content/bossrush';
import type { SoundId } from './sounds';

export interface TimedCue {
  id: SoundId;
  /** Seconds after the end screen opens. */
  at: number;
}

/** Leave the victory fanfare (about 1.7 s) room before the first unlock. */
const FIRST = 1.8;
const GAP = 0.9;
/** More than this many in one run would just be noise: the end screen lists them all. */
const MAX = 3;

/** Which sound the Delver's Key's move gets, if it moved. */
function keyCue(r: RunRewards): SoundId | undefined {
  if (r.keyFrom === undefined || r.keyTo === undefined) return undefined;
  // Batch 16 step 5zzd: a loss the Key floor holds (keyNext) didn't move the Key, so no down sound.
  const d = (r.keyNext ?? r.keyTo) - r.keyFrom;
  return d > 1 ? 'keyFast' : d > 0 ? 'keyUp' : d < 0 ? 'keyDown' : undefined;
}

export function rewardCues(r: RunRewards | undefined): TimedCue[] {
  if (!r) return [];
  const ids: SoundId[] = [
    ...(r.achievements ?? []).map(() => 'achievement' as const),
    // 1.0 CP4: a Blueprint found (a new Spark or Relic for the pool): its own sting, never dropped for smaller unlocks.
    ...(r.blueprint ? ['blueprint' as const] : []),
    // A season-track level: its own rising sting.
    ...((r.seasonTo ?? 0) > (r.seasonFrom ?? 0) ? ['seasonUp' as const] : []),
    // P3: the Delver's Key moved (a fast clear moves it two or more).
    ...(keyCue(r) ? [keyCue(r)!] : []),
    // A win in the season's dungeon (SeasonDef.dungeon, e.g. the Hammerdeep in the Deep Bellows) paid extra marks.
    ...(r.seasonFeatured ? ['inSeason' as const] : []),
    // Step 4 of the 11 Dec batch: the mastery card's "New best" (a beaten best time; a first win already has the fanfare).
    ...(r.newBest && r.bestBefore !== undefined ? ['newBest' as const] : []),
    // The daily bounty's embers.
    ...(r.bountyEmbers ? ['bountyPaid' as const] : []),
    ...(r.seasonRewards ?? []).map(() => 'unlock' as const),
    ...(r.collectionRewards ?? []).map(() => 'unlock' as const),
    // 1.0 CP6: a Weekly Cache pick opened.
    ...(r.cacheOpened ? ['unlock' as const] : []),
    // Phase 15 Y4: one chime however much is new in the Seen log (the end screen stars each chip).
    ...(r.seenNew?.length ? ['seenNew' as const] : []),
  ];
  return ids.slice(0, MAX).map((id, k) => ({ id, at: FIRST + k * GAP }));
}

/**
 * Boss Rush's end screen (ui.ts showRushEnd) after the last leg's victory or defeat sting: the embers it paid drop into
 * the purse (bountyPaid, the daily bounty's embers sound), then a new best time rings the stopwatch chime (newBest, like the mastery card's).
 * A Rush pays no loot, achievements or titles (applyRush), so rewardCues has nothing for it.
 */
export function rushCues(r: RushRewards): TimedCue[] {
  const ids: SoundId[] = [...(r.embers > 0 ? ['bountyPaid' as const] : []), ...(r.newBest ? ['newBest' as const] : [])];
  return ids.map((id, k) => ({ id, at: FIRST + k * GAP }));
}

/**
 * The end screen deals the run's loot in one card at a time (client/index.html lootIn: 0.45 s, then 0.11 s
 * apart, the ninth and later together), and Epics and Mythics get a shine 0.3 s after their card lands
 * (lootShine). Each card gets a soft flick, and each shine a sparkle, timed to the animation.
 * Reduced motion turns the animation off, so the cards make no sound either.
 */
export const LOOT_DEAL = { first: 0.45, gap: 0.11, cap: 8, shine: 0.3 };

export function lootCues(r: RunRewards | undefined, reducedMotion = false): TimedCue[] {
  if (!r || reducedMotion) return [];
  const out: TimedCue[] = [];
  r.items.forEach((it, k) => {
    const at = LOOT_DEAL.first + Math.min(k, LOOT_DEAL.cap) * LOOT_DEAL.gap;
    // Cards past the cap land together: one flick for the lot.
    if (k <= LOOT_DEAL.cap) out.push({ id: 'lootDeal', at });
    if (it.rarity === 'epic' || it.rarity === 'legendary' || it.rarity === 'mythic') out.push({ id: 'lootShine', at: at + LOOT_DEAL.shine });
  });
  // Several shines landing together after the cap would stack: keep one per moment.
  return out.filter((c, i) => out.findIndex((o) => o.id === c.id && Math.abs(o.at - c.at) < 1e-6) === i);
}
