import { describe, expect, it } from 'vitest';
import { LOSS_ICONS, lineIcon, lossView, type LossFlowInput } from '../client/lossflow';
import { ART_W, IPAL, LETTERS, wordWidth } from '../client/winflow';

const input = (more: Partial<LossFlowInput> = {}): LossFlowInput => ({
  title: 'You fell', sub: 'You fell in fight 2 of 3.', blow: 'Felled by Hound, a charging foe', lines: ['Felled by Hound, a charging foe'],
  tip: '', embers: 0, pieces: '', better: 0, ...more,
});

describe('loss screen (batch 17 step 4)', () => {
  it('leads with what felled you, and says every other line once', () => {
    const v = lossView(input({ lines: ['Felled by Hound, a charging foe', 'Fell at 5:10. Key down 1 to +4', 'Your closest try here yet', 'Kept 6 embers for the Forge'], embers: 6, pieces: '2 pieces, none better' }));
    expect(v.lead).toBe('Felled by Hound, a charging foe');
    expect(v.head).toBe('You fell in fight 2 of 3.');
    expect(v.rows.map((r) => r.text)).toEqual(['Fell at 5:10. Key down 1 to +4', 'Your closest try here yet', 'Kept 6 embers for the Forge', '2 pieces, none better']);
    // On a short phone the lines past two give way, as before, but never the embers a loss keeps.
    expect(v.rows.map((r) => !!r.spare)).toEqual([false, true, false, false]);
  });

  it('leads with the headline when it already names the boss', () => {
    const v = lossView(input({ sub: 'So close. The Kiln Mother still stands.', blow: undefined, lines: ['Grit: next try here, 5% stronger'] }));
    expect(v.lead).toBe('So close. The Kiln Mother still stands.');
    expect(v.head).toBe('');
    expect(v.rows).toHaveLength(1);
  });

  it('says the kept embers even when four other lines came first', () => {
    const v = lossView(input({ lines: ['Felled by Hound, a charging foe', 'a', 'b', 'c'], embers: 1 }));
    expect(v.rows.at(-1)).toEqual({ icon: 'flame', text: 'Kept 1 ember for the Forge' });
  });

  it('draws both titles in letters it has, inside the picture', () => {
    for (const title of ['You fell', 'The Tide took you']) for (const w of lossView(input({ title })).word) {
      for (const ch of w.replace(/ /g, '')) expect(LETTERS[ch], ch).toBeDefined();
      expect(wordWidth(w)).toBeLessThan(ART_W - 20);
    }
  });

  it('has a whole 10 by 12 icon for every kind of line', () => {
    for (const [name, rows] of Object.entries(LOSS_ICONS)) {
      expect(rows, name).toHaveLength(12);
      for (const r of rows) { expect(r.length, `${name} "${r}"`).toBe(10); for (const ch of r) expect(ch === '.' || ch in IPAL, `${name} ${ch}`).toBe(true); }
    }
    for (const l of ['Fell at 5:10. Key down 1 to +4', 'Level 5! New skill: Blink', 'Grit: next try here, 5% stronger', 'Your share: 57% of the damage', 'No loot this time', 'Deed done: X', '+40 embers: extra X']) expect(LOSS_ICONS[lineIcon(l)], l).toBeDefined();
    expect(lineIcon('No loot this time')).toBe('piece');
  });
});
