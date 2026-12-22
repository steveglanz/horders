import { describe, expect, it } from 'vitest';
import { STAT_SCORE, equipBest, itemScore, newHero } from '../sim/hero';
import { STATS, type Item, type Stat } from '../sim/content/items';

// Batch 16 step 5zzze (loot-chase.md section 27): move speed scored for too little and pickup range, which changes
// nothing in a delve, scored at all.
const ring = (id: string, bonus: Stat, rolls = 1): Item => ({
  id, slot: 'ring', rarity: 'uncommon', ilvl: 40, name: id,
  stats: [{ stat: 'crit', value: 20 }, { stat: bonus, value: STATS[bonus].perLevel * 45 * rolls }],
});

describe('item score: move speed and pickup range', () => {
  it('an average move speed roll scores about the same as the average roll of the four fighting stats', () => {
    const roll = (s: Stat) => STAT_SCORE[s] * STATS[s].perLevel;
    const others = (['power', 'vitality', 'haste', 'crit'] as Stat[]).map(roll);
    const mean = others.reduce((a, b) => a + b, 0) / others.length;
    expect(Math.abs(roll('swiftness') / mean - 1)).toBeLessThan(0.12);
  });

  it('Equip best takes the ring with move speed over the same ring with pickup range, and never swaps for pickup range', () => {
    const h = newHero();
    h.inventory = [ring('range', 'reach'), ring('speed', 'swiftness')];
    h.equipped = { ring: 'range' };
    equipBest(h);
    expect(h.equipped.ring).toBe('speed');
    h.inventory = [ring('range', 'reach'), ring('moreRange', 'reach', 3)];
    h.equipped = { ring: 'range' };
    expect(itemScore(h.inventory[1])).toBe(itemScore(h.inventory[0]));
    equipBest(h);
    expect(h.equipped.ring).toBe('range');
  });
});
