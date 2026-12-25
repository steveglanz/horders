/**
 * Batch 16 step 5n (all-8 panel, 20 Dec 2026, the small things): the player-facing lines this step adds, kept here (no
 * DOM) so tests can read them. Words open to Steve's veto (docs/design/first-sight.md "Batch 16 step 5n").
 */
import { ruleText } from './ruletext';
import { MYTHICS, RING_FX, STATS, TREASURES, WEAPON_FX, ringFxLine, type Item, type Stat } from './items';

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

/** The named effects a piece carries, by id: a ring's, a weapon's, and a Treasure's or Mythic's rule. */
function effectsOf(it: Item): Map<string, string> {
  const out = new Map<string, string>();
  if (it.ringFx) out.set(it.ringFx, RING_FX[it.ringFx].name);
  if (it.weaponFx) out.set(it.weaponFx, WEAPON_FX[it.weaponFx].name);
  if (it.mythic) out.set(it.mythic, MYTHICS[it.mythic].name);
  else if (it.treasure && !it.weaponFx && !it.set) out.set(it.treasure, TREASURES[it.treasure].name);
  return out;
}

/**
 * Batch 16 step 5zzy (5zzw panel, veteran: Equip best took off the ring that made every crit hit 25% harder and nothing
 * said so): the effects of `cur` that `it` doesn't have, in words. A ring's effect says what it does; the others are
 * named, as the card above spells them out. `short`: names only, for a line that has no room (sim/hero.ts wearMoves).
 */
export function effectsLost(it: Item, cur: Item, short = false): string[] {
  const has = effectsOf(it);
  return [...effectsOf(cur)].filter(([id]) => !has.has(id)).map(([id, name]) => (id === cur.ringFx && !short ? ringFxLine(cur).replace(/\.$/, '') : name));
}

/** Batch 20 step 2: what `it` does that `cur` doesn't, as its card says it; '' when it is a set's piece or nothing new. */
export function newEffectLine(it: Item, cur: Item): string {
  const has = effectsOf(cur);
  if (it.ringFx && !has.has(it.ringFx)) return ringFxLine(it);
  if (it.weaponFx && !has.has(it.weaponFx)) return ruleText({ weaponFx: it.weaponFx }, it.rank ?? 1);
  if (it.mythic && !has.has(it.mythic)) return ruleText({ mythic: it.mythic }, it.rank ?? 1);
  return '';
}
