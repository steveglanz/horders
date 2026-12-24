// Batch 18 step 13: the Omens and Dares sheets say an Omen in a few words; a tap has the whole rule.
import { describe, expect, it } from 'vitest';
import { OMENS, OMEN_IDS } from '../sim/content/omens';

describe('an Omen in a few words', () => {
  it('is one short sentence, shorter than the rule it stands for', () => {
    for (const id of OMEN_IDS) {
      const { short, text } = OMENS[id];
      // 30 letters fit beside "Add" on a 390 px phone.
      expect(short.length, id).toBeLessThanOrEqual(30);
      expect(short, id).toMatch(/^[^.]+\.$/);
      expect(short.length, id).toBeLessThan(text.length);
    }
  });
});
