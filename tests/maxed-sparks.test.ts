// Maxed Sparks (MAXED_SPARK, design ruling 30 Nov): a plain Spark at its last rank adds +5% damage on top of its own effect.
import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { MAXED_SPARK, SPARKS, TALENTS, canMax } from '../sim/content/emberwright';

describe('Maxed Sparks', () => {
  it('every plain Spark can be maxed; play-changers and the fallbacks cannot', () => {
    for (const { plain, change } of Object.values(SPARKS)) {
      for (const id of plain) expect(canMax(TALENTS[id]), id).toBe(true);
      for (const id of change) expect(canMax(TALENTS[id]), id).toBe(false);
    }
    expect(canMax(TALENTS.stoke)).toBe(false);
    expect(canMax(TALENTS.smallHeal)).toBe(false);
  });

  it('counts only Sparks at their last rank, and each one adds MAXED_SPARK.dmg to damage', () => {
    const w = new World({ seed: 1, cls: 'emberwright', tier: 1, omens: [] });
    const base = w.dmgMult;
    w.talents.quickcast = TALENTS.quickcast.maxRank - 1;
    expect(w.maxedSparks).toBe(0);
    w.talents.quickcast = TALENTS.quickcast.maxRank;
    expect(w.maxedSparks).toBe(1);
    expect(w.dmgMult / base).toBeCloseTo(1 + MAXED_SPARK.dmg, 6);
    w.talents.ringOfAsh = 1;
    expect(w.maxedSparks).toBe(1);
  });
});
