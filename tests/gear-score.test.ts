import { describe, expect, it } from 'vitest';
import { equip, gearDelta, gearScore, gearText, makeItem, newHero } from '../sim/hero';
import { SLOTS } from '../sim/content/items';
import { Rng } from '../sim/rng';

describe('gearScore', () => {
  it('is 0 with nothing worn', () => {
    expect(gearScore(newHero())).toBe(0);
  });

  it('shows the item level of a single worn piece (the opening Rare read "Gear score 0")', () => {
    const h = newHero();
    const piece = makeItem(new Rng(1), 'apron', 'chest', 'rare', 1, 'emberwright');
    h.inventory.push(piece);
    equip(h, piece.id);
    expect(gearScore(h)).toBe(1);
    piece.ilvl = 2; // an Upgrade at the Forge raises item level, and the score follows
    expect(gearScore(h)).toBe(2);
  });

  it('averages the worn pieces only', () => {
    const h = newHero();
    for (const [slot, ilvl] of [['weapon', 4], ['head', 2]] as const) {
      const piece = makeItem(new Rng(ilvl), slot, slot, 'common', ilvl, 'emberwright');
      h.inventory.push(piece);
      equip(h, piece.id);
    }
    expect(gearScore(h)).toBe(3);
  });

  it('shows every Forge Upgrade of a worn piece (batch 5 step 6: one decimal, six slots worn)', () => {
    const h = newHero();
    const worn = SLOTS.map((slot, k) => {
      const piece = makeItem(new Rng(k + 1), slot, slot, 'rare', 12, 'emberwright');
      h.inventory.push(piece);
      equip(h, piece.id);
      return piece;
    });
    expect(gearText(gearScore(h))).toBe('12.0');
    // Six Upgrades in a row, one on each piece: the score the player reads moves every time.
    for (const piece of worn) {
      const before = gearScore(h);
      piece.ilvl++;
      expect(gearScore(h)).toBeGreaterThan(before);
      expect(gearText(gearScore(h))).not.toBe(gearText(before));
      expect(gearDelta(before, gearScore(h))).toMatch(/^\+0\.[12]$/);
    }
    expect(gearText(gearScore(h))).toBe('13.0');
    expect(gearText(0)).toBe('0');
    expect(gearDelta(12.2, 12.2)).toBe('');
    expect(gearDelta(12.2, 11.0)).toBe('-1.2');
  });
});
