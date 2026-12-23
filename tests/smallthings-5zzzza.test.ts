// Batch 16 step 5zzzza: small things from the 5zzzt panel. The browser half is tools/smallthings5zzzza.cjs.
import { describe, expect, it } from 'vitest';
import { WORD_LINES } from '../client/coach';
import { atFork, forkLine } from '../client/forkline';
import { moreLine, type ChestPick } from '../client/winflow';
import { corridorAt, corridorEnds, roomAt } from '../sim/halls';
import { World } from '../sim/world';

describe('small things from the 5zzzt panel', () => {
  it('the two doors: says which is which, from where you stand', () => {
    expect(forkLine(220, -220, 'hard', 'Carry the ember')).toEqual({ title: 'Two doors: this is Hard', sub: 'Extra rare loot · Easy is back and left: Carry the ember + a Spark' });
    expect(forkLine(-220, 220, 'hard', 'lighter foes').sub).toBe('Extra rare loot · Easy is back and right: lighter foes + a Spark');
    expect(forkLine(-220, 220, 'easy', 'Carry the ember')).toEqual({ title: 'Two doors: this is Easy', sub: 'Carry the ember + a Spark · Hard is back and left: extra rare loot' });
    expect(forkLine(-220, 220, undefined, 'Carry the ember')).toEqual({ title: 'Two doors: pick one', sub: 'Left is Hard: extra rare loot\nRight is Easy: Carry the ember + a Spark' });
    expect(forkLine(220, -220, undefined, 'Carry the ember').sub).toBe('Left is Easy: Carry the ember + a Spark\nRight is Hard: extra rare loot');
  });

  // Batch 16 step 5zzzzc: the start used to be inside the hard door's corridor, past the choice.
  it('a Kiln run starts in the entrance midway between the two doors, both ahead of you', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const w = new World({ seed, tier: 5, dungeon: 'kiln', halls: true });
      const m = w.halls!, { x, y } = w.player;
      expect(roomAt(m, x, y)).toBe(0);
      expect(corridorAt(m, x, y)).toBe(-1);
      const [a, b] = m.packs.filter((p) => p.fork).map((p) => corridorEnds(m, m.corridors.find((c) => c.a === 0 && c.b === p.room)!));
      expect(Math.abs(Math.hypot(a.x1 - x, a.y1 - y) - Math.hypot(b.x1 - x, b.y1 - y))).toBeLessThan(1);
      expect(Math.max(a.y1, b.y1)).toBeLessThan(y);
      // The way-on arrow follows the hard door, so it waits here; it shows once you're through a door, or far from them.
      expect(atFork(m, x, y)).toBe(true);
      expect(atFork(m, a.x2, a.y2)).toBe(false);
      expect(atFork(m, 0, m.rooms[0].r - 60)).toBe(false);
      m.packs.find((p) => p.fork === 'easy')!.state = 'awake';
      expect(atFork(m, x, y)).toBe(false);
    }
  });

  it('the chest names what else it held in one list', () => {
    const p = { more: 2, foes: 0, copies: 1, newTreasure: 'The Burning Glass' } as ChestPick;
    expect(moreLine(p)).toBe('Also in the chest: The Burning Glass (new Treasure), 1 more and 1 Treasure copy');
    expect(moreLine({ ...p, more: 3, foes: 1, copies: 0 })).toBe('Also in the chest: The Burning Glass (new Treasure) and 1 more. From foes: 1 more');
  });

  it('the Heat tip says what builds it, for every class', () => {
    for (const cls of ['emberwright', 'duskblade', 'bulwark', 'lumen', 'slagbinder'] as const) {
      expect(WORD_LINES.heat(new World({ seed: 1, tier: 1, cls }))).toMatch(/It fills on its own, faster with every hit, up to 100\./);
    }
  });
});
