import { describe, expect, it } from 'vitest';
import { BAG_REACH, World } from '../sim/world';
import { makeItem } from '../sim/hero';
import { Rng } from '../sim/rng';
import type { Item } from '../sim/content/items';

// Batch 16 step 5zzzf (loot-chase.md section 28): pickup range (gear, Ember Pull, Nimble) moves loot bags in a delve.
const ring = (reach: number): Item => ({ id: 'i1', slot: 'ring', rarity: 'rare', ilvl: 40, name: 'Ring', stats: [{ stat: 'crit', value: 1 }, ...(reach ? [{ stat: 'reach' as const, value: reach }] : [])] });

/** Does a bag lying `d` px from the hero get taken? */
function taken(d: number, reach: number, spark?: 'magnetism' | 'nimble'): boolean {
  const w = new World({ seed: 1, dungeon: 'kiln', tier: 3, cls: spark === 'nimble' ? 'duskblade' : 'emberwright', halls: true, gear: [ring(reach)], runsDone: 9 } as never);
  if (spark) w.talents[spark] = 1;
  const bag = w.drops[0];
  Object.assign(bag, { alive: true, x: w.player.x + d, y: w.player.y, item: makeItem(new Rng(1), 'i900', 'head', 'common', 5) });
  (w as unknown as { updateDrops(): void }).updateDrops();
  return !bag.alive;
}

describe('pickup range', () => {
  it('leaves a hero without any at the old reach', () => {
    expect(taken(BAG_REACH, 0)).toBe(true);
    expect(taken(BAG_REACH + 1, 0)).toBe(false);
  });

  it('brings a loot bag in from as much farther as the gear says', () => {
    expect(taken(BAG_REACH * 1.49, 50)).toBe(true);
    expect(taken(BAG_REACH * 1.51, 50)).toBe(false);
  });

  it('Ember Pull and Nimble bring it in from 40% farther a rank', () => {
    for (const s of ['magnetism', 'nimble'] as const) {
      expect(taken(BAG_REACH * 1.39, 0, s)).toBe(true);
      expect(taken(BAG_REACH * 1.41, 0, s)).toBe(false);
    }
  });
});
