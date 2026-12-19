/**
 * Local hero save. Browser storage can be missing or throw (private windows,
 * blocked site data), so every access is guarded and the game still runs with
 * an in-memory hero. Cloud saves replace this in a later build.
 */
import { HeroProfile, newHero, repairItemIds, shareEmbers, toTree } from '../sim/hero';
import { SAVE_WIPE, wipeSave } from '../sim/savewipe';

const KEY = 'horders.hero.v1';

export function loadHero(): HeroProfile {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const h = JSON.parse(raw) as HeroProfile;
      if (h && h.version === 1 && Array.isArray(h.inventory)) {
        // Batch 7 step 6: the launch build wipes a save from before its epoch once (off while SAVE_WIPE.epoch is 0).
        const kept = wipeSave(toTree(shareEmbers({ ...newHero(), ...h })));
        // Batch 15 step 13f: two items under one id (a save from before nextIdAfter) get their own ids once.
        const renumbered = repairItemIds(kept);
        if (kept.epoch !== h.epoch || renumbered) saveHero(kept);
        return kept;
      }
    }
  } catch {
    // Fall through to a fresh hero.
  }
  return fresh();
}

/** A brand new hero at this build's save epoch, so the launch wipe never runs on it. */
function fresh(): HeroProfile {
  const h = newHero();
  if (SAVE_WIPE.epoch) h.epoch = SAVE_WIPE.epoch;
  return h;
}

export function saveHero(h: HeroProfile): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(h));
    return true;
  } catch {
    return false;
  }
}

export function resetHero(): HeroProfile {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
  return newHero();
}
