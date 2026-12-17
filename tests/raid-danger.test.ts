import { describe, expect, it } from 'vitest';
import { World, PLACE_HP, RAID_BOSS, TICK } from '../sim/world';

type Inner = { damageEnemy(i: number, amount: number, canCrit: boolean): void };

/** A four-hero party in `dungeon`, nobody hurt, stepped until its boss is in. */
function atBoss(dungeon: 'crucible' | 'hoard' | 'smeltery' | 'flue', boss: string): World {
  const w = new World({ seed: 4, dungeon, omens: [], cls: 'bulwark', route: [boss as never], invulnerable: true,
    party: [{ cls: 'lumen' }, { cls: 'emberwright' }, { cls: 'duskblade' }] });
  for (let n = 0; n < 120 / TICK && !w.bossSpawned; n++) {
    if (w.state === 'draft') { w.choose(0); continue; }
    w.step(w.heroes.map(() => ({ x: 0, y: 0 })));
  }
  return w;
}

describe('CP4 raid danger: raid bosses hit harder instead of having more health (RAID_BOSS, sim/world.ts)', () => {
  const RAIDS = [['crucible', 'grandmotherSlag'], ['hoard', 'vorhulm'], ['smeltery', 'colossus'], ['flue', 'regent']] as const;

  it.each(RAIDS)('%s: every hit in the boss fight lands harder, and the boss boils over at 90 s like the others', (dungeon, boss) => {
    const w = atBoss(dungeon, boss);
    expect(w.bossSpawned).toBe(true);
    expect(w.boilAfter(boss)).toBe(RAID_BOSS.boilAfter);
    expect(RAID_BOSS.boilAfter).toBe(90);
    const hit = RAID_BOSS.hit[dungeon]!;
    expect(hit).toBeGreaterThan(1);
    expect(w.bossFightMult).toBeCloseTo(hit, 6);
  });

  it('a raid boss credits the world boss its damage over its health share, so a short raid kill counts as a full one', () => {
    const w = atBoss('hoard', 'vorhulm');
    const share = PLACE_HP.hoard!.boss;
    expect(share).toBeLessThan(1);
    const before = { dealt: w.damageDealt, shadow: w.shadowDamage };
    (w as unknown as Inner).damageEnemy(w.bossIndex, 50, false);
    const dealt = w.damageDealt - before.dealt;
    expect(dealt).toBeGreaterThan(0);
    expect(w.shadowDamage - before.shadow).toBeCloseTo(dealt / share, 6);
  });

  it('outside a raid nothing changes: a solo boss fight has no raid share', () => {
    // A Cutwick: the Emberwright, Lumen and Slagbinder take KILN_SOLO_HIT in the Kiln Mother's fight at tiers 1-3.
    const w = new World({ seed: 5, cls: 'duskblade', omens: [], route: ['kilnMother'], invulnerable: true });
    for (let n = 0; n < 60 / TICK && !w.bossSpawned; n++) {
      if (w.state === 'draft') { w.choose(0); continue; }
      w.step({ x: 0, y: 0 });
    }
    expect(w.bossSpawned).toBe(true);
    expect(w.bossFightMult).toBe(1);
  });
});
