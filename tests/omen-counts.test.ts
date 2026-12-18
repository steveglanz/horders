import { describe, expect, it } from 'vitest';
import { keyOmenWords, omenCount, omenMakeup, omensFor, tierOmenWords } from '../sim/content/omens';
import { keyOmens } from '../sim/content/keys';

// Batch 14 fix 7e: the tier line, the Omens chip and the Key sheet count one list and say where the extras come from.
describe('Omen counts agree', () => {
  const week = 2900;
  it('tier line counts what the chip counts, world boss included', () => {
    const tier = omensFor(15, week);
    const boss = ['kindledDead', 'sharedPain', 'quickened', 'warded', 'volatileGround', 'twiceFired', 'closeRanks', 'offTheLeash'].find((o) => !tier.includes(o as never)) as never;
    const m = omenMakeup(15, tier, boss);
    expect(m.all.length).toBe(omenCount(15) + 1);
    expect(tierOmenWords(15, m)).toMatch(new RegExp(`^one more Omen, ${m.all.length} in all with the world boss's `));
    expect(tierOmenWords(15, omenMakeup(15, tier))).toBe(`one more Omen, ${omenCount(15)} in all.`);
    // The boss's Omen already in the week's list adds nothing.
    expect(omenMakeup(15, tier, tier[0]).all.length).toBe(omenCount(15));
    expect(tierOmenWords(3, omenMakeup(3, omensFor(3, week)))).toBe('its first Omen.');
  });
  it('Key sheet splits its count into tier, Key and world boss', () => {
    const omens = keyOmens(15, week, 4);
    const m = omenMakeup(15, omens);
    expect(m.fromTier).toBe(omenCount(15));
    expect(m.fromKey).toBe(omens.length - omenCount(15));
    expect(keyOmenWords(15, 4, m)).toBe(`${omenCount(15)} from tier 15, ${m.fromKey} for Key +4.`);
    expect(keyOmenWords(15, 0, omenMakeup(15, keyOmens(15, week, 0)))).toBe('');
    // At Key +11 every Omen is in, so the world boss adds none and the line has no boss part.
    const full = omenMakeup(15, keyOmens(15, week, 11), 'warded');
    expect(full.boss).toBeUndefined();
    expect(full.fromTier + full.fromKey).toBe(full.all.length);
  });
});
