// Batch 16 step 5zzp (5zzl panel, both Key testers): the Key sheet makes one promise, against what you wear; a lost
// lower Key says your own stays; a lost Key offers one that is really easier.
import { describe, expect, it } from 'vitest';
import { endBrief, keyParLine } from '../client/endbrief';
import { easierKey } from '../sim/content/keys';
import { SLOTS } from '../sim/content/items';
import { makeItem, newHero, pickKey } from '../sim/hero';
import { keyLootLine } from '../sim/progressline';
import { Rng } from '../sim/rng';

const hero = (worn: number, slots = SLOTS.length) => {
  const h = newHero();
  h.level = 20;
  h.maxTier = 16;
  h.keys = { kiln: 46 };
  SLOTS.slice(0, slots).forEach((sl, i) => {
    const it = makeItem(new Rng(500 + i), `w${i}`, sl, 'mythic', worn, h.cls);
    h.inventory.push(it);
    h.equipped[sl] = it.id;
  });
  return h;
};

describe('Key loot words (5zzp)', () => {
  it('promises the piece over what you wear and leaves out drops that beat nothing', () => {
    const h = hero(85);
    expect(keyLootLine(h, 'kiln', 46)).toBe('Every win: a piece 1 iLvl over one you wear.');
    pickKey(h, 'kiln', 30);
    expect(keyLootLine(h, 'kiln', 30)).toBe('About 65 in 100 wins: a piece 1 iLvl over one you wear.');
  });
  it('names the other drops when they can beat a worn piece or fill a slot', () => {
    expect(keyLootLine(hero(45), 'kiln', 46)).toBe('Every win: a piece 1 iLvl over one you wear. Other loot: up to iLvl 60.');
    expect(keyLootLine(hero(85, 5), 'kiln', 46)).toContain('Other loot: up to iLvl 60.');
  });
  it('below the caps says the best drop, as before', () => {
    const h = hero(30);
    h.maxTier = 12;
    expect(keyLootLine(h, 'kiln', 10)).toMatch(/^Loot here: up to iLvl \d+\.$/);
  });
  it('a lost lower Key says the own Key stays, on one 320 px line', () => {
    const l = keyParLine(32, 40, 39, false, 225, undefined, 46);
    expect(l.short).toBe('Fell at 0:32. Own Key stays +46');
    expect(l.full).toBe('Picked Key down to +39. You fell at 0:32.');
    expect(keyParLine(1199, 98, 97, false, 225, undefined, 99).short.length).toBeLessThanOrEqual(33);
    expect(endBrief({ victory: false, blow: 'Felled by the Taster', key: { from: 40, to: 39, time: 32, par: 225, own: 46 } })[1]).toBe(l.short);
    expect(keyParLine(65, 25, 27, true, 225, undefined, 46).full).toContain('Picked Key up to +27');
    // The own Key's loss reads as before.
    expect(keyParLine(32, 46, 45, false, 225).short).toBe('Fell at 0:32. Key down 1 to +45');
  });
  it('offers three quarters of the lost Key, always lower than the next one, none at +1', () => {
    expect([46, 40, 20, 4, 3, 2, 1].map(easierKey)).toEqual([34, 30, 15, 3, 2, 1, 0]);
  });
});
