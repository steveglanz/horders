import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { omenCount } from '../sim/content/omens';
import { MAX_TIER } from '../sim/content/scaling';
import { TIER_RULES, TIER_RULE_TUNING, tierRuleAt, tierRules } from '../sim/content/tierrules';

describe('CP5 tier rules (docs/design/tier-rules.md)', () => {
  it('from tier 3 every tier adds exactly one thing: an Omen or a rule', () => {
    for (let t = 1; t <= MAX_TIER; t++) {
      const added = omenCount(t) - omenCount(t - 1) + tierRules(t).length - tierRules(t - 1).length;
      expect(added, `tier ${t}`).toBe(t < 3 ? 0 : 1);
      expect(Boolean(tierRuleAt(t)), `tier ${t}`).toBe(tierRules(t).length > tierRules(t - 1).length);
    }
    expect(new Set(TIER_RULES.map((r) => r.id)).size).toBe(TIER_RULES.length);
  });

  it('a run carries its tier\'s rules; none in the opening; tools can force them', () => {
    expect(new World({ seed: 1, dungeon: 'kiln', tier: 3 }).rules).toEqual([]);
    expect(new World({ seed: 1, dungeon: 'kiln', tier: 8 }).rules).toEqual(['namedHunt', 'earlyBoil', 'wideCircles', 'restlessPacks']);
    expect(new World({ seed: 1, dungeon: 'kiln', tier: 8, rules: [] }).rules).toEqual([]);
    expect(new World({ seed: 1, dungeon: 'kiln', tier: 1, rules: ['hardCasts'] }).hasRule('hardCasts')).toBe(true);
  });

  it('Named Hunt puts a named foe in every delve', () => {
    for (let seed = 1; seed <= 12; seed++) {
      expect(new World({ seed, dungeon: 'foundry', tier: 4 }).namedPlan(), `seed ${seed}`).not.toBeNull();
    }
    const none = Array.from({ length: 12 }, (_, k) => new World({ seed: k + 1, dungeon: 'foundry', tier: 4, rules: [] }).namedPlan()).filter((p) => !p);
    expect(none.length).toBeGreaterThan(0);
  });

  it('Early Boil: a boss boils over sooner', () => {
    const at = (rules: ('earlyBoil')[]) => new World({ seed: 1, dungeon: 'foundry', tier: 5, rules }).boilAfter('maelra')!;
    expect(at([]) - at(['earlyBoil'])).toBe(TIER_RULE_TUNING.boilSooner);
  });

  it('Hard Casts: F cannot stop a cast in its first half second', () => {
    const w = new World({ seed: 1, dungeon: 'kiln', tier: 10, cls: 'bulwark', heroLevel: 20 });
    const foe = { interruptible: true, def: { rank: 'elite' }, castT: 0.1 };
    expect(w.canStop(foe)).toBe(false);
    expect(w.canStop({ ...foe, castT: TIER_RULE_TUNING.hardCastLock })).toBe(true);
    const off = new World({ seed: 1, dungeon: 'kiln', tier: 10, cls: 'bulwark', heroLevel: 20, rules: [] });
    expect(off.canStop(foe)).toBe(true);
  });

  it('Long Lunges: the lane is longer', () => {
    const on = new World({ seed: 1, dungeon: 'kiln', tier: 14 }).lungeLen;
    const off = new World({ seed: 1, dungeon: 'kiln', tier: 14, rules: [] }).lungeLen;
    expect(on / off).toBeCloseTo(TIER_RULE_TUNING.lungeLen, 5);
  });
});
