import { describe, expect, it } from 'vitest';
import { World, RESTLESS } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';

/** RESTLESS (Steve, 11 Dec): the Iron Uncle's Iron Hook. A chain line to the farthest hero; still on it, you're dragged to him. */
describe('RESTLESS Iron Hook on the Iron Uncle', () => {
  const start = () => {
    const w = new World({ seed: 2, dungeon: 'hammerdeep', tier: 4, omens: [], cls: 'bulwark', party: [{ cls: 'lumen', name: 'l' }, { cls: 'emberwright', name: 'e' }] });
    while (w.state !== 'ended' && !(w.bossIndex >= 0 && w.enemies[w.bossIndex]?.alive && w.enemies[w.bossIndex].kind === 'ondrel') && w.time < 900) {
      if (w.state === 'draft') { const h = Math.max(0, w.heroes.findIndex((_, i) => w.choicesOf(i).length > 0)); w.use(h); const pick = botChoose(w); w.use(0); w.choose(pick, h); continue; }
      w.step(w.heroes.map((_, i) => { w.use(i); const inp = botInput(w); w.use(0); return inp; }));
    }
    const W = w as unknown as { invulnerable: boolean; uncleIronHook(i: number, n: number): void; iuClock: { hookAt: number } };
    W.invulnerable = true;
    const b = w.enemies[w.bossIndex];
    // Heroes 0 and 1 beside him, hero 2 far off toward the middle of the room (so the arena edge doesn't move them).
    const a = Math.atan2(-b.y, -b.x), ca = Math.cos(a), sa = Math.sin(a);
    w.heroes.forEach((h, k) => { const d = k === 2 ? 320 : 70, o = k === 1 ? 40 : 0; h.player.x = b.x + ca * d - sa * o; h.player.y = b.y + sa * d + ca * o; });
    return { w, W, b, ca, sa };
  };
  const still = (w: World, s: number) => { for (let t = 0; t < s; t += 1 / 30) w.step(w.heroes.map(() => ({ x: 0, y: 0 }))); };

  it('is named Iron Hook and drags the farthest hero, still on the line, to his side', () => {
    expect(RESTLESS.moves.ondrel).toBe('Iron Hook');
    const { w, W, b } = start();
    expect(w.state).not.toBe('ended');
    W.uncleIronHook(w.bossIndex, 1);
    const line = w.telegraphs.find((t) => t.alive && t.art === 'hook');
    expect(line).toBeDefined();
    expect(W.iuClock.hookAt).toBeGreaterThan(w.time);
    still(w, RESTLESS.hook.show + 0.2);
    const p = w.heroes[2].player;
    expect(Math.hypot(p.x - b.x, p.y - b.y)).toBeLessThan(b.def.radius + 40);
    expect(W.iuClock.hookAt).toBe(0);
  });

  it('misses a hero who steps off the line', () => {
    const { w, W, b, ca, sa } = start();
    W.uncleIronHook(w.bossIndex, 1);
    const p = w.heroes[2].player;
    p.x -= sa * 120;
    p.y += ca * 120;
    still(w, RESTLESS.hook.show + 0.2);
    expect(Math.hypot(p.x - b.x, p.y - b.y)).toBeGreaterThan(250);
  });
});
