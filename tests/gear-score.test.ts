import { describe, expect, it } from 'vitest';
import { equip, gearScore, makeItem, newHero } from '../sim/hero';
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
});
