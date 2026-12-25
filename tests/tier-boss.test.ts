import { describe, expect, it } from 'vitest';
import { ENTRY_BOSS, FIRST_TOP, HARDER, KILN_BOSS_HP, SOLO_TIER_SHARE, TIER_BOSS, TIER_BOSS_HIT, World, soloTierHit, tierBoss } from '../sim/world';
import { DUNGEONS, DungeonId, SOLO_DUNGEON_IDS } from '../sim/content/dungeon';
import { MAX_TIER } from '../sim/content/scaling';
import { KEYS } from '../sim/content/keys';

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
    expect(w.entryBoss!.hp).toBeCloseTo(ENTRY_BOSS.coldmarrow![10].hp * (ENTRY_BOSS.coldmarrow![10].cls?.lumen ?? 1) * (SOLO_TIER_SHARE.coldmarrow?.lumen?.[10] ?? 1));
  });

  it('a solo hero takes its class share; a party does not', () => {
    const solo = new World({ seed: 1, dungeon: 'glarewell', tier: 11, cls: 'emberwright' });
    expect(solo.entryBoss!.hp).toBeCloseTo(TIER_BOSS.glarewell!.hp[11] * TIER_BOSS.glarewell!.cls!.emberwright! * (SOLO_TIER_SHARE.glarewell?.emberwright?.[11] ?? 1));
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
    expect(w.entryBoss!.hp).toBeCloseTo(t.hp[8] * t.cls!.lumen! * t.band!.lumen![6] * (SOLO_TIER_SHARE.coldmarrow?.lumen?.[8] ?? 1));
  });
});

// 18 Dec 2026: a Delver's Key run kept its own growth (KEYS per level), with no TIER_BOSS share. Batch 16 step 5zzzz (23 Dec
// 2026): past the tier cap it has the share again, brought in over the first KEYS.bossFull levels, with softer hits.
describe('Key bosses past the tier cap', () => {
  const at = (keyLevel: number, tier = 15, extra = {}) => new World({ seed: 1, dungeon: 'kiln', tier, cls: 'emberwright', ...(keyLevel ? { keyLevel } : {}), ...extra } as never).entryBoss;
  it('a Key boss at full share is the plain tier-15 boss times the class share, and hits softer', () => {
    const plain = at(0)!, key = at(KEYS.bossFull)!;
    expect(key.hp).toBeCloseTo(plain.hp * KEYS.bossBy.emberwright!.kiln!);
    expect(key.hit).toBeCloseTo(plain.hit * KEYS.bossHit);
    // Past bossFull the share stays: only the Key's own growth (keyScale) goes on.
    expect(at(KEYS.bossFull + 40)).toEqual(key);
  });
  it('comes in level by level, so a first Key is close to a boss with no share', () => {
    const hp = Array.from({ length: KEYS.bossFull }, (_, i) => at(i + 1)!.hp);
    for (let i = 1; i < hp.length; i++) expect(hp[i]).toBeGreaterThan(hp[i - 1]);
    expect(hp[0]).toBeLessThan(1.5);
  });
  it('leaves Keys below the tier cap, and bossFull 0, as they were', () => {
    expect(at(20, 14)).toBeUndefined();
    const was = KEYS.bossFull;
    KEYS.bossFull = 0;
    try { expect(at(20)).toBeUndefined(); } finally { KEYS.bossFull = was; }
  });
  it('a class listed in bossHitBy takes its own share of her hits (batch 20 step 1)', () => {
    for (const [cls, share] of Object.entries(KEYS.bossHitBy)) {
      const plain = at(0, 15, { cls })!, key = at(KEYS.bossFull, 15, { cls })!;
      expect(key.hit, cls).toBeCloseTo(plain.hit * share!);
    }
  });
  it('is bigger for every class in every solo place, and never hits harder where the class has no share of its own', () => {
    for (const d of SOLO_DUNGEON_IDS) for (const cls of ['emberwright', 'duskblade', 'bulwark', 'lumen', 'slagbinder'] as const) {
      const e = new World({ seed: 1, dungeon: d, tier: 15, cls, keyLevel: 20 }).entryBoss!;
      expect(e.hp, `${d} ${cls}`).toBeGreaterThan(1);
      if (!KEYS.bossHitBy[cls]) expect(e.hit, `${d} ${cls}`).toBeLessThan(1);
    }
  });
});

// Batch 19 step 2a: three tier-15 class shares (a fourth in batch 20 step 4) were re-fitted for plain delves; a Key boss keeps the old ones (KEYS.bossOwn).
describe('KEYS.bossOwn: a Key boss keeps the share it was fitted with', () => {
  it('sizes a full Key boss by bossOwn, not by the plain tier-15 share', () => {
    for (const [cls, byPlace] of Object.entries(KEYS.bossOwn)) for (const [d, own] of Object.entries(byPlace!)) {
      const row = tierBoss(d as DungeonId, MAX_TIER)!;
      const plain = row.hp * (row.cls?.[cls as 'bulwark'] ?? 1);
      const by = KEYS.bossBy[cls as 'bulwark']?.[d as DungeonId] ?? 1;
      const e = new World({ seed: 1, dungeon: d as DungeonId, tier: MAX_TIER, cls: cls as 'bulwark', keyLevel: KEYS.bossFull }).entryBoss!;
      expect(own, `${d} ${cls}`).not.toBe(SOLO_TIER_SHARE[d as DungeonId]?.[cls as 'bulwark']?.[MAX_TIER]);
      expect(e.hp, `${d} ${cls}`).toBeCloseTo(plain * own! * by);
      expect(e.hit, `${d} ${cls}`).toBeCloseTo(row.hit * (row.clsHit?.[cls as 'bulwark'] ?? 1) * soloTierHit(own!) * (KEYS.bossHitBy[cls as 'bulwark'] ?? KEYS.bossHit));
    }
  });
});

