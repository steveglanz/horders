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

// Batch 13 step 2b: a class's own share by gear band (`band`) on top of `cls`, read at or under the tier.
describe('TIER_BOSS band: a class share per gear band', () => {
  it('multiplies cls by the band at or under the tier', () => {
    const t = TIER_BOSS.coldmarrow!;
    expect(tierBoss('coldmarrow', 8)!.cls!.lumen).toBeCloseTo(t.cls!.lumen! * t.band!.lumen![6]);
    expect(tierBoss('coldmarrow', 12)!.cls!.lumen).toBeCloseTo(t.cls!.lumen! * t.band!.lumen![10]);
    expect(tierBoss('coldmarrow', 15)!.cls!.lumen).toBeCloseTo(t.cls!.lumen! * t.band!.lumen![13]);
    // A class with no band keeps its cls; the table itself is not changed.
    expect(tierBoss('coldmarrow', 15)!.cls!.emberwright).toBeCloseTo(t.cls!.emberwright! * t.band!.emberwright![13]);
    expect(tierBoss('kiln', 8)!.cls!.emberwright).toBe(TIER_BOSS.kiln!.cls!.emberwright);
    expect(TIER_BOSS.coldmarrow!.cls!.lumen).toBe(0.78);
    const w = new World({ seed: 1, dungeon: 'coldmarrow', tier: 8, cls: 'lumen' });
    expect(w.entryBoss!.hp).toBeCloseTo(t.hp[8] * t.cls!.lumen! * t.band!.lumen![6]);
  });
});

// 18 Dec 2026: a Delver's Key run keeps its own growth (KEYS per level); the TIER_BOSS curve stays off it.
describe('TIER_BOSS stays off Key runs', () => {
  it('a Key run at a curve tier has no tier boss share; the plain run at that tier does', () => {
    const plain = new World({ seed: 1, dungeon: 'kiln', tier: 15, cls: 'emberwright' });
    expect(plain.entryBoss!.hp).toBeGreaterThan(1);
    const key = new World({ seed: 1, dungeon: 'kiln', tier: 15, cls: 'emberwright', keyLevel: 20 });
    expect(key.entryBoss).toBeUndefined();
  });
});
