import { describe, expect, it } from 'vitest';
import { World, RESTLESS } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { plantOff } from './plantoff';

// Seeded bot fights from before plant to shoot.
plantOff();

/** RESTLESS (Steve, 11 Dec): Cousin Fork's Fork Leap. She leaps at the farthest hero and slams where she lands. */
describe('RESTLESS Fork Leap on Cousin Fork', () => {
  const start = () => {
    const w = new World({ seed: 3, dungeon: 'ashvents', tier: 7, omens: [], cls: 'bulwark', party: [{ cls: 'lumen', name: 'l' }, { cls: 'emberwright', name: 'e' }] });
    while (w.state !== 'ended' && !(w.bossIndex >= 0 && w.enemies[w.bossIndex]?.alive && w.enemies[w.bossIndex].kind === 'ysmeret') && w.time < 900) {
      if (w.state === 'draft') { const h = Math.max(0, w.heroes.findIndex((_, i) => w.choicesOf(i).length > 0)); w.use(h); const pick = botChoose(w); w.use(0); w.choose(pick, h); continue; }
      w.step(w.heroes.map((_, i) => { w.use(i); const inp = botInput(w); w.use(0); return inp; }));
    }
    const W = w as unknown as { invulnerable: boolean; cousinForkLeap(i: number, n: number): void };
    W.invulnerable = true;
    const b = w.enemies[w.bossIndex];
    // Heroes 0 and 1 beside her, hero 2 off toward the middle of the room, standing still.
    const a = Math.atan2(-b.y, -b.x), ca = Math.cos(a), sa = Math.sin(a);
    w.heroes.forEach((h, k) => { const d = k === 2 ? 260 : 70, o = k === 1 ? 40 : 0; h.player.x = h.player.px = b.x + ca * d - sa * o; h.player.y = h.player.py = b.y + sa * d + ca * o; });
    return { w, W, b, ca, sa };
  };
  const idle = (w: World, s: number, mv?: { x: number; y: number }) => {
    for (let t = 0; t < s; t += 1 / 30) w.step(w.heroes.map((_, k) => (k === 2 && mv ? mv : { x: 0, y: 0 })));
  };

  it('is named Fork Leap: a ring on the farthest hero, and she lands in it', () => {
    expect(RESTLESS.moves.ysmeret).toBe('Fork Leap');
    const { w, W, b } = start();
    expect(w.state).not.toBe('ended');
    const p = w.heroes[2].player;
    W.cousinForkLeap(w.bossIndex, 1);
    const ring = w.telegraphs.filter((t) => t.alive && t.art === 'flame' && t.r === RESTLESS.leap.r);
    expect(ring.length).toBe(1);
    expect(Math.hypot(ring[0].x - p.x, ring[0].y - p.y)).toBeLessThan(1);
    const from = Math.hypot(b.x - p.x, b.y - p.y);
    idle(w, RESTLESS.leap.show / 2);
    // Half way there, in the air.
    const mid = Math.hypot(b.x - ring[0].x, b.y - ring[0].y);
    expect(mid).toBeLessThan(from * 0.7);
    expect(mid).toBeGreaterThan(from * 0.3);
    idle(w, RESTLESS.leap.show / 2 + 0.1);
    expect(Math.hypot(b.x - ring[0].x, b.y - ring[0].y)).toBeLessThan(25);
  });

  it('lands on a hero who keeps running straight, and misses one who turns', () => {
    const run = (turn: boolean) => {
      const { w, W, ca, sa } = start();
      (w as unknown as { invulnerable: boolean }).invulnerable = false;
      const p = w.heroes[2].player;
      // Running sideways to her, across the room.
      const vx = -sa, vy = ca;
      idle(w, 0.3, { x: vx, y: vy });
      p.hp = p.maxHp = 100000;
      W.cousinForkLeap(w.bossIndex, 1);
      const before = p.hp;
      idle(w, RESTLESS.leap.show + 0.2, turn ? { x: -vx, y: -vy } : { x: vx, y: vy });
      return before - p.hp;
    };
    expect(run(false)).toBeGreaterThan(0);
    expect(run(true)).toBe(0);
  });
});
