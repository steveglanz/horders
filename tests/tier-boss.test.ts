import { describe, expect, it } from 'vitest';
import { ENTRY_BOSS, KILN_BOSS_HP, TIER_BOSS, TIER_BOSS_HIT, World, tierBoss } from '../sim/world';
import { DUNGEONS, DungeonId } from '../sim/content/dungeon';
import { MAX_TIER } from '../sim/content/scaling';

// Batch 13 step 2: every tier a solo door offers has a boss sizing (an ENTRY_BOSS row or the TIER_BOSS curve).
describe('TIER_BOSS: bosses sized at every solo tier', () => {
  const solo: DungeonId[] = ['kiln', 'foundry', 'glarewell', 'coldmarrow', 'wrackline'];

  it('covers every tier from 4 (Kiln) or the unlock tier to MAX_TIER, outside the ENTRY_BOSS and KILN_BOSS_HP tiers', () => {
    for (const p of solo) {
      for (let t = DUNGEONS[p].unlockTier; t <= MAX_TIER; t++) {
        if (ENTRY_BOSS[p]?.[t] || (p === 'kiln' && KILN_BOSS_HP[t] !== undefined)) continue;
        expect(TIER_BOSS[p]?.hp[t], `${p} t${t}`).toBeGreaterThan(1);
      }
    }
  });

  it('a curve tier reads its hp and softer hits; an ENTRY_BOSS row wins over the curve', () => {
    const k = tierBoss('kiln', 5)!;
    expect(k.hp).toBe(TIER_BOSS.kiln!.hp[5]);
    expect(k.hit).toBeCloseTo(Math.min(1, TIER_BOSS_HIT / k.hp ** 0.5));
    const f = tierBoss('foundry', 9)!;
    expect(f.hit).toBeCloseTo(Math.min(1, TIER_BOSS_HIT / f.hp));
    expect(tierBoss('kiln', 2)).toBeUndefined();
    const w = new World({ seed: 1, dungeon: 'coldmarrow', tier: 10, cls: 'lumen' });
    expect(w.entryBoss!.hp).toBeCloseTo(ENTRY_BOSS.coldmarrow![10].hp * (ENTRY_BOSS.coldmarrow![10].cls?.lumen ?? 1));
  });

  it('a solo hero takes its class share; a party does not', () => {
    const solo = new World({ seed: 1, dungeon: 'glarewell', tier: 11, cls: 'emberwright' });
    expect(solo.entryBoss!.hp).toBeCloseTo(TIER_BOSS.glarewell!.hp[11] * TIER_BOSS.glarewell!.cls!.emberwright!);
    const party = new World({ seed: 1, dungeon: 'glarewell', tier: 11, cls: 'emberwright', party: [{ cls: 'bulwark', name: 'b' }] });
    expect(party.entryBoss!.hp).toBeCloseTo(TIER_BOSS.glarewell!.hp[11]);
  });
});
