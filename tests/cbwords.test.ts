import { describe, expect, it } from 'vitest';
import { cbWords } from '../client/cbwords';

// Batch 16 step 5zzd (5zza panel, small phone with Colour-blind on: the words said "red" for magenta danger rings).
describe('colour-blind danger words', () => {
  it('says pink where a line names a red danger mark', () => {
    expect(cbWords('step off the red mark!')).toBe('step off the pink mark!');
    expect(cbWords('Red on the floor is a hit coming')).toBe('Pink on the floor is a hit coming');
    expect(cbWords('A red line is a hound about to lunge')).toBe('A pink line is a hound about to lunge');
    expect(cbWords('Roll through the red!')).toBe('Roll through the pink!');
    expect(cbWords('Every red circle a foe casts bursts again')).toBe('Every pink circle a foe casts bursts again');
  });
  it('leaves other words alone', () => {
    expect(cbWords('Reduced damage, a redder glow, Shred')).toBe('Reduced damage, a redder glow, Shred');
    expect(cbWords('It is red hot')).toBe('It is red hot');
  });
});
