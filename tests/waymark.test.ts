import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { arrowGoal, arrowWay, guardLine, hallsWay, type ArrowMemo } from '../sim/halls';
import { harderOff } from './harderoff';

harderOff();

/** Batch 16 step 5d (19 Dec panel: after the Urn Warden the arrow pointed behind the hero, and the goal line never moved). */
describe('finding the way after a mid-room fight', () => {
  it('the room arrow never keeps a way point the hero has walked past (opening, bot, seeds 1-3)', () => {
    for (const seed of [1, 2, 3]) {
      const w = new World({ seed, dungeon: 'kiln', tier: 1, omens: [], cls: 'emberwright', firstDelve: true, halls: true });
      const m = w.halls!, p = w.player;
      const memo: ArrowMemo = { x: 0, y: 0, gx: NaN, gy: NaN };
      let frames = 0;
      for (let k = 0; k < 60 * 120 && !m.done && !w.victory; k++) {
        if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
        w.step(botInput(w));
        if (w.phase === 'fight') continue;
        const g = arrowGoal(m, p.x, p.y);
        if (!g) continue;
        const a = arrowWay(m, p.x, p.y, g, memo), b = hallsWay(m, p.x, p.y, g.x, g.y);
        const cos = ((a.x - p.x) * (b.x - p.x) + (a.y - p.y) * (b.y - p.y)) / (Math.hypot(a.x - p.x, a.y - p.y) * Math.hypot(b.x - p.x, b.y - p.y) || 1);
        expect(cos, `seed ${seed} t ${w.time.toFixed(1)} at ${Math.round(p.x)},${Math.round(p.y)}`).toBeGreaterThan(0.49);
        frames++;
      }
      expect(frames).toBeGreaterThan(300);
    }
  });

  it('the goal line counts the rooms to the door guard, so it changes after each fight', () => {
    const w = new World({ seed: 1, dungeon: 'kiln', tier: 1, omens: [], cls: 'emberwright', firstDelve: true, halls: true });
    const m = w.halls!;
    // The opening: R0, R1 (hounds), R3 (the Urn Warden), R5 (the Crock, the door guard).
    m.seen.fill(false); m.seen[0] = true;
    expect(guardLine(m)).toBe('Door guard: 3 rooms on');
    m.seen[1] = true;
    expect(guardLine(m)).toBe('Door guard: 2 rooms on');
    m.seen[2] = true;
    expect(guardLine(m)).toBe('Door guard: next room');
    m.seen[3] = true;
    expect(guardLine(m)).toBe('Find the door guard');
    m.packs.find((p) => p.guard)!.state = 'cleared';
    expect(guardLine(m)).toBe('The boss door is open');
  });
});
