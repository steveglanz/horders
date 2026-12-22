// Batch 16 step 5zzx (5zzw small phone): the Hold the hearth chip says the seconds left, and with the fire out what brings
// it back. (That it shows for the whole job, and the arrow to the hearth, are checked in the real build: tools/jobroom5zzx.cjs.)
import { describe, expect, it } from 'vitest';
import { hearthLine } from '../client/onemsg';

describe('batch 16 step 5zzx: the hearth clock', () => {
  it('counts down while the fire burns, never showing 0', () => {
    expect(hearthLine({ heat: 1, held: 0, atBowl: 0 }, true)).toBe('Hold the hearth: 25 s');
    expect(hearthLine({ heat: 0.1, held: 6.2, atBowl: 1 }, false)).toBe('Hold the hearth: 19 s');
    expect(hearthLine({ heat: 1, held: 25, atBowl: 0 }, true)).toBe('Hold the hearth: 1 s');
  });
  it('out: standing by it works only once no foe is at it, and it says less while something else speaks', () => {
    expect(hearthLine({ heat: 0, held: 6.2, atBowl: 0 }, true)).toBe('Fire out! Stand by it: 19 s');
    expect(hearthLine({ heat: 0, held: 6.2, atBowl: 1 }, true)).toBe('Fire out! Clear the foe at it: 19 s');
    expect(hearthLine({ heat: 0, held: 6.2, atBowl: 1 }, false)).toBe('Fire out: 19 s');
  });
});
