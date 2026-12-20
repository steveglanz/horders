import { describe, expect, it } from 'vitest';
import { BLUEPRINT_WORD, KILN_FRAME_LINE, treasureRankHow } from '../sim/content/words5e';
import { TREASURE_MAX_RANK } from '../sim/content/items';
import { gritShort } from '../client/endbrief';
import { keyChaseLine, PROGRESS_LINE_MAX } from '../sim/progressline';
import { KEYS } from '../sim/content/keys';
import { GRIT } from '../sim/content/scaling';

// Batch 16 step 5e (all-8 panel, 19 Dec 2026): the words pass's lines.
describe('batch 16 step 5e: words, one more pass', () => {
  it('a Treasure rank says how it grows, and what a copy does at the top', () => {
    expect(treasureRankHow(1)).toBe('Find another copy to rank it up.');
    expect(treasureRankHow(TREASURE_MAX_RANK)).toBe('Top rank: more copies turn into embers.');
  });
  it('the short end-screen lines fit one line at 320 px', () => {
    for (let n = 1; n <= GRIT.maxStacks; n++) expect(gritShort(n).length).toBeLessThanOrEqual(PROGRESS_LINE_MAX);
    expect(keyChaseLine({ key: KEYS.maxLevel, ilvl: 199 })).toBe(`Win at Key +${KEYS.maxLevel} here: better gear`);
    expect(keyChaseLine({ key: KEYS.maxLevel, ilvl: 199 }).length).toBeLessThanOrEqual(PROGRESS_LINE_MAX);
  });
  it('the Blueprint and bellows lines name what the player sees', () => {
    expect(BLUEPRINT_WORD.startsWith('Blueprint:')).toBe(true);
    expect(KILN_FRAME_LINE).toMatch(/gold-marked bellows/);
  });
});
