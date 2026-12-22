import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { HALLS_CHEST, genFaults, genHalls, mainRooms, roomAt, roomPath } from '../sim/halls';

// Variety V6 part 2 (docs/design/variety.md): the Kiln run's optional side room with a chest.
const kiln = (seed: number) => new World({ seed, tier: 2, halls: true, cls: 'bulwark' });
const put = (w: World, x: number, y: number) => { w.player.x = w.player.px = x; w.player.y = w.player.py = y; };

describe('V6 part 2: the Kiln chest room', () => {
  it('every Kiln map has a chest room off R1 or R0, off the main path, with no pack, and the map still passes the checker', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const g = genHalls(seed, 'kiln');
      expect(genFaults(g), `seed ${seed}`).toEqual([]);
      expect(g.chest, `seed ${seed}`).toBeTruthy();
      const c = g.chest!;
      expect(g.rooms[c.room].id).toBe('R2');
      expect(g.rooms[c.room].main).toBe(false);
      expect(roomAt(g, c.x, c.y)).toBe(c.room);
      expect(mainRooms(g)).not.toContain(c.room);
      expect(g.spots.some((s) => s.room === c.room)).toBe(false);
      const link = g.corridors.filter((k) => k.a === c.room || k.b === c.room);
      expect(link.length).toBe(1);
      expect(['R0', 'R1']).toContain(g.rooms[link[0].a].id);
      expect(roomPath(g, 0, c.room).length).toBeGreaterThan(1);
    }
  });

  it('the main path is the same with or without the chest room (it only appends a room and a corridor)', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const g = genHalls(seed, 'kiln');
      // Fewer, bigger fights (21 Dec 2026): the Kiln run's main path is R0, the fork (R6, R4), R5 and the door.
      expect(g.rooms.slice(0, 5).map((r) => r.id)).toEqual(['R0', 'R6', 'R4', 'R5', 'door']);
      expect(g.corridors.slice(0, 5).every((k) => k.a < 5 && k.b < 5)).toBe(true);
    }
  });

  it('walking up to the chest opens it once: one bag on the elite table, and an event', () => {
    const w = kiln(3);
    const c = w.halls!.chest!;
    expect(c.open).toBe(false);
    w.step({ mx: 0, my: 0 } as never);
    expect(c.open).toBe(false);
    // The Kiln run opens on a Spark pick (KILN_RUN.startSparks).
    while (w.state === 'draft') w.choose(0);
    // The bag lands at the hero's feet, so it may be picked up on the same step: count bags and haul together.
    const bags = () => w.drops.filter((d) => d.alive).length + w.runDrops.length;
    const before = bags();
    put(w, c.x, c.y + HALLS_CHEST.reach - 10);
    w.step({ mx: 0, my: 0 } as never);
    expect(c.open).toBe(true);
    expect(w.events.some((e) => e.type === 'hallsChest')).toBe(true);
    expect(bags()).toBe(before + 1);
    w.step({ mx: 0, my: 0 } as never);
    expect(bags()).toBe(before + 1);
  });

  it('the opening, Quick Delve and other places have no chest', () => {
    expect(new World({ seed: 3, tier: 1, halls: true, firstDelve: true } as never).halls?.chest).toBeUndefined();
    expect(new World({ seed: 3, tier: 4, halls: true, dungeon: 'foundry' }).halls?.chest).toBeUndefined();
  });
});