// Batch 15 step 7: a solo class's share at one tier (SOLO_TIER_SHARE), on the row or alone; a longer fight hits softer.
describe('SOLO_TIER_SHARE: a solo class share at one tier', () => {
  it('multiplies a curve row, an ENTRY_BOSS row, or stands alone on a tier with no row; never a party or a Key run', () => {
    const sh = SOLO_TIER_SHARE;
    // A curve tier (Glarewell 10 Bulwark: longer, so softer hits).
    const g = new World({ seed: 1, dungeon: 'glarewell', tier: 10, cls: 'bulwark' });
    const row = tierBoss('glarewell', 10)!;
    expect(sh.glarewell!.bulwark![10]).toBeGreaterThan(1);
    expect(g.entryBoss!.hp).toBeCloseTo(row.hp * row.cls!.bulwark! * sh.glarewell!.bulwark![10]);
    expect(g.entryBoss!.hit).toBeCloseTo(row.hit * soloTierHit(sh.glarewell!.bulwark![10]));
    // An ENTRY_BOSS row (Foundry 4 Lumen, the gate cell: shorter, hits unchanged).
    const f = new World({ seed: 1, dungeon: 'foundry', tier: 4, cls: 'lumen' });
    const e = ENTRY_BOSS.foundry![4];
    expect(f.entryBoss!.hp).toBeCloseTo(e.hp * e.cls!.lumen! * sh.foundry!.lumen![4]);
    expect(f.entryBoss!.hit).toBeCloseTo(e.hit);
    // No row at all (Kiln 3): the share alone.
    const k = new World({ seed: 1, dungeon: 'kiln', tier: 3, cls: 'bulwark' });
    expect(k.entryBoss).toEqual({ hp: sh.kiln!.bulwark![3], hit: soloTierHit(sh.kiln!.bulwark![3]) });
    // A class with no share at a tier with no row: none (Kiln 3 Duskblade has one, so ask a tier-1 Kiln run).
    expect(new World({ seed: 1, dungeon: 'kiln', tier: 1, cls: 'slagbinder' }).entryBoss).toBeUndefined();
    // A party, and a Key run, keep the row without it.
    const party = new World({ seed: 1, dungeon: 'glarewell', tier: 10, cls: 'bulwark', party: [{ cls: 'lumen', name: 'l' }] });
    expect(party.entryBoss!.hp).toBeCloseTo(row.hp);
    expect(new World({ seed: 1, dungeon: 'kiln', tier: 3, cls: 'bulwark', keyLevel: 5 }).entryBoss).toBeUndefined();
  });

  it('every share sits in 0.5-2.6 and on a tier a solo door offers', () => {
    for (const [p, byCls] of Object.entries(SOLO_TIER_SHARE)) for (const tiers of Object.values(byCls!)) for (const [t, v] of Object.entries(tiers!)) {
      expect(v).toBeGreaterThanOrEqual(0.5);
      expect(v).toBeLessThanOrEqual(2.6);
      expect(Number(t)).toBeGreaterThanOrEqual(DUNGEONS[p as DungeonId].unlockTier);
    }
  });
});

// Batch 17 step 12f: a climbing hero's first visit to tier 15 meets a boss their size; everyone else's tier 15 is as it was.
describe('FIRST_TOP: a first visit to tier 15', () => {
  const at = (extra = {}, dungeon: DungeonId = 'wrackline') => new World({ seed: 1, dungeon, tier: 15, cls: 'bulwark', heroLevel: 11, firstClear: true, ...extra } as never);
  it('shares out her health and never touches her hits', () => {
    for (const d of SOLO_DUNGEON_IDS) for (const cls of ['emberwright', 'duskblade', 'bulwark', 'lumen', 'slagbinder'] as const) {
      const now = at({ cls }, d).entryBoss!, plain = at({ cls, firstClear: false }, d).entryBoss!;
      expect(now.hp, `${d} ${cls}`).toBeCloseTo(plain.hp * (FIRST_TOP.boss[d]?.[cls] ?? 1));
      expect(now.hit, `${d} ${cls}`).toBeCloseTo(plain.hit);
    }
    for (const byCls of Object.values(FIRST_TOP.boss)) for (const v of Object.values(byCls!)) {
      expect(v).toBeGreaterThanOrEqual(0.5);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
  it("takes tier 14's softer hits", () => {
    expect(at().harderEarly).toEqual(HARDER.early.wrackline![14]);
    expect(at({ firstClear: false }).harderEarly).toBeUndefined();
  });
  it('is off after the first win, for a stronger hero, a Key, a party, a daily and lower tiers', () => {
    expect(at().firstTop).toBe(true);
    expect(at({ heroLevel: FIRST_TOP.level }).firstTop).toBe(true);
    for (const off of [{ firstClear: false }, { heroLevel: FIRST_TOP.level + 1 }, { heroLevel: undefined }, { keyLevel: 3 }, { party: [{ cls: 'lumen' }] }, { bounty: 5 }, { tier: 14 }]) {
      expect(at(off).firstTop, JSON.stringify(off)).toBe(false);
    }
  });
});
