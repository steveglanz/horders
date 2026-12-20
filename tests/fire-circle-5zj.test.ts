import { describe, expect, it } from 'vitest';
import { World, TICK } from '../sim/world';
import { ENEMIES } from '../sim/content/enemies';
import { OMENS } from '../sim/content/omens';
import { blowLine, felledBy, mastery, MasteryInput } from '../sim/mastery';

type Inner = { spawn(kind: string, x: number, y: number): number; omensOnKill(e: World['enemies'][number]): void };

// Batch 16 step 5zj (5zf panel, 3 testers): "Kindled Dead!" over the hero named the Omen, not the fire that hit them.
describe('batch 16 step 5zj: the Kindled Dead fire names itself', () => {
  it('the fire circle a tough foe leaves floats "Fire Circle!" and fells as an Omen', () => {
    const w = new World({ seed: 3, omens: ['kindledDead'], cls: 'emberwright', unlockLevel: 10 });
    for (const e of w.enemies) e.alive = false;
    const inner = w as unknown as Inner;
    const kind = (Object.keys(ENEMIES) as (keyof typeof ENEMIES)[]).find((k) => ENEMIES[k].rank === 'elite')!;
    const i = inner.spawn(kind, w.player.x + 20, w.player.y);
    const p = w.player;
    p.maxHp = 100; p.hp = 100;
    w.enemies[i].alive = false;
    inner.omensOnKill(w.enemies[i]);
    const names: (string | undefined)[] = [];
    for (let k = 0; k < Math.ceil(1.5 / TICK); k++) {
      w.step({ x: 0, y: 0 });
      for (const ev of w.events) if (ev.type === 'playerHurt') names.push(ev.name);
    }
    expect(names).toContain('Fire Circle!');
    expect(p.lastHurtBy).toBe('Kindled Dead');
    expect(p.lastBlow).toBe('Fire Circle');
    expect(blowLine(p.lastHurtBy!, p.lastBlow)).toBe('Felled by Fire Circle (an Omen)');
  });

  it("the Omen's own words name the fire, so its chip tip ties the hit to the Omen", () => {
    expect(OMENS.kindledDead.hit).toBe('Fire Circle');
    expect(OMENS.kindledDead.text).toContain('Fire Circle');
    const base = { victory: false, player: {}, kick: true, fName: 'Quench', soaks: 0, soaksMade: 0, time: 30, place: 'Ashvents', tier: 9, timed: false } as MasteryInput;
    const m = mastery({ ...base, player: { lastHurtBy: 'Kindled Dead', lastBlow: 'Fire Circle', hurtBy: { 'Kindled Dead': 40 } } });
    expect(m.blow).toBe('Felled by Fire Circle (an Omen)');
    expect(m.lesson).toBe(`Kindled Dead: ${OMENS.kindledDead.text} ${OMENS.kindledDead.tip}`);
    // Other blows are unchanged.
    expect(blowLine('Cinder Brute', 'Ground Pound')).toBe('Felled by Ground Pound');
    expect(blowLine('Spout', 'Lob')).toBe('Felled by Lob (Spout)');
    expect(felledBy('Kindled Dead')).toBe('Felled by Kindled Dead (an Omen)');
  });
});
