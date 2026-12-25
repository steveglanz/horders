import { beforeAll, describe, expect, it } from 'vitest';
import { shareSentence } from '../client/endbrief';
import type { Item } from '../sim/content/items';

// The item card lives in the HUD module, which asks the page for its address as it loads.
let itemHtml: typeof import('../client/ui').itemHtml;
beforeAll(async () => {
  const g = globalThis as { location?: unknown };
  g.location ??= { search: '', hostname: 'localhost', href: 'http://localhost/' };
  ({ itemHtml } = await import('../client/ui'));
});

/** Batch 16 step 5zzzzzf: the end details say whose share of what, and a gear card's set and rank wait behind one line. */
describe('shorter end details and gear card', () => {
  const sh = { dmg: [15, 21, 19, 45], heal: [0, 0, 0, 0], soak: [44, 20, 20, 16] };
  it('says what the percent is of', () => {
    expect(shareSentence(sh, 0)).toBe('You did 15% of party damage');
    expect(shareSentence(sh, 0, true)).toBe('You did 15% of party damage, took 44% of hits');
    expect(shareSentence({ ...sh, heal: [30, 10, 0, 0] }, 0)).toBe('You did 15% of party damage, 75% of healing');
    expect(shareSentence({ dmg: [10], heal: [0] }, 0)).toBe('');
  });

  it('keeps the numbers on the card and folds the set and rank', () => {
    const gloves: Item = { id: 'a', slot: 'hands', rarity: 'mythic', ilvl: 54, name: "The Bargee's Gloves", stats: [{ stat: 'power', value: 30.3 }], set: 'wrackrider', treasure: 'bargeesGloves', rank: 3 } as Item;
    const [face, fold] = itemHtml(gloves).split('<details class="it-more">');
    expect(face).toContain('iLvl 54');
    expect(face).toContain('+30.3% damage');
    expect(face).not.toMatch(/Planted|copies|bargee stands/);
    expect(fold.replace(/<(?!\/?summary)[^>]*>/g, '').replace('</summary>', '<')).toMatch(/^<summary>Treasure, rank 3 of 3 · Wrackrider set</);
    expect(fold).toMatch(/Planted/);
    expect(fold).toMatch(/Top rank/);
  });
});
