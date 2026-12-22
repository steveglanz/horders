/**
 * Batch 16 step 5n (all-8 panel, 20 Dec 2026, the small things): the player-facing lines this step adds, kept here (no
 * DOM) so tests can read them. Words open to Steve's veto (docs/design/first-sight.md "Batch 16 step 5n").
 */
import { STATS, type Item, type Stat } from './items';

/**
 * The banner after taking a capstone Spark (GameScene.deepUnlock). Was "Stronger cards" over 'More "X" cards to pick
 * from': right after a level-up it read as that level's reward in place of a Spark (co-op duo: "no Spark at level 2").
 */
export function capstoneBanner(taken: string, does: string): { title: string; sub: string } {
  return { title: `Took ${taken}`, sub: `Stronger cards: more "${does}" cards to pick from` };
}

/** Under the first draft a hero sees after the opening (UI.showDraft resetLine); was "Back to level 1 next delve". */
export const RUN_LEVEL_RESET = 'Run level starts over each delve';

/** One stat's text with its sign ("+12 health", "-1.5% crit chance"); STATS formats only positive values. */
export function signedStat(stat: Stat, v: number): string {
  const t = STATS[stat].format(Math.abs(v));
  return v < 0 ? `-${t.replace(/^\+/, '')}` : t;
}

/**
 * Bags compare (min-maxer, 20 Dec panel: "only Gear score -1.6, no per-stat difference"): what putting `it` on in
 * place of `cur` changes, stat by stat, in STATS order; stats that round to no change are left out.
 */
export function statSwap(it: Item, cur: Item): { stat: Stat; diff: number; text: string }[] {
  const sum = (x: Item, s: Stat) => x.stats.filter((q) => q.stat === s).reduce((a, q) => a + q.value, 0);
  const out: { stat: Stat; diff: number; text: string }[] = [];
  for (const s of Object.keys(STATS) as Stat[]) {
    const d = Math.round((sum(it, s) - sum(cur, s)) * 10) / 10;
    if (s === 'vitality' ? Math.round(d) === 0 : d === 0) continue;
    out.push({ stat: s, diff: d, text: signedStat(s, d) });
  }
  return out;
}
