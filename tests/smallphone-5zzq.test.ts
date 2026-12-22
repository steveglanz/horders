import { describe, expect, it } from 'vitest';
import { lowerFirst, spreadLine } from '../client/downline';

// Batch 16 step 5zzq: the warning line and the chip after it both take their words from spreadLine.
describe('a spread mark asks one thing', () => {
  it('a planted mark: step off it, alone and in a party', () => {
    expect(spreadLine(true, false)).toBe('Step off the red mark');
    expect(spreadLine(true, true)).toBe('Step off your red mark, away from allies');
  });
  it('a mark that follows you: spread out, or away from the adds', () => {
    expect(spreadLine(false, true)).toBe('Spread out, away from allies and adds');
    expect(spreadLine(false, false)).toBe('Step away from the adds');
  });
  it('the chip says it mid-sentence', () => {
    expect(lowerFirst(spreadLine(true, false))).toBe('step off the red mark');
  });
});
