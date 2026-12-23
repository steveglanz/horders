import { describe, expect, it } from 'vitest';
import { World, RESTLESS } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { plantOff } from './plantoff';

// Seeded bot fights from before plant to shoot.
plantOff();

/** RESTLESS (Steve, 11 Dec): Cousin Stamp's Stamp Row. Stamps down the farthest hero's run; keep running straight and they land on you. */
describe('RESTLESS Stamp Row on Cousin Stamp', () => {
  const start = () => {
    const w = new World({ seed: 2, dungeon: 'pressworks', tier: 10, omens: [], cls: 'bulwark', party: [{ cls: 'lumen', name: 'l' }, { cls: 'emberwright', name: 'e' }] });
    // Straight to his fight, the last of the run: bots playing the ones before it took up to 30 s on CI.
    const run = w as unknown as { encounter: number; route: unknown[]; phase: string; phaseT: number };
    run.encounter = run.route.length - 1; run.phase = 'intro'; run.phaseT = 0.5;
    while (w.state !== 'ended' && !(w.bossIndex >= 0 && w.enemies[w.bossIndex]?.alive && w.enemies[w.bossIndex].kind === 'oskel') && w.time < 60) {
      if (w.state === 'draft') { const h = Math.max(0, w.heroes.findIndex((_, i) => w.choicesOf(i).length > 0)); w.use(h); const pick = botChoose(w); w.use(0); w.choose(pick, h); continue; }
      w.step(w.heroes.map((_, i) => { w.use(i); const inp = botInput(w); w.use(0); return inp; }));
    }
    const W = w as unknown as { invulnerable: boolean; cousinStampRow(i: number, n: number): void };
    W.invulnerable = true;
    const b = w.enemies[w.bossIndex];
    // Heroes 0 and 1 beside him, hero 2 off toward the middle of the room, standing still.
    const a = Math.atan2(-b.y, -b.x), ca = Math.cos(a), sa = Math.sin(a);
    w.heroes.forEach((h, k) => { const d = k === 2 ? 220 : 70, o = k === 1 ? 40 : 0; h.player.x = h.player.px = b.x + ca * d - sa * o; h.player.y = h.player.py = b.y + sa * d + ca * o; });
    return { w, W, b, ca, sa };
  };

  it('is named Stamp Row: a growing row of stamps from the farthest hero, away from him, landing one after another', () => {
    expect(RESTLESS.moves.oskel).toBe('Stamp Row');
    const { w, W, b } = start();
    expect(w.state).not.toBe('ended');
    const p = w.heroes[2].player;
    W.cousinStampRow(w.bossIndex, 1);
    const row = w.telegraphs.filter((t) => t.alive && t.art === 'stamp' && t.r === RESTLESS.stamps.r);
    expect(row.length).toBe(RESTLESS.stamps.first);
    // A still hero: the first stamp on their own spot, the next ones further from him, each landing later.
    expect(Math.hypot(row[0].x - p.x, row[0].y - p.y)).toBeLessThan(1);
    for (let k = 1; k < row.length; k++) {
      expect(Math.hypot(row[k].x - b.x, row[k].y - b.y)).toBeGreaterThan(Math.hypot(row[k - 1].x - b.x, row[k - 1].y - b.y));
      expect(row[k].dur).toBeGreaterThan(row[k - 1].dur);
    }
    W.cousinStampRow(w.bossIndex, 9);
    expect(w.telegraphs.filter((t) => t.alive && t.art === 'stamp' && t.r === RESTLESS.stamps.r).length).toBeLessThanOrEqual(RESTLESS.stamps.first + RESTLESS.stamps.cap);
  });

  it('lands on a hero who keeps running straight, and misses one who turns', () => {
    const run = (turn: boolean) => {
      const { w, W, ca, sa } = start();
      (w as unknown as { invulnerable: boolean }).invulnerable = false;
      const p = w.heroes[2].player;
      // Running sideways to him, across the room.
      const vx = -sa, vy = ca;
      const go = (x: number, y: number, s: number) => { for (let t = 0; t < s; t += 1 / 30) w.step(w.heroes.map((_, k) => (k === 2 ? { x, y } : { x: 0, y: 0 }))); };
      go(vx, vy, 0.3);
      p.hp = p.maxHp = 100000;
      W.cousinStampRow(w.bossIndex, 1);
      const before = p.hp;
      if (turn) go(-vx, -vy, 3.2); else go(vx, vy, 3.2);
      return before - p.hp;
    };
    expect(run(false)).toBeGreaterThan(0);
    expect(run(true)).toBe(0);
  });
});
