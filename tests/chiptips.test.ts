import { describe, expect, it } from 'vitest';
import { CHIP_TIPS, goalTip, setChipTip } from '../sim/content/chiptips';
import { SETS } from '../sim/content/sets';

// Batch 16 step 5l: every HUD chip's tap line (the client check is tools/chiptaps.cjs).
describe('HUD chip tap lines', () => {
  it('names every goal line guardLine can give', () => {
    for (const line of ['Door guard: next room', 'Door guard: 3 rooms on', 'Find the door guard', 'The boss door is open']) {
      expect(goalTip(line).length).toBeGreaterThan(20);
    }
    expect(goalTip('Fight 2 of 5')).toBe('');
  });
  it('says each set chip with its set name and bonus', () => {
    expect(setChipTip('kilnbreaker', 0)).toBe(`Kilnstopper set: ${SETS.kilnbreaker.bonus[0]}`);
    expect(setChipTip('wrackrider', 0, true)).toContain(SETS.wrackrider.bonus[1]);
  });
  it('keeps every line short and plain (one or two sentences, no dev words)', () => {
    const lines = [CHIP_TIPS.ward(40), CHIP_TIPS.ready('Flame Wave', 'Heat'), CHIP_TIPS.gear('Banked Heart', 'x.'),
      ...Object.values(CHIP_TIPS).filter((v): v is string => typeof v === 'string')];
    for (const l of lines) {
      expect(l.length).toBeLessThan(170);
      expect(l).not.toMatch(/\b(buff|proc|debuff|aggro|dps)\b/i);
    }
  });
});
