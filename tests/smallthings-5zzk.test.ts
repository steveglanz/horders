import { describe, expect, it } from 'vitest';
import { cbWords } from '../client/cbwords';
import { bigHitLine } from '../sim/mastery';
import { newHero } from '../sim/hero';
import { heroSheet } from '../sim/statsheet';
import { World } from '../sim/world';

// Batch 16 step 5zzk (5zze panel, 22 Dec 2026): the small things the sim or a pure function decides.
type Inner = { spawn(kind: string, x: number, y: number): number; runSwing(i: number, p: World['player'], dt: number): void; radiantBurst(): void; use(i: number): void; rebuildHash(): void };

describe('batch 16 step 5zzk', () => {
  it("a foe's plain swing says it is a swing; a named attack keeps its own name", () => {
    expect(bigHitLine('Crock', '', true)).toBe("Crock's swing!");
    expect(bigHitLine('Crock', 'Ground Pound', true)).toBe('Ground Pound!');
    expect(bigHitLine('Crock', '')).toBe('Crock!');
    const w = new World({ seed: 3, omens: [], cls: 'emberwright', unlockLevel: 10 });
    const inner = w as unknown as Inner;
    for (const e of w.enemies) e.alive = false;
    const p = w.player;
    const i = inner.spawn('cinderBrute', p.x + 40, p.y), e = w.enemies[i];
    p.maxHp = p.hp = 20;
    e.swingT = 0.01; e.swingA = Math.PI;
    w.events.length = 0;
    inner.runSwing(i, p, 0.05);
    const hit = w.events.find((ev) => ev.type === 'playerHurt') as { name?: string } | undefined;
    expect(hit?.name).toBe(`${e.def.name}'s swing!`);
  });

  it('an aimed heal that misses says whether the friend is full or out of reach, and keeps the aim', () => {
    const w = new World({ seed: 4, cls: 'lumen', party: [{ cls: 'bulwark' }] });
    const inner = w as unknown as Inner;
    for (const e of w.enemies) e.alive = false;
    inner.use(0);
    const tank = w.heroes[1].player;
    const burst = (dx: number, hp: number) => {
      tank.x = w.player.x + dx; tank.y = w.player.y; tank.hp = tank.maxHp * hp;
      w.player.healAim = 1; w.events.length = 0;
      inner.rebuildHash();
      inner.radiantBurst();
      return w.events.filter((e) => e.type === 'aimMiss');
    };
    expect(burst(40, 1)).toEqual([{ type: 'aimMiss', by: 0, hero: 1, full: true }]);
    expect(burst(5000, 0.5)).toEqual([{ type: 'aimMiss', by: 0, hero: 1, full: false }]);
    expect(w.player.healAim).toBe(1);
    expect(burst(40, 0.2)).toEqual([]);
  });

  it('colour-blind words cover the end screen too', () => {
    expect(cbWords('Red ground lands where it shows.')).toBe('Pink ground lands where it shows.');
    expect(cbWords('Red hits dodged')).toBe('Pink hits dodged');
  });

  it('the stat sheet says crit past 100% adds nothing, and only then', () => {
    const h = newHero();
    const does = () => heroSheet(h).find((r) => r.id === 'crit')!.does;
    expect(does()).not.toMatch(/adds nothing/);
    h.inventory.push({ id: 'x', name: 'x', slot: 'ring', rarity: 'rare', ilvl: 1, stats: [{ stat: 'crit', value: 120 }] } as never);
    h.equipped.ring = 'x';
    expect(does()).toMatch(/more adds nothing/);
  });
});
