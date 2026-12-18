import { describe, expect, it } from 'vitest';
import { coopBotLine } from '../sim/content/botfill';

// Batch 14 fix 7d: the Long Hall's Group tab line on bots.
describe('coopBotLine', () => {
  const base = { place: 'The Ashvents', blocker: '', free: 3, bots: 3, offered: true };
  it('says how many bots fill the seats in a group place', () => {
    expect(coopBotLine(base)).toBe('Delve now and 3 bots fill the empty seats in The Ashvents.');
    expect(coopBotLine({ ...base, free: 1, bots: 1 })).toBe('Delve now and 1 bot fills the empty seat in The Ashvents.');
  });
  it('says a solo place takes no bots, so a host alone knows Delve is a solo run', () => {
    expect(coopBotLine({ ...base, place: 'The Kiln Depths', blocker: 'Solo dungeon: no bots needed', bots: 0, offered: false }))
      .toMatch(/only in group delves and raids\. The Kiln Depths is solo/);
  });
  it('says when Fill with bots is turned off, or not open here', () => {
    expect(coopBotLine({ ...base, bots: 0 })).toMatch(/off/);
    expect(coopBotLine({ ...base, bots: 0, offered: false })).toMatch(/can't fill/);
  });
  it('is empty when the party is full', () => {
    expect(coopBotLine({ ...base, free: 0, bots: 0 })).toBe('');
  });
});
