import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { DARE_TUNING, daresFor, daresOpen } from '../sim/content/dares';
import { OMEN_TUNING } from '../sim/content/omens';
import { mastery } from '../sim/mastery';
import { runShape } from '../sim/runshape';

describe('Dares (top ten step 13)', () => {
  it('opens once tier 15 is open (batch 4 fix step 6c; was Kiln tier 3 won)', () => {
    expect(daresOpen(14)).toBe(false);
    expect(daresOpen(15)).toBe(true);
  });

  it('keeps known Omens once each, leaving out the ones the run carries', () => {
    expect(daresFor(['warded', 'bogus', 'warded', 'quickened'], ['quickened'])).toEqual(['warded']);
    expect(daresFor(undefined)).toEqual([]);
  });

  it('adds the dared Omens to the run, each for DARE_TUNING.luckEach more luck', () => {
    const base = new World({ seed: 3, tier: 4, omens: ['quickened'], runsDone: 9 });
    const w = new World({ seed: 3, tier: 4, omens: ['quickened'], dares: ['warded', 'quickened', 'offTheLeash'], runsDone: 9 });
    expect(w.dares).toEqual(['warded', 'offTheLeash']);
    expect(w.omens).toEqual(['quickened', 'warded', 'offTheLeash']);
    expect(w.luck).toBeCloseTo(base.luck + 2 * DARE_TUNING.luckEach, 9);
    expect(base.luck).toBeCloseTo(1 + OMEN_TUNING.luckPerOmen, 9);
    expect(w.summary().dares).toEqual(['warded', 'offTheLeash']);
    expect(base.summary().dares).toBeUndefined();
    expect(runShape(w).find((c) => c.kind === 'dare')?.label).toBe('Dares: 2 (+20% loot)');
  });

  it('never applies to the opening, a Quick Delve, a key run or a party', () => {
    const d = { dares: ['warded' as const] };
    expect(new World({ seed: 1, firstDelve: true, ...d }).dares).toEqual([]);
    expect(new World({ seed: 1, tier: 4, bounty: 5, ...d }).dares).toEqual([]);
    expect(new World({ seed: 1, tier: 4, keyLevel: 2, ...d }).dares).toEqual([]);
    expect(new World({ seed: 1, tier: 4, party: [{ cls: 'lumen' }], ...d }).dares).toEqual([]);
  });

  it('shows on the mastery card', () => {
    const player = { tells: 0, dodges: 0, castsMissed: 0, interrupts: 0, hurtBy: {}, lastHurtBy: '' };
    const base = { player, kick: false, fName: 'Stun', soaks: 0, soaksMade: 0, time: 300, place: 'Kiln Depths', tier: 4, timed: false };
    expect(mastery({ ...base, victory: true, dares: 2 }).tiles).toContainEqual({ label: 'Dares', value: '2 met', clean: true });
    expect(mastery({ ...base, victory: false, dares: 1 }).tiles).toContainEqual({ label: 'Dare', value: '1', clean: false });
    expect(mastery({ ...base, victory: true }).tiles.some((t) => t.label.startsWith('Dare'))).toBe(false);
  });
});
