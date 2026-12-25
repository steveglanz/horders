import { describe, expect, it } from 'vitest';
import { ENTRY_BOSS, World } from '../sim/world';
import { fillClasses } from '../sim/content/botfill';
import type { ClassId } from '../sim/content/emberwright';

// Batch 12 step 3a: the Iron Uncle's t4 health is sized for the party Fill with bots gives, with an Emberwright's share.
describe('ENTRY_BOSS party share', () => {
  const entry = (cls: ClassId) => new World({ seed: 1, cls, dungeon: 'hammerdeep', tier: 4, halls: true, omens: [], party: fillClasses([{ cls }]).map((c) => ({ cls: c })) }).entryBoss!.hp;
  const row = ENTRY_BOSS.hammerdeep![4];

  it('a party with no Emberwright (the Slagbinder\'s fill) takes the row\'s health and his own small share', () => {
    expect(fillClasses([{ cls: 'slagbinder' }])).not.toContain('emberwright');
    // 25 Dec 2026: x1.12 at t4, his fight sat on the 60 s floor.
    expect(entry('slagbinder')).toBeCloseTo(row.hp * row.party!.slagbinder!, 6);
    expect(row.party!.slagbinder).toBeLessThan(1.2);
  });

  it('a party with an Emberwright takes her share on top, whoever leads', () => {
    for (const c of ['bulwark', 'lumen', 'duskblade', 'emberwright'] as ClassId[]) expect(entry(c)).toBeCloseTo(row.hp * row.party!.emberwright!, 6);
  });

  it('a solo hero is not a party', () => {
    expect(new World({ seed: 1, cls: 'emberwright', dungeon: 'hammerdeep', tier: 4, halls: true, omens: [] }).entryBoss!.hp).toBeCloseTo(row.hp, 6);
  });
});

// Batch 13 step 3: every tier of the group places a lead's Fill party meets has the same split, and a party with an
// Emberwright meets the health the rows had before (batch 5 step 1b), so only the Slagbinder's party changes there.
// Batch 19 step 2b took the Pressworks' split out again.
// Batch 13 step 3b took 10% off Pressworks t12 for every party (0.8 -> 0.72) along with softer hits.
describe('ENTRY_BOSS party share at every group tier', () => {
  const before: Record<'ashvents' | 'pressworks', Record<number, number>> = {
    ashvents: { 7: 2, 8: 1.75, 9: 1.55, 10: 1.2, 11: 1.25, 12: 1.3, 13: 1.35, 14: 1.35, 15: 1.35, 16: 1.35 },
    // Batch F step F6: two fights before Oskel, every Pressworks row x0.8.
    pressworks: { 10: 0.8, 11: 0.6, 12: 0.576, 13: 0.68 },
  };
  const hp = (place: 'hammerdeep' | 'ashvents' | 'pressworks', tier: number, cls: ClassId) =>
    new World({ seed: 1, cls, dungeon: place, tier, halls: true, omens: [], party: fillClasses([{ cls }]).map((c) => ({ cls: c })) }).entryBoss!.hp;

  it('an Emberwright party keeps the old health; the Slagbinder\'s gets less in the Ashvents', () => {
    for (const place of ['ashvents', 'pressworks'] as const) for (const [t, old] of Object.entries(before[place])) {
      // Batch F step F7 (21 Dec 2026): the Ashvents' two-fight map took 15% off every row (two fights before the boss).
      // Group bosses 60-90 s (22 Dec 2026): Cousin Fork t10 x1.1, Oskel t13 x1.12 (their fights ran 42-60 s). Batch 17 step 2: Oskel t11 x1.1.
      const lift = place === 'ashvents' && t === '10' ? 1.1 : place === 'pressworks' && t === '13' ? 1.12 : place === 'pressworks' && t === '11' ? 1.1 : 1;
      // Batch 16 step 5zzzq (23 Dec 2026): her moves take turns, so fights run longer; the Emberwright's share came down at t7-9 and t11. Batch 19 step 2b: t12 too.
      const turns = place === 'ashvents' ? ({ 7: 1.42 / 1.56, 8: 1.36 / 1.5, 9: 1.34 / 1.46, 11: 1.3 / 1.39, 12: 1.25 / 1.35 } as Record<string, number>)[t] ?? 1 : 1;
      const was = turns * old * (place === 'ashvents' ? 0.85 : 1) * lift;
      expect(hp(place, Number(t), 'lumen'), `${place} t${t}`).toBeCloseTo(was, 6);
      // Batch 19 step 2b (25 Dec 2026): in the Pressworks the Slagbinder's party kills as fast as the rest (47-56 s), so it meets the same health.
      if (place === 'pressworks') expect(hp(place, Number(t), 'slagbinder'), `${place} t${t}`).toBeCloseTo(was, 6);
      else expect(hp(place, Number(t), 'slagbinder'), `${place} t${t}`).toBeLessThan(was * 0.82);
    }
  });

  // Group bosses 60-90 s (22 Dec 2026): the Iron Uncle ran 30-58 s at t10-15 with no row; rows there carry the share too.
  // Fair test heroes (same day): t7-9 as well, once the sweep played a hero a player has there.
  it('the Hammerdeep\'s t4-15 rows all carry the share', () => {
    for (const t of [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]) expect(hp('hammerdeep', t, 'bulwark') / hp('hammerdeep', t, 'slagbinder')).toBeGreaterThan(t === 4 ? 1.4 : 1.5);
  });
});
