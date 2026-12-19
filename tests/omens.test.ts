import { MIN_WARNING_SEC } from '../client/style';
import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { OMEN_FROM_TIER, OMEN_IDS, OMEN_TUNING, bossOmenAt, omenCount, omensFor } from '../sim/content/omens';
import { paceOff } from './paceoff';
import { plantOff } from './plantoff';

// Seeded bot fights from before plant to shoot.
plantOff();

paceOff();

function play(w: World, until: (w: World) => boolean, max = 600) {
  while (w.state !== 'ended' && w.time < max && !until(w)) {
    if (w.state === 'draft') w.choose(botChoose(w));
    else w.step(botInput(w));
  }
}

describe('omens', () => {
  it('tiers 1 and 2 have none; counts grow with tier', () => {
    expect(omensFor(1, 100)).toEqual([]);
    expect(omensFor(2, 100)).toEqual([]);
    expect([2, 3, 5, 6, 8, 9, 11, 12, 14, 15, 20].map(omenCount)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
  });

  it('the rotation is fixed for a week, nests across tiers, and changes between weeks', () => {
    expect(omensFor(10, 2900)).toEqual(omensFor(10, 2900));
    expect(omensFor(10, 2900).slice(0, 2)).toEqual(omensFor(7, 2900));
    const firsts = new Set(Array.from({ length: 30 }, (_, k) => omensFor(3, k)[0]));
    expect(firsts.size).toBeGreaterThan(2);
    for (const id of omensFor(10, 7)) expect(OMEN_IDS).toContain(id);
  });

  it('each omen adds loot luck', () => {
    const a = new World({ seed: 1, tier: 4, omens: [] });
    const b = new World({ seed: 1, tier: 4, omens: ['quickened', 'warded'] });
    expect(b.luck / a.luck).toBeCloseTo(1 + 2 * OMEN_TUNING.luckPerOmen);
  });

  it('quickened shortens enemy casts', () => {
    const route = ['brute', 'brute', 'brute', 'brute', 'kilnMother'] as const;
    const durs = (omens: ('quickened')[]) => {
      const w = new World({ seed: 5, route: [...route], omens });
      play(w, (x) => x.enemies.some((e) => e.alive && e.castId));
      return w.enemies.find((e) => e.alive && e.castId)!.castDur;
    };
    expect(durs(['quickened']) / durs([])).toBeCloseTo(OMEN_TUNING.quickenedCast);
  });

  it('quickened never takes a cast under the 0.8 s warning floor (polish.md F1)', () => {
    expect(OMEN_TUNING.quickenedFloor).toBe(MIN_WARNING_SEC);
    const w = new World({ seed: 5, route: ['brute'], omens: ['quickened'] });
    const start = (dur: number) => {
      (w as unknown as { startCast(i: number, id: string, name: string, dur: number, s: boolean): boolean }).startCast(0, 'searingLook', 'Searing Look', dur, false);
      return w.enemies[0].castDur;
    };
    expect(start(1)).toBeCloseTo(0.8);
    expect(start(2)).toBeCloseTo(2 * OMEN_TUNING.quickenedCast);
    expect(start(0.6)).toBeCloseTo(0.6);
  });

  it('warded grants one shield below half health', () => {
    const w = new World({ seed: 5, route: ['brute', 'brute', 'brute', 'brute', 'kilnMother'], omens: ['warded'] });
    let wards = 0;
    play(w, (x) => { wards += x.events.filter((e) => e.type === 'ward').length; return x.encounter >= 1; });
    expect(wards).toBe(1);
  });

  it('warded never shields a boss (design 11 Dec: bosses stay hittable)', () => {
    // Invulnerable: this checks wards, not survival (her Restless Hounds end a level-1 bot's fight before half health).
    // A Cutwick: a level-1 Emberwright with no rooms before her no longer gets her under half in 300 s (KILN_SOLO, batch 12).
    const w = new World({ seed: 5, cls: 'duskblade', route: ['kilnMother'], omens: ['warded'], invulnerable: true });
    let bossWards = 0;
    play(w, (x) => { bossWards += x.events.filter((e) => e.type === 'ward' && x.enemies[(e as { index: number }).index]?.def.rank === 'boss').length; return false; }, 300);
    expect(w.enemies.some((e) => e.def.rank === 'boss' && e.hp < e.maxHp * 0.5)).toBe(true);
    expect(bossWards).toBe(0);
  });

  it('volatile ground erupts under the player during fights', () => {
    const w = new World({ seed: 3, omens: ['volatileGround'] });
    play(w, (x) => x.telegraphs.some((t) => t.alive && t.r === OMEN_TUNING.volatileRadius), 60);
    expect(w.telegraphs.some((t) => t.alive && t.r === OMEN_TUNING.volatileRadius)).toBe(true);
  });

  it('shared pain heals the other elites when an elite dies, but never the boss', () => {
    const w = new World({ seed: 5, route: ['brute', 'brute', 'brute', 'brute', 'kilnMother'], omens: ['sharedPain'] });
    // Any three foes alive in a fight, made elites here, so the check doesn't hang on how a seed's run goes.
    play(w, (x) => x.phase === 'fight' && x.enemies.filter((e) => e.alive).length >= 3);
    const elites = w.enemies.map((e, i) => [e, i] as const).filter(([e]) => e.alive).slice(0, 3);
    expect(elites.length).toBe(3);
    // Plain elites: a named one (e.g. Brood) would refill its slot when it dies.
    for (const [e] of elites) { e.def = { ...e.def, rank: 'elite' as const }; e.named = -1; }
    const [[dead, di], [other]] = elites;
    // Make one of the survivors the boss for this check, hurt both, then kill the first elite.
    const boss = { ...other.def, rank: 'boss' as const };
    const elite = elites[2]?.[0];
    other.def = boss;
    other.hp = other.maxHp * 0.5;
    if (elite) elite.hp = elite.maxHp * 0.5;
    (w as unknown as { killEnemy(i: number): void }).killEnemy(di);
    expect(dead.alive).toBe(false);
    expect(other.hp).toBeCloseTo(other.maxHp * 0.5, 5);
    expect(elite).toBeDefined();
    expect(elite!.hp).toBeGreaterThan(elite!.maxHp * 0.5);
  });

  it('twice fired bursts a foe circle again at the same spot, once', () => {
    const echoes = (omens: ('twiceFired')[]) => {
      const w = new World({ seed: 5, route: ['brute', 'brute', 'brute', 'brute', 'kilnMother'], omens });
      let seen = 0;
      play(w, (x) => {
        for (const t of x.telegraphs) if (t.alive && t.echo && t.t === 0) seen++;
        return seen >= 2;
      }, 240);
      // An echo never makes its own echo: every live echo sits on a circle that was a foe's.
      for (const t of w.telegraphs) if (t.alive && t.echo) { expect(t.shape).toBe('circle'); expect(t.dur).toBe(OMEN_TUNING.twiceDelay); }
      return seen;
    };
    expect(echoes(['twiceFired'])).toBeGreaterThan(0);
    expect(echoes([])).toBe(0);
  });

  it('close ranks halves damage to plain foes while an elite lives', () => {
    const hit = (omens: ('closeRanks')[]) => {
      const w = new World({ seed: 5, route: ['brute', 'brute', 'brute', 'brute', 'kilnMother'], omens });
      play(w, (x) => x.phase === 'fight' && x.enemies.filter((e) => e.alive).length >= 2);
      const live = w.enemies.map((e, i) => [e, i] as const).filter(([e]) => e.alive);
      const [[el], [plain, pi]] = live;
      el.def = { ...el.def, rank: 'elite' as const };
      plain.def = { ...plain.def, rank: 'normal' as const };
      plain.ward = 0;
      w.step(botInput(w));
      const before = plain.hp;
      (w as unknown as { damageEnemy(i: number, a: number, c: boolean): void }).damageEnemy(pi, 1, false);
      return before - plain.hp;
    };
    const plainHit = hit([]);
    expect(plainHit).toBeGreaterThan(0);
    expect(hit(['closeRanks']) / plainHit).toBeCloseTo(OMEN_TUNING.closeRanksTaken, 5);
  });

  it('off the leash lets a foe that is not a pack hunter lunge', () => {
    const lunges = (omens: ('offTheLeash')[]) => {
      // Seed 1: seed 4's bot run changed with ABILITY_IMPACT (it now clears without a non-hunter lunge in 200 s).
      const w = new World({ seed: 1, dungeon: 'foundry', tier: 4, omens, rules: [] });
      let n = 0;
      play(w, (x) => { for (const e of x.enemies) if (e.alive && e.lungeW > 0 && e.kind !== 'cinderhound' && e.kind !== 'ashling') n++; return n > 0; }, 200);
      return n;
    };
    expect(lunges(['offTheLeash'])).toBeGreaterThan(0);
    expect(lunges([])).toBe(0);
  });

  it('runs stay deterministic with omens', () => {
    const run = () => { const w = new World({ seed: 21, tier: 10, week: 3 }); play(w, () => false, 120); return [w.time, w.kills, Math.round(w.player.hp)]; };
    expect(run()).toEqual(run());
  });
});

describe('world boss omen', () => {
  it('adds the boss Omen from the first Omen tier, without duplicates, and raises luck', () => {
    const week = omensFor(3, 100);
    const boss = OMEN_IDS.find((o) => !week.includes(o))!;
    const base = new World({ seed: 1, tier: 3, week: 100 });
    const w = new World({ seed: 1, tier: 3, week: 100, bossOmen: boss });
    expect(w.omens).toEqual([...week, boss]);
    expect(w.bossOmen).toBe(boss);
    const l = OMEN_TUNING.luckPerOmen * week.length;
    expect(w.luck).toBeCloseTo(base.luck / (1 + l) * (1 + l + OMEN_TUNING.luckPerOmen) * (1 + OMEN_TUNING.bossOmenLuck));
    // First hour (batch 3 step 8): tiers 1-2 carry no Omen, the world boss's included (bossOmenAt).
    const t2 = new World({ seed: 1, tier: 2, week: 100, bossOmen: 'kindledDead' });
    expect(t2.omens).toEqual([]);
    expect(t2.bossOmen).toBeUndefined();
    expect(bossOmenAt(2)).toBe(false);
    expect(bossOmenAt(OMEN_FROM_TIER)).toBe(true);

    // When the tier already rolled the boss's Omen it is not added twice, but the boss bonus still applies.
    const weekly = omensFor(3, 100);
    const t3 = new World({ seed: 1, tier: 3, week: 100 });
    const dup = new World({ seed: 1, tier: 3, week: 100, bossOmen: weekly[0] });
    expect(dup.omens).toEqual(weekly);
    expect(dup.bossOmen).toBeUndefined();
    expect(dup.luck).toBeCloseTo(t3.luck * (1 + OMEN_TUNING.bossOmenLuck));
  });

  it('ignores an unknown Omen id from the server', () => {
    const w = new World({ seed: 1, tier: 1, bossOmen: 'notAnOmen' as never });
    expect(w.omens).toEqual([]);
  });
});
