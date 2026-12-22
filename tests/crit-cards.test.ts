// Batch 16 step 5zzk follow-up: a card that only adds crit chance is never offered to a hero who already crits every hit.
import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { CRIT_ONLY, TALENTS, sparkPool } from '../sim/content/emberwright';
import type { ClassId, TalentId } from '../sim/content/emberwright';
import { RELIC } from '../sim/content/relics';

function hero(seed: number, id: TalentId, crit: number, rank = 0): World {
  const w = new World({ seed, cls: TALENTS[id].cls as ClassId, tier: 4, omens: [], blueprints: [id] });
  w.talents[id] = rank;
  w.loadout.critBonus += crit - w.critChance;
  return w;
}
/** How many of 60 first drafts show the card, for a hero at this crit chance and rank. */
function shown(id: TalentId, crit: number, rank = 0): number {
  let n = 0;
  for (let seed = 1; seed <= 60; seed++) if (hero(seed, id, crit, rank).rollDraft().some((o) => o.id === id)) n++;
  return n;
}

describe('crit cards at 100% crit', () => {
  for (const id of CRIT_ONLY) {
    it(`${id}: offered below 100%, not at or past it`, () => {
      expect(shown(id, 0.99)).toBeGreaterThan(0);
      expect(shown(id, 1)).toBe(0);
      expect(shown(id, 1.4)).toBe(0);
      expect(shown(id, 1.4, 1)).toBe(0);
    });

    it(`${id}: the last rank is still offered at 100%, because Maxed adds damage`, () => {
      const last = TALENTS[id].maxRank - 1;
      expect(shown(id, 1.4, last)).toBeGreaterThan(0);
      const w = hero(1, id, 1.4, last);
      const before = w.dmgMult;
      w.talents[id] = last + 1;
      expect(w.dmgMult).toBeGreaterThan(before);
    });

    it(`${id}: still three different cards, even with every other Spark maxed`, () => {
      const w = hero(3, id, 1.4);
      for (const p of sparkPool(w.cls, [id]).plain) if (p !== id) w.talents[p] = TALENTS[p].maxRank;
      const ids = w.rollDraft().map((o) => o.id);
      expect(new Set(ids).size).toBe(3);
      expect(ids).not.toContain(id);
    });
  }

  it('Crackle Jar halves crit chance, so the card is useful again and comes back', () => {
    let n = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const w = hero(seed, 'precision', 1.4);
      w.player.relic = 'crackleJar';
      expect(w.critChance).toBeCloseTo(1.4 * RELIC.jarChance);
      if (w.rollDraft().some((o) => o.id === 'precision')) n++;
    }
    expect(n).toBeGreaterThan(0);
  });
});
