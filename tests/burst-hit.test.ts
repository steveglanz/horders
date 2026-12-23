import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { BIG_HIT_SHARE, BURST_SHARE, BURST_WINDOW, bigHitLine, burstLine } from '../sim/mastery';

type Inner = { hurtPlayer(amount: number, src?: number, unblockable?: boolean, cause?: string, blow?: string): void };

function hero(): { w: World; take: (share: number, cause: string, blow?: string) => string | undefined } {
  const w = new World({ seed: 3, omens: [], cls: 'emberwright', unlockLevel: 10 });
  for (const e of w.enemies) e.alive = false;
  const p = w.player;
  p.maxHp = 1000; p.hp = 1000;
  const inner = w as unknown as Inner;
  const take = (share: number, cause: string, blow?: string) => {
    w.events.length = 0;
    p.hp = p.maxHp; p.shieldT = 0;
    inner.hurtPlayer(p.maxHp * share, -1, true, cause, blow);
    const ev = w.events.find((e) => e.type === 'playerHurt') as { name?: string } | undefined;
    return ev?.name;
  };
  return { w, take };
}

describe('batch 16 step 5p: damage that adds up names itself', () => {
  it('words: the biggest source, with its hit count from 2 to 6', () => {
    expect(burstLine('Lob!', 3)).toBe('Lob ×3!');
    expect(burstLine('Lob!', 1)).toBe('Lob!');
    expect(burstLine('Lava!', 38)).toBe('Lava!');
    expect(burstLine('', 3)).toBe('');
    expect(bigHitLine('its Mirror Ward', '')).toBe('Your hits came back!');
    expect(BURST_SHARE).toBeLessThan(BIG_HIT_SHARE);
  });

  it('small hits inside the window name the source once they add up, then the count starts again', () => {
    const { take } = hero();
    expect(take(0.05, 'Spout', 'Lob')).toBeUndefined();
    expect(take(0.05, 'Spout', 'Lob')).toBeUndefined();
    expect(take(0.05, 'Spout', 'Lob')).toBe('Lob ×3!');
    expect(take(0.05, 'Spout', 'Lob')).toBeUndefined();
  });

  it('a pack names whoever took most of it', () => {
    const { take } = hero();
    take(0.03, 'Soot Brush');
    take(0.04, 'Beadle');
    expect(take(0.06, 'Beadle')).toBe('Beadle ×2!');
  });

  it('a hit just under the big-hit line names itself with the hits before it', () => {
    const { take } = hero();
    take(0.02, 'Cinder Hound');
    expect(take(0.136, 'Firebox', 'Ground Pound')).toBe('Ground Pound!');
  });

  it('hits spread past the window stay quiet; a big hit still names itself at once', () => {
    const { w, take } = hero();
    take(0.07, 'Spout', 'Lob');
    for (let k = 0; k < Math.ceil((BURST_WINDOW + 0.2) * 60); k++) w.step({ x: 0, y: 0 });
    expect(take(0.07, 'Spout', 'Lob')).toBeUndefined();
    expect(take(0.2, 'Firebox', 'Ground Pound')).toBe('Ground Pound!');
  });
});
