import { describe, expect, it } from 'vitest';
import { World, RESTLESS } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';

/** The opening's Kiln Mother, just spawned (bot play up to her). */
function openingBoss(): World {
  const w = new World({ seed: 1, dungeon: 'kiln', tier: 1, cls: 'emberwright', halls: true, firstDelve: true, unlockLevel: 1 });
  while (w.state !== 'ended' && w.time < 600 && !(w.bossIndex >= 0 && w.enemies[w.bossIndex].alive)) {
    if (w.state === 'draft') w.choose(botChoose(w));
    else w.step(botInput(w));
  }
  expect(w.bossIndex).toBeGreaterThanOrEqual(0);
  return w;
}

describe('RESTLESS (Steve, 11 Dec: a boss nobody lets hit them does something)', () => {
  it('the opening Kiln Mother, not let to land a hit for 10 s, warns, then calls Hounds and walks faster', () => {
    const w = openingBoss();
    const b = w.enemies[w.bossIndex];
    const seen: string[] = [];
    let warnAt = 0, goAt = 0;
    // Test-only: nothing she does lands, so she never calms.
    const proto = World.prototype as any;
    const hurt = proto.hurtPlayer;
    proto.hurtPlayer = function () { /* nothing lands */ };
    try {
      while (w.state === 'running' && w.time < 200 && !goAt) {
        w.step({ x: 0, y: 0 });
        for (const ev of w.events) if (ev.type === 'bossRestless') {
          seen.push(ev.stage);
          if (ev.stage === 'warn' && !warnAt) warnAt = w.time;
          if (ev.stage === 'go') goAt = w.time;
        }
      }
    } finally { proto.hurtPlayer = hurt; }
    expect(seen).toEqual(['warn', 'go']);
    expect(goAt - warnAt).toBeGreaterThan(0.5);
    const hounds = w.enemies.filter((e) => e.alive && e.restHound);
    expect(hounds.length).toBe(RESTLESS.hounds.first);
    expect(b.restN).toBe(1);
  });

  it('a hit she lands calms her: count back to 0', () => {
    const w = openingBoss();
    const b = w.enemies[w.bossIndex];
    b.restN = 2;
    b.restCalm = 9;
    (w as any).hurtPlayer(5, w.bossIndex);
    expect(b.restN).toBe(0);
    expect(b.restCalm).toBe(0);
  });
});
