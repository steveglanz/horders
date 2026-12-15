import { describe, expect, it } from 'vitest';
import { World, LUMEN_SNUFF } from '../sim/world';

// 15 Dec 2026: the Lumen's light burns a Snuffer LUMEN_SNUFF.dmg times as hard (its one bolt could not keep up with the
// Banked Queen's Snuffers at Coldmarrow t4-6). Same for the Emberwright at x2 (Coldmarrow t6); other classes,
// and both on other foes, are unchanged.
describe('Lumen vs Snuffers', () => {
  const hit = (cls: 'lumen' | 'emberwright' | 'duskblade', kind: 'snuffer' | 'rimehound'): number => {
    const w = new World({ seed: 1, cls, dungeon: 'coldmarrow', tier: 4, omens: [] }) as any;
    const i = w.spawn(kind, 300, 0);
    const e = w.enemies[i];
    e.maxHp = e.hp = 1e6;
    w.plantShot = false;
    w.damageEnemy(i, 100, false, true);
    return 1e6 - e.hp;
  };
  it('a Lumen hits a Snuffer harder, and only a Snuffer', () => {
    expect(LUMEN_SNUFF.dmg).toBeGreaterThan(1);
    expect(hit('lumen', 'snuffer') / hit('lumen', 'rimehound')).toBeCloseTo(LUMEN_SNUFF.dmg, 5);
    expect(hit('duskblade', 'snuffer') / hit('duskblade', 'rimehound')).toBeCloseTo(1, 5);
  });
  it('an Emberwright burns a Snuffer LUMEN_SNUFF.cls.emberwright times as hard', () => {
    expect(LUMEN_SNUFF.cls.emberwright).toBeGreaterThan(1);
    expect(hit('emberwright', 'snuffer') / hit('emberwright', 'rimehound')).toBeCloseTo(LUMEN_SNUFF.cls.emberwright!, 5);
  });
});
