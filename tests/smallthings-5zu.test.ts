import { describe, expect, it } from 'vitest';
import { World, QUENCH_MISS_CD, OVERHEAT } from '../sim/world';
import { OMENS } from '../sim/content/omens';
import { WORD_LINES } from '../client/coach';

// Batch 16 step 5zu (5zr panel, 20 Dec 2026): small things. Design calls and words open to Steve's veto
// (docs/design/first-sight.md "Batch 16 step 5zu").
type Inner = { quench(): void; douseOmenFire(): void; omensOnKill(e: World['enemies'][number]): void };

describe('batch 16 step 5zu', () => {
  it('Quench with nothing to stop is a short lockout, not half its cooldown, and throws no bolt', () => {
    for (const cls of ['emberwright', 'bulwark', 'duskblade', 'lumen', 'slagbinder'] as const) {
      const w = new World({ seed: 3, omens: [], cls, unlockLevel: 20 });
      const hp = w.enemies.map((e) => e.hp);
      (w as unknown as Inner).quench();
      expect(w.player.cds[3]).toBe(QUENCH_MISS_CD);
      expect(QUENCH_MISS_CD).toBeLessThan(w.abilityCooldown(3) / 2);
      expect(w.enemies.map((e) => e.hp)).toEqual(hp);
    }
  });

  it("a cleared room's Kindled Dead fire goes out, and other marks stay", () => {
    const w = new World({ seed: 3, omens: ['kindledDead'], cls: 'emberwright' });
    const inner = w as unknown as Inner;
    // A tough foe (gold or blue bar) leaves the circle; any foe will do once it reads as an elite.
    const tough = w.enemies[0];
    tough.def = { ...tough.def, rank: 'elite' };
    inner.omensOnKill(tough);
    const fire = w.telegraphs.filter((t) => t.alive && t.blow === OMENS.kindledDead.hit);
    expect(fire.length).toBe(1);
    w.telegraphs.push({ ...fire[0], blow: undefined, owner: 0 });
    inner.douseOmenFire();
    expect(w.telegraphs.filter((t) => t.alive && t.blow === OMENS.kindledDead.hit).length).toBe(0);
    expect(w.telegraphs.filter((t) => t.alive).length).toBe(1);
  });

  it('the Heat line says full burns, and the first Overheat says why and names the Q skill', () => {
    const w = new World({ seed: 3, omens: [], cls: 'emberwright' });
    expect(WORD_LINES.heat(w)).toContain(`From ${OVERHEAT.from}`);
    expect(WORD_LINES.heat(w)).toContain('full, it burns you');
    expect(WORD_LINES.overheat(w)).toBe(`Overheat: your Heat hit full and burned you. Tap ${w.abilities[0].name} to spend Heat before the bar fills.`);
  });
});
