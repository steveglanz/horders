import { describe, expect, it } from 'vitest';
import { FOE_AI, FOE_SWING, VARIETY, World } from '../sim/world';
import { MIN_WARNING_SEC } from '../client/style';
import { KNOCK_SHARE } from '../client/feel';

// Batch 15 step 9a (polish.md F1): every trash red mark and cast bar warns at least MIN_WARNING_SEC. The one exception
// F1 names is a trash melee swing (FOE_SWING.wind): a blow only 14 px past the foe's body, shown by its rear-back pose,
// the red wedge and your danger ring. tools/fightcheck.ts lists every red mark and cast bar of whole runs.
describe('trash tells (polish.md F1)', () => {
  it('a lunge lane and a Lob warn at least 0.8 s', () => {
    expect(FOE_AI.lungeWind).toBeGreaterThanOrEqual(MIN_WARNING_SEC);
    expect(VARIETY.lobCast).toBeGreaterThanOrEqual(MIN_WARNING_SEC);
    expect(VARIETY.lobLand).toBeGreaterThanOrEqual(MIN_WARNING_SEC);
  });

  it("a Hound's Snap and an Ember Twin's Flare show their cone and cast bar 0.8 s", () => {
    type Q = { spawn(kind: string, x: number, y: number): number; runAbilities(i: number, dt: number): void };
    for (const [kind, place] of [['cinderhound', 'kiln'], ['emberTwin', 'foundry']] as const) {
      const w = new World({ seed: 2, dungeon: place, omens: [], cls: 'emberwright' });
      const q = w as unknown as Q;
      for (const e of w.enemies) e.alive = false;
      const i = q.spawn(kind, w.player.x + 80, w.player.y);
      w.enemies[i].abilityT = 0;
      q.runAbilities(i, 1 / 30);
      const t = w.telegraphs.find((m) => m.alive && m.owner === i);
      expect(t, kind).toBeDefined();
      expect(t!.dur).toBeGreaterThanOrEqual(MIN_WARNING_SEC);
      expect(w.enemies[i].castDur).toBeGreaterThanOrEqual(MIN_WARNING_SEC);
    }
  });

  it('the trash melee swing is the one shorter tell F1 allows, and a boss swing is not', () => {
    expect(FOE_SWING.wind).toBeLessThan(MIN_WARNING_SEC);
    expect(FOE_SWING.bossWind).toBeGreaterThanOrEqual(MIN_WARNING_SEC);
  });
});

describe('knockback (polish.md F7, batch 15 step 9c)', () => {
  it('normal foes take the full push, elites half, rares and bosses none', () => {
    expect(KNOCK_SHARE.normal).toBe(1);
    expect(KNOCK_SHARE.elite).toBe(0.5);
    expect(KNOCK_SHARE.rare ?? 0).toBe(0);
    expect(KNOCK_SHARE.boss ?? 0).toBe(0);
  });
});
