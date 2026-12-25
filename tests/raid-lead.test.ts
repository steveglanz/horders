import { describe, expect, it } from 'vitest';
import { ENTRY_BOSS, World } from '../sim/world';
import type { ClassId } from '../sim/content/emberwright';
import { fillClasses } from '../sim/content/botfill';

/** A tier 15 Strongroom led by `cls`; `fillBots` of the three others are Fill bots. */
const raid = (cls: ClassId, fillBots: number, tier = 15): World =>
  new World({ seed: 1, dungeon: 'hoard', tier, cls, omens: [], party: fillClasses([{ cls }]).map((c) => ({ cls: c })), partySize: 4, fillBots });

describe('batch 17 step 11m: a raid boss lasts for the hero a player brings (ENTRY_BOSS lead, leadHit)', () => {
  const row = ENTRY_BOSS.hoard![15];

  it('with Fill bots, the one real hero brings its class share of health and hits', () => {
    const e = raid('emberwright', 3).entryBoss!;
    expect(e.hp).toBeCloseTo(row.hp * row.lead!.emberwright!, 6);
    expect(e.hit).toBeCloseTo(row.hit * row.leadHit!.emberwright!, 6);
    expect(e.hp).toBeGreaterThan(row.hp);
    expect(e.hit).toBeLessThan(row.hit);
  });

  it('a class without a share keeps the row, whoever the bots are', () => {
    const w = raid('slagbinder', 3);
    expect(w.entryBoss).toMatchObject({ hp: row.hp, hit: row.hit });
  });

  it('two or more real heroes keep the row', () => {
    expect(raid('emberwright', 0).entryBoss).toMatchObject({ hp: row.hp, hit: row.hit });
    expect(raid('emberwright', 2).entryBoss).toMatchObject({ hp: row.hp, hit: row.hit });
  });

  it('every tier the door offers has shares: the doors open by level, so it is the same hero at each', () => {
    for (const place of ['crucible', 'hoard', 'smeltery', 'flue'] as const) for (const [t, r] of Object.entries(ENTRY_BOSS[place]!)) {
      if (Number(t) > 15) continue;
      expect(r.lead?.emberwright, `${place} t${t}`).toBeGreaterThan(1.5);
      expect(r.leadHit?.emberwright, `${place} t${t}`).toBeLessThan(1);
    }
    const t12 = ENTRY_BOSS.hoard![12];
    expect(raid('emberwright', 3, 12).entryBoss!.hp).toBeCloseTo(t12.hp * t12.lead!.emberwright!, 6);
    expect(raid('emberwright', 0, 12).entryBoss).toMatchObject({ hp: t12.hp, hit: t12.hit });
  });

  it('batch 19 step 2b: a real Lumen brings a share in every raid, at every tier its door offers', () => {
    for (const place of ['crucible', 'hoard', 'smeltery', 'flue'] as const) for (const [t, r] of Object.entries(ENTRY_BOSS[place]!)) {
      if (Number(t) > 15) continue;
      expect(r.lead?.lumen, `${place} t${t}`).toBeGreaterThan(1);
      expect(r.leadHit?.lumen, `${place} t${t}`).toBeLessThan(1);
    }
  });

  it('batch 19 step 2b: Cousin Stamp is one size for every party, with or without an Emberwright', () => {
    const at = (cls: ClassId, tier: number): number =>
      new World({ seed: 1, dungeon: 'pressworks', tier, cls, omens: [], party: fillClasses([{ cls }]).map((c) => ({ cls: c })), partySize: 4, fillBots: 3 }).entryBoss!.hp;
    for (let t = 10; t <= 15; t++) expect(at('slagbinder', t), `t${t}`).toBeCloseTo(at('lumen', t), 6);
  });

  it('batch 20 step 4: a real Bulwark leading the Ashvents at t15 meets less health; bots, other leads and real parties do not', () => {
    const r15 = ENTRY_BOSS.ashvents![15], full = r15.hp * r15.party!.emberwright!;
    const at = (cls: ClassId, fillBots: number): number =>
      new World({ seed: 1, dungeon: 'ashvents', tier: 15, cls, omens: [], party: fillClasses([{ cls }]).map((c) => ({ cls: c })), partySize: 4, fillBots }).entryBoss!.hp;
    expect(at('bulwark', 3)).toBeCloseTo(full * r15.lead!.bulwark!, 6);
    expect(r15.lead!.bulwark!).toBeLessThan(1);
    for (const c of ['lumen', 'duskblade', 'emberwright'] as ClassId[]) expect(at(c, 3), c).toBeCloseTo(full, 6);
    expect(at('bulwark', 0)).toBeCloseTo(full, 6);
  });
});
